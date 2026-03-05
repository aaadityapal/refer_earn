USE architects_hive_referral;
SELECT '--- USERS TABLE STRUCTURE ---' as '';
DESC users;
SELECT '--- REFERRALS TABLE STRUCTURE ---' as '';
DESC referrals;
SELECT '--- PROCEDURE PARAMETERS (sp_create_referral) ---' as '';
SELECT ORDINAL_POSITION, PARAMETER_MODE, PARAMETER_NAME, DATA_TYPE 
FROM information_schema.parameters 
WHERE SPECIFIC_SCHEMA = 'architects_hive_referral' AND SPECIFIC_NAME = 'sp_create_referral' 
ORDER BY ORDINAL_POSITION;
SELECT '--- SAMPLE USERS (Last 5) ---' as '';
SELECT user_id, full_name, phone_number, user_type, referrer_id FROM users ORDER BY user_id DESC LIMIT 5;
SELECT '--- SAMPLE REFERRALS (Last 5) ---' as '';
SELECT referral_id, referral_code, referrer_user_id, referee_user_id, referral_date FROM referrals ORDER BY referral_id DESC LIMIT 5;
