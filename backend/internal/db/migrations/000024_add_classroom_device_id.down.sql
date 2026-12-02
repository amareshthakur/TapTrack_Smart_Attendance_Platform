DROP INDEX IF EXISTS idx_classrooms_device_id_unique;

ALTER TABLE classrooms DROP COLUMN IF EXISTS device_id;
