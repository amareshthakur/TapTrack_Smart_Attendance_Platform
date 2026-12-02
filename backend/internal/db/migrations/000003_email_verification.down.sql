-- Drop dependent objects first
ALTER TABLE email_verifications DROP CONSTRAINT IF EXISTS fk_email_verifications_user_id;
DROP TABLE IF EXISTS email_verifications CASCADE;