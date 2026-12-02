ALTER TABLE classrooms ADD COLUMN block VARCHAR(50) NOT NULL DEFAULT 'RIC';
ALTER TABLE classrooms ADD COLUMN floor INT NOT NULL DEFAULT 1;

-- Drop unique constraint on room_number as it might be same in different blocks
ALTER TABLE classrooms DROP CONSTRAINT classrooms_room_number_key;
-- Add unique constraint on block and room_number
ALTER TABLE classrooms ADD CONSTRAINT uk_block_room UNIQUE (block, room_number);
