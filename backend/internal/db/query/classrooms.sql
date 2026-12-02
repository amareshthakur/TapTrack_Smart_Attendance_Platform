-- name: CreateClassroom :one
INSERT INTO classrooms (
  room_number,
  block,
  floor,
  capacity,
  dept_id,
  device_id
) VALUES (
  $1, $2, $3, $4, $5, NULLIF(@device_id::varchar, '')
) RETURNING *;

-- name: GetClassroom :one
SELECT * FROM classrooms
WHERE id = $1 LIMIT 1;

-- name: ListClassrooms :many
SELECT * FROM classrooms
ORDER BY block, floor, room_number;

-- name: ListClassroomsByDept :many
SELECT * FROM classrooms
WHERE dept_id = $1
ORDER BY block, floor, room_number;

-- name: ListClassroomsByBlockAndDept :many
SELECT * FROM classrooms
WHERE block = $1 AND dept_id = $2
ORDER BY floor, room_number;

-- name: UpdateClassroom :one
UPDATE classrooms
SET
  room_number = COALESCE(NULLIF(@room_number::varchar, ''), room_number),
  block = COALESCE(NULLIF(@block::varchar, ''), block),
  floor = COALESCE(NULLIF(@floor::int, 0), floor),
  capacity = COALESCE(NULLIF(@capacity::int, 0), capacity),
  dept_id = COALESCE(NULLIF(@dept_id::uuid, '00000000-0000-0000-0000-000000000000'::uuid), dept_id),
  device_id = NULLIF(@device_id::varchar, ''),
  updated_at = NOW()
WHERE id = @id
RETURNING *;

-- name: DeleteClassroom :exec
DELETE FROM classrooms
WHERE id = $1;
