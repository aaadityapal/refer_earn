<?php
// ============================================================
//  refer/api/submit_referral.php
//  Handles referral form submission from refer/index.html
//  Method  : POST  (JSON body)
//  Returns : JSON  { success, data: {referrer_id, referral_code}, message }
// ============================================================

// ── Headers ──────────────────────────────────────────────────
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// ── Helper: send JSON and exit ────────────────────────────────
function respond(bool $success, string $message, array $data = [], int $code = 200): void
{
    http_response_code($code);
    echo json_encode(array_merge(
        ['success' => $success, 'message' => $message],
        $success ? ['data' => $data] : []
    ));
    exit;
}

// ── Only POST allowed ─────────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(false, 'Method not allowed. Use POST.', [], 405);
}

// ── Load DB config (path: refer/api/ → root/admin/) ──────────
$configPath = __DIR__ . '/../../admin/config.php';
if (!file_exists($configPath)) {
    error_log('[submit_referral] config.php not found at: ' . $configPath);
    respond(false, 'Server configuration error.', [], 500);
}
require_once $configPath;

// ── Parse JSON body ───────────────────────────────────────────
$raw = file_get_contents('php://input');
$body = json_decode($raw, true);

if (json_last_error() !== JSON_ERROR_NONE) {
    respond(false, 'Invalid JSON body.', [], 400);
}

// ── Extract fields (matches script.js formData keys) ─────────
$referrerName = trim($body['referrerName'] ?? '');
$referrerPhone = trim($body['referrerPhone'] ?? '');
$refereeName = trim($body['refereeName'] ?? '');
$refereePhone = trim($body['refereePhone'] ?? '');
$projectType = trim($body['projectType'] ?? 'Residential Design');

// ── Sanitise ──────────────────────────────────────────────────
$referrerName = htmlspecialchars(stripslashes($referrerName), ENT_QUOTES, 'UTF-8');
$referrerPhone = preg_replace('/\D/', '', $referrerPhone);
$refereeName = htmlspecialchars(stripslashes($refereeName), ENT_QUOTES, 'UTF-8');
$refereePhone = preg_replace('/\D/', '', $refereePhone);
$projectType = htmlspecialchars(stripslashes($projectType), ENT_QUOTES, 'UTF-8');

// ── Validate ──────────────────────────────────────────────────
$errors = [];
if (empty($referrerName))
    $errors[] = 'Your name is required.';
if (!preg_match('/^[6-9]\d{9}$/', $referrerPhone))
    $errors[] = 'Enter a valid 10-digit mobile number for Your Number.';
if (empty($refereeName))
    $errors[] = "Friend's name is required.";
if (!preg_match('/^[6-9]\d{9}$/', $refereePhone))
    $errors[] = "Enter a valid 10-digit mobile number for Friend's Number.";
if ($referrerPhone === $refereePhone)
    $errors[] = 'Referrer and friend cannot have the same number.';
if (!empty($errors)) {
    respond(false, implode(' ', $errors), [], 422);
}

// ── DB connection ─────────────────────────────────────────────
try {
    $conn = getDBConnection();
} catch (Exception $e) {
    error_log('[submit_referral] DB connect error: ' . $e->getMessage());
    respond(false, 'Database connection failed.', [], 500);
}

// ── Ensure tables exist (auto-create if not) ──────────────────
$conn->query("
    CREATE TABLE IF NOT EXISTS referral_users (
        user_id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        full_name    VARCHAR(150) NOT NULL,
        phone_number VARCHAR(15)  NOT NULL UNIQUE,
        user_type    ENUM('referrer','referee','both') NOT NULL DEFAULT 'referrer',
        referrer_id  VARCHAR(20)  NULL UNIQUE,
        created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
");

$conn->query("
    CREATE TABLE IF NOT EXISTS referrals (
        referral_id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        referral_code    VARCHAR(30)  NOT NULL UNIQUE,
        referrer_user_id INT UNSIGNED NOT NULL,
        referee_name     VARCHAR(150) NOT NULL,
        referee_phone    VARCHAR(15)  NOT NULL,
        project_type     VARCHAR(100) NOT NULL DEFAULT 'Residential Design',
        referral_status  ENUM('pending','contacted','converted','rejected') NOT NULL DEFAULT 'pending',
        referral_date    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_referrer      (referrer_user_id),
        INDEX idx_referee_phone (referee_phone),
        INDEX idx_status        (referral_status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
");

// ── STEP 1: Upsert referrer into referral_users ───────────────
$stmt = $conn->prepare("
    INSERT INTO referral_users (full_name, phone_number, user_type)
    VALUES (?, ?, 'referrer')
    ON DUPLICATE KEY UPDATE
        full_name  = VALUES(full_name),
        user_type  = IF(user_type = 'referee', 'both', user_type),
        updated_at = CURRENT_TIMESTAMP
");
if (!$stmt) {
    error_log('[submit_referral] Prepare upsert failed: ' . $conn->error);
    respond(false, 'Server error (P1).', [], 500);
}
$stmt->bind_param('ss', $referrerName, $referrerPhone);
if (!$stmt->execute()) {
    error_log('[submit_referral] Execute upsert failed: ' . $stmt->error);
    $stmt->close();
    $conn->close();
    respond(false, 'Server error (E1).', [], 500);
}
$stmt->close();

// ── STEP 2: Get the referrer's user_id ───────────────────────
$stmt = $conn->prepare("SELECT user_id, referrer_id FROM referral_users WHERE phone_number = ? LIMIT 1");
if (!$stmt) {
    error_log('[submit_referral] Prepare select failed: ' . $conn->error);
    respond(false, 'Server error (P2).', [], 500);
}
$stmt->bind_param('s', $referrerPhone);
$stmt->execute();
$stmt->bind_result($userId, $existingReferrerId);
$stmt->fetch();
$stmt->close();

if (!$userId) {
    error_log('[submit_referral] Could not fetch user_id for phone: ' . $referrerPhone);
    respond(false, 'Server error (E2).', [], 500);
}

// ── STEP 3: Generate referrer_id if not already set ──────────
$referrerId = $existingReferrerId;
if (empty($referrerId)) {
    $referrerId = 'AH-' . $referrerPhone;
    $stmt = $conn->prepare("UPDATE referral_users SET referrer_id = ? WHERE user_id = ?");
    $stmt->bind_param('si', $referrerId, $userId);
    $stmt->execute();
    $stmt->close();
}

// ── STEP 4: Generate unique referral_code ─────────────────────
$referralCode = 'REF-' . time() . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 4));

// ── STEP 5: Insert into referrals ────────────────────────────
$stmt = $conn->prepare("
    INSERT INTO referrals (referral_code, referrer_user_id, referee_name, referee_phone, project_type)
    VALUES (?, ?, ?, ?, ?)
");
if (!$stmt) {
    error_log('[submit_referral] Prepare referrals insert failed: ' . $conn->error);
    respond(false, 'Server error (P3).', [], 500);
}
$stmt->bind_param('sisss', $referralCode, $userId, $refereeName, $refereePhone, $projectType);
if (!$stmt->execute()) {
    error_log('[submit_referral] Execute referrals insert failed: ' . $stmt->error);
    $stmt->close();
    $conn->close();
    respond(false, 'Failed to save referral. Please try again.', [], 500);
}
$stmt->close();
$conn->close();

// ── STEP 6: Send WhatsApp Notifications ──────────────────────
// Wrapped in try-catch: if WA fails, the referral is still saved and
// the user still sees success. Failures are silently logged.
try {
    $waClientPath = __DIR__ . '/../../whatsapp_sales_api/WhatsAppClient.php';

    if (file_exists($waClientPath)) {
        require_once $waClientPath;

        $wa = new SalesWhatsAppClient();

        // ── Admin phone (receives all referral alerts) ────────
        // !! Change this to your admin WhatsApp number !!
        define('REFERRAL_ADMIN_PHONE', '917503468992');

        // Helper: format 10-digit Indian mobile to 91XXXXXXXXXX
        $fmt = fn(string $p): string =>
            (strlen($p) === 10 ? '91' : '') . $p;

        // ── 1. Referrer appreciation message ─────────────────
        // Template: referrer_appreciation_message
        // {{1}} = referrer name | {{2}} = referee name | {{3}} = referrer_id
        $wa->sendTemplateMessage(
            $fmt($referrerPhone),
            'referrer_appreciation_message',
            'en_US',
            [
                [
                    'type' => 'body',
                    'parameters' => [
                        ['type' => 'text', 'text' => $referrerName],
                        ['type' => 'text', 'text' => $refereeName],
                        ['type' => 'text', 'text' => $referrerId],
                    ],
                ]
            ]
        );

        // ── 2. Friend / referee notification ─────────────────
        // Template: friend_referral_notification
        // {{1}} = referee name | {{2}} = referrer name
        $wa->sendTemplateMessage(
            $fmt($refereePhone),
            'friend_referral_notification',
            'en_US',
            [
                [
                    'type' => 'body',
                    'parameters' => [
                        ['type' => 'text', 'text' => $refereeName],
                        ['type' => 'text', 'text' => $referrerName],
                    ],
                ]
            ]
        );

        // ── 3. Admin alert ────────────────────────────────────
        // Template: admin_referral_notification
        // {{1}} = referrer name | {{2}} = referrer phone
        // {{3}} = referee name  | {{4}} = referee phone | {{5}} = referrer_id
        $wa->sendTemplateMessage(
            REFERRAL_ADMIN_PHONE,
            'admin_referral_notification',
            'en_US',
            [
                [
                    'type' => 'body',
                    'parameters' => [
                        ['type' => 'text', 'text' => $referrerName],
                        ['type' => 'text', 'text' => $referrerPhone],
                        ['type' => 'text', 'text' => $refereeName],
                        ['type' => 'text', 'text' => $refereePhone],
                        ['type' => 'text', 'text' => $referrerId],
                    ],
                ]
            ]
        );
    }
} catch (Throwable $e) {
    // Log WA error but do NOT block success response to user
    error_log('[submit_referral] WhatsApp notification failed: ' . $e->getMessage());
}

// ── STEP 7: Return success ────────────────────────────────────
respond(true, 'Referral submitted successfully!', [
    'referrer_id' => $referrerId,    // e.g. "AH-9876543210"
    'referral_code' => $referralCode,  // e.g. "REF-1708680000-AB12"
]);

