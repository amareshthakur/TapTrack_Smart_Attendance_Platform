-- Drop dependent objects first
ALTER TABLE sessions DROP CONSTRAINT IF EXISTS fk_sessions_user_id;
DROP TABLE IF EXISTS sessions CASCADE;