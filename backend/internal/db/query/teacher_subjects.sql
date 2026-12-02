-- name: AssignSubjectToTeacher :one
INSERT INTO teacher_subjects (
    teacher_id,
    subject_id
) VALUES (
    $1, $2
) RETURNING *;

-- name: RemoveSubjectFromTeacher :exec
DELETE FROM teacher_subjects
WHERE teacher_id = $1 AND subject_id = $2;

-- name: GetTeacherSubject :one
SELECT 
    ts.*,
    tp.first_name || ' ' || tp.last_name as teacher_name
FROM teacher_subjects ts
JOIN teacher_profiles tp ON ts.teacher_id = tp.id
WHERE ts.id = $1 LIMIT 1;


-- name: ListTeacherSubjects :many
SELECT 
    ts.id AS assignment_id,
    ts.teacher_id,
    ts.subject_id,
    s.subject_name,
    s.subject_code,
    s.is_elective,
    p.program_name,
    p.program_code,
    sem.semester_number,
    sem.academic_year
FROM 
    teacher_subjects ts
JOIN 
    subjects s ON ts.subject_id = s.id
JOIN
    programs p ON s.program_id = p.id
JOIN
    semesters sem ON s.semester_id = sem.id
WHERE 
    ts.teacher_id = $1
ORDER BY 
    s.subject_name;

-- name: ListSubjectTeachers :many
SELECT 
    ts.id AS assignment_id,
    ts.teacher_id,
    ts.subject_id,
    tp.first_name,
    tp.middle_name,
    tp.last_name,
    tp.employee_id,
    tp.designation,
    s.subject_name,
    s.subject_code
FROM 
    teacher_subjects ts
JOIN 
    teacher_profiles tp ON ts.teacher_id = tp.id
JOIN
    subjects s ON ts.subject_id = s.id
WHERE 
    (ts.subject_id = sqlc.narg('subject_id') OR sqlc.narg('subject_id') IS NULL) AND
    (s.program_id = sqlc.narg('program_id') OR sqlc.narg('program_id') IS NULL) AND
    (s.semester_id = sqlc.narg('semester_id') OR sqlc.narg('semester_id') IS NULL)
ORDER BY 
    tp.first_name, tp.last_name;

-- name: CheckTeacherSubjectExists :one
SELECT EXISTS(
    SELECT 1 FROM teacher_subjects
    WHERE teacher_id = $1 AND subject_id = $2
);

-- name: GetTeacherDashboardSubjects :many
SELECT 
    s.id AS subject_id,
    s.subject_code,
    s.subject_name,
    p.program_code,
    COALESCE(class_count.total_classes, 0)::int AS total_classes,
    COALESCE(student_count.total_students, 0)::int AS total_students,
    COALESCE(attendance_stats.present_students, 0)::int AS present_students,
    COALESCE(
        CASE 
            WHEN COALESCE(attendance_stats.total_records, 0) > 0 
            THEN ROUND(COALESCE(attendance_stats.present_students, 0)::numeric / COALESCE(attendance_stats.total_records, 0)::numeric * 100, 2)
            ELSE 0 
        END, 0
    )::int AS attendance_percentage
FROM 
    teacher_subjects ts
JOIN 
    subjects s ON ts.subject_id = s.id
JOIN
    programs p ON s.program_id = p.id
LEFT JOIN (
    SELECT cs.subject_id, cs.teacher_id, COUNT(asess.id) AS total_classes
    FROM class_schedules cs
    JOIN attendance_sessions asess ON cs.id = asess.class_schedule_id
    GROUP BY cs.subject_id, cs.teacher_id
) class_count ON s.id = class_count.subject_id AND ts.teacher_id = class_count.teacher_id
LEFT JOIN (
    SELECT sp.program_id, sp.semester_id, COUNT(sp.id) AS total_students
    FROM student_profiles sp
    GROUP BY sp.program_id, sp.semester_id
) student_count ON s.program_id = student_count.program_id AND s.semester_id = student_count.semester_id
LEFT JOIN (
    SELECT 
        cs.subject_id, 
        cs.teacher_id,
        COUNT(ar.id) AS total_records,
        COUNT(CASE WHEN ar.status = 'present' THEN 1 END) AS present_students
    FROM class_schedules cs
    JOIN attendance_sessions asess ON cs.id = asess.class_schedule_id
    JOIN attendance_records ar ON asess.id = ar.attendance_session_id
    GROUP BY cs.subject_id, cs.teacher_id
) attendance_stats ON s.id = attendance_stats.subject_id AND ts.teacher_id = attendance_stats.teacher_id
WHERE 
    ts.teacher_id = $1
ORDER BY 
    s.subject_name;

-- name: GetSubjectStudents :many
SELECT 
    sp.id AS student_id,
    sp.first_name,
    sp.middle_name,
    sp.last_name,
    sp.roll_no,
    p.program_code,
    sem.academic_year
FROM 
    student_profiles sp
JOIN 
    subjects s ON sp.program_id = s.program_id AND sp.semester_id = s.semester_id
JOIN
    programs p ON sp.program_id = p.id
JOIN
    semesters sem ON sp.semester_id = sem.id
WHERE 
    s.id = $1
ORDER BY 
    sp.roll_no;

-- name: GetSubjectAttendanceDates :many
SELECT 
    asess.id AS session_id,
    asess.session_date
FROM 
    attendance_sessions asess
JOIN 
    class_schedules cs ON asess.class_schedule_id = cs.id
WHERE 
    cs.subject_id = $1 AND cs.teacher_id = $2
ORDER BY 
    asess.session_date;

-- name: GetSubjectAttendanceRecords :many
SELECT 
    ar.student_id,
    asess.session_date,
    ar.status
FROM 
    attendance_records ar
JOIN 
    attendance_sessions asess ON ar.attendance_session_id = asess.id
JOIN 
    class_schedules cs ON asess.class_schedule_id = cs.id
WHERE 
    cs.subject_id = $1 AND cs.teacher_id = $2;
