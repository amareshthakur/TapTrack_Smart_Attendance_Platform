ALTER TABLE classrooms ADD COLUMN IF NOT EXISTS device_id VARCHAR(100);

CREATE UNIQUE INDEX IF NOT EXISTS idx_classrooms_device_id_unique
ON classrooms(device_id)
WHERE device_id IS NOT NULL AND device_id <> '';
