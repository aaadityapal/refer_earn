<?php
// ============================================================
//  refer/api/get_stats.php
//  Looks up a referrer by phone number and returns their stats
//  Called by: script.js → fetchReferrerId() on phone blur
//  Method : GET  ?phone=XXXXXXXXXX
//  Returns: JSON { success, data: { statistics: { referrer_id } } }
//           404  if user not found (script.js handles this silently)
// ============================================================

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// ── Load DB config ────────────────────────────────────────────
require_once __DIR__ . '/../../admin/config.php';

// ── Get & validate phone param ────────────────────────────────
$phone = preg_replace('/\D/', '', $_GET['phone'] ?? '');

if (!preg_match('/^[6-9]\d{9}$/', $phone)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid phone number.']);
    exit;
}

// ── Connect ───────────────────────────────────────────────────
try {
    $conn = getDBConnection();
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error.']);
    exit;
}

// ── Check table exists first ──────────────────────────────────
$tableCheck = $conn->query("SHOW TABLES LIKE 'referral_users'");
if (!$tableCheck || $tableCheck->num_rows === 0) {
    // Table not created yet → return 404 so script.js handles it gracefully
    $conn->close();
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'User not found.']);
    exit;
}

// ── Lookup referrer by phone ──────────────────────────────────
$stmt = $conn->prepare("
    SELECT
        u.user_id,
        u.full_name,
        u.phone_number,
        u.referrer_id,
        u.user_type,
        u.created_at,
        COUNT(r.referral_id)                                   AS total_referrals,
        SUM(r.referral_status = 'converted')                   AS converted_referrals,
        SUM(r.referral_status = 'pending')                     AS pending_referrals
    FROM referral_users u
    LEFT JOIN referrals r ON r.referrer_user_id = u.user_id
    WHERE u.phone_number = ?
    GROUP BY u.user_id
    LIMIT 1
");

if (!$stmt) {
    $conn->close();
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error.']);
    exit;
}

$stmt->bind_param('s', $phone);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows === 0) {
    // User not found — 404, script.js logs "User not found yet" and moves on
    $stmt->close();
    $conn->close();
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'User not found.']);
    exit;
}

$row = $result->fetch_assoc();
$stmt->close();
$conn->close();

// ── Return stats (matches script.js: result.data.statistics.referrer_id) ──
http_response_code(200);
echo json_encode([
    'success' => true,
    'message' => 'User found.',
    'data' => [
        'statistics' => [
            'referrer_id' => $row['referrer_id'],      // "AH-9876543210"
            'full_name' => $row['full_name'],
            'phone_number' => $row['phone_number'],
            'user_type' => $row['user_type'],
            'total_referrals' => (int) $row['total_referrals'],
            'converted_referrals' => (int) $row['converted_referrals'],
            'pending_referrals' => (int) $row['pending_referrals'],
            'member_since' => $row['created_at'],
        ]
    ]
]);
