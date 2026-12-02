-- PostgreSQL does not support removing values from an enum directly.
-- To fully revert, you would need to:
-- 1. Update all users with role 'dhod' to 'teacher'
-- 2. Create a new enum type without 'dhod', alter the column, then drop old type.
-- For safety, this down migration only resets affected users:
UPDATE users SET role = 'teacher' WHERE role = 'dhod';
