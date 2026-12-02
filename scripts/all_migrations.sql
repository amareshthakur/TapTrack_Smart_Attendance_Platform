-- 000001_users.up.sql
-- Enable UUID support (only needed once, but safe to include)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- User role enum
CREATE TYPE USER_ROLE AS ENUM(
    'admin',
    'hod',
    'teacher',
    'student'
);

CREATE TABLE IF NOT EXISTS users(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role USER_ROLE NOT NULL DEFAULT 'student',
    is_email_verified BOOLEAN NOT NULL DEFAULT false,
    is_profile_completed BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for faster email lookups
CREATE INDEX idx_users_email ON users(email);

-- 000002_sessions.up.sql

CREATE TABLE IF NOT EXISTS sessions(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    refresh_token TEXT NOT NULL,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_sessions_user_id FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_refresh_token ON sessions(refresh_token);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);

-- 000003_email_verification.up.sql
CREATE TABLE IF NOT EXISTS email_verifications(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    otp VARCHAR(6) NOT NULL,
    is_used BOOLEAN NOT NULL DEFAULT false,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_email_verifications_user_id FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE
);

-- Index for faster lookups
CREATE INDEX idx_email_verifications_user_id ON email_verifications(user_id);
CREATE INDEX idx_email_verifications_otp ON email_verifications(otp);

-- 000004_departments.up.sql
CREATE TABLE IF NOT EXISTS departments(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dept_name VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 000005_programs.up.sql
CREATE TABLE IF NOT EXISTS programs(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dept_id UUID NOT NULL,
    program_name VARCHAR(255) NOT NULL,
    program_code VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_programs_dept_id FOREIGN KEY (dept_id) 
        REFERENCES departments(id) ON DELETE CASCADE,
    CONSTRAINT uk_program_dept UNIQUE (dept_id, program_name)
);

-- 000006_semesters.up.sql
CREATE TABLE IF NOT EXISTS semesters(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id UUID NOT NULL,
    semester_number INT NOT NULL CHECK (semester_number > 0),
    academic_year VARCHAR(9) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_semesters_program_id FOREIGN KEY (program_id) 
        REFERENCES programs(id) ON DELETE CASCADE,
    CONSTRAINT uk_semester_program_year UNIQUE (program_id, semester_number, academic_year)
);

-- 000007_student_profiles.up.sql
CREATE TABLE IF NOT EXISTS student_profiles(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL,
    rfid_uid VARCHAR(100) UNIQUE,
    fingerprint_id VARCHAR(100) UNIQUE,
    first_name VARCHAR(255) NOT NULL,
    middle_name VARCHAR(255),
    last_name VARCHAR(255) NOT NULL,
    roll_no VARCHAR(50) NOT NULL,
    semester_id UUID NOT NULL,
    program_id UUID NOT NULL,
    admission_year CHAR(4) NOT NULL,
    image_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_student_profiles_user_id FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_profiles_semester_id FOREIGN KEY (semester_id) 
        REFERENCES semesters(id) ON DELETE RESTRICT,
    CONSTRAINT fk_student_profiles_program_id FOREIGN KEY (program_id) 
        REFERENCES programs(id) ON DELETE RESTRICT,
    CONSTRAINT uk_student_roll_no UNIQUE (program_id, roll_no)
);

-- Indexes for performance
CREATE INDEX idx_student_profiles_semester_id ON student_profiles(semester_id);
CREATE INDEX idx_student_profiles_program_id ON student_profiles(program_id);

-- 000008_teacher_profiles.up.sql
CREATE TABLE IF NOT EXISTS teacher_profiles(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL,
    dept_id UUID NOT NULL,
    first_name VARCHAR(255) NOT NULL,
    middle_name VARCHAR(255),
    last_name VARCHAR(255) NOT NULL,
    employee_id VARCHAR(50) UNIQUE,
    designation VARCHAR(100) NOT NULL,
    specialization TEXT,
    image_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_teacher_profiles_user_id FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_teacher_profiles_dept_id FOREIGN KEY (dept_id) 
        REFERENCES departments(id) ON DELETE RESTRICT
);

-- 000009_subjects.up.sql
CREATE TABLE IF NOT EXISTS subjects(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    semester_id UUID NOT NULL,
    program_id UUID NOT NULL,
    subject_name VARCHAR(255) NOT NULL,
    subject_code VARCHAR(50) NOT NULL,

    is_elective BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_subjects_semester_id FOREIGN KEY (semester_id) 
        REFERENCES semesters(id) ON DELETE CASCADE,
    CONSTRAINT fk_subjects_program_id FOREIGN KEY (program_id) 
        REFERENCES programs(id) ON DELETE CASCADE,
    CONSTRAINT uk_subject_code UNIQUE (program_id, subject_code),
    CONSTRAINT uk_subject_semester UNIQUE (semester_id, subject_name)
);

-- 000010_teacher_subjects.up.sql
CREATE TABLE IF NOT EXISTS teacher_subjects(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL,
    subject_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_teacher_subjects_teacher_id FOREIGN KEY (teacher_id) 
        REFERENCES teacher_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_teacher_subjects_subject_id FOREIGN KEY (subject_id) 
        REFERENCES subjects(id) ON DELETE CASCADE,
    CONSTRAINT uk_teacher_subject UNIQUE (teacher_id, subject_id)
);

-- 000011_class_schedules.up.sql
CREATE TABLE IF NOT EXISTS class_schedules(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL,
    subject_id UUID NOT NULL,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room_number VARCHAR(20) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_class_schedules_teacher_id FOREIGN KEY (teacher_id) 
        REFERENCES teacher_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_class_schedules_subject_id FOREIGN KEY (subject_id) 
        REFERENCES subjects(id) ON DELETE CASCADE,
    CONSTRAINT chk_class_schedule_time CHECK (end_time > start_time)
);

-- Index for faster schedule lookups
CREATE INDEX idx_class_schedules_teacher_id ON class_schedules(teacher_id);
CREATE INDEX idx_class_schedules_subject_id ON class_schedules(subject_id);

-- 000012_attendance_sessions.up.sql

CREATE TABLE IF NOT EXISTS attendance_sessions(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    class_schedule_id UUID NOT NULL,
    session_date DATE NOT NULL,
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    late_threshold_minutes INT NOT NULL DEFAULT 15,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_attendance_sessions_class_schedule_id FOREIGN KEY (class_schedule_id) 
        REFERENCES class_schedules(id) ON DELETE CASCADE,
    CONSTRAINT uk_session_schedule_date UNIQUE (class_schedule_id, session_date)
);

-- Index for date-based queries
CREATE INDEX idx_attendance_sessions_date ON attendance_sessions(session_date);

-- 000013_attendance_records.up.sql
-- 000013_attendance_records.up.sql
CREATE TYPE ATTENDANCE_STATUS AS ENUM ('present', 'absent', 'excused');
CREATE TYPE MARKER AS ENUM ('device', 'teacher');

CREATE TABLE IF NOT EXISTS attendance_records(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attendance_session_id UUID NOT NULL,
    student_id UUID NOT NULL,
    status ATTENDANCE_STATUS NOT NULL,
    marker MARKER NOT NULL DEFAULT 'device',
    marked_by_user_id UUID, -- Only populated when marker = 'teacher'
    marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    rfid_timestamp TIMESTAMPTZ,
    fingerprint_timestamp TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_attendance_records_session_id FOREIGN KEY (attendance_session_id) 
        REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_attendance_records_student_id FOREIGN KEY (student_id) 
        REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_attendance_records_marked_by_user FOREIGN KEY (marked_by_user_id) 
        REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_marker_user_consistency CHECK (
        (marker = 'teacher' AND marked_by_user_id IS NOT NULL) OR
        (marker = 'device' AND marked_by_user_id IS NULL)
    ),
    CONSTRAINT uk_student_session UNIQUE (attendance_session_id, student_id)
);

-- Indexes for performance
CREATE INDEX idx_attendance_records_student_id ON attendance_records(student_id);
CREATE INDEX idx_attendance_records_session_id ON attendance_records(attendance_session_id);
CREATE INDEX idx_attendance_records_marker ON attendance_records(marker);

-- 000014_attendance_overrides.up.sql

CREATE TABLE IF NOT EXISTS attendance_overrides(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attendance_record_id UUID NOT NULL,
    old_status ATTENDANCE_STATUS NOT NULL,
    new_status ATTENDANCE_STATUS NOT NULL,
    changed_by UUID NOT NULL,
    reason TEXT NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_attendance_overrides_record_id FOREIGN KEY (attendance_record_id) 
        REFERENCES attendance_records(id) ON DELETE CASCADE,
    CONSTRAINT fk_attendance_overrides_changed_by FOREIGN KEY (changed_by) 
        REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT chk_override_status CHECK (old_status != new_status)
);

-- 000015_activity_logs.up.sql
CREATE TABLE IF NOT EXISTS activity_logs(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    details JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_activity_logs_user_id FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE
);

-- Index for faster filtering
CREATE INDEX idx_activity_logs_user_id ON activity_logs(user_id);
CREATE INDEX idx_activity_logs_created_at ON activity_logs(created_at);
CREATE INDEX idx_activity_logs_entity ON activity_logs(entity_type, entity_id);

-- 000016_login_logs.up.sql
CREATE TABLE IF NOT EXISTS login_logs(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    ip_address INET NOT NULL,
    user_agent TEXT,
    success BOOLEAN NOT NULL DEFAULT true,
    failure_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_login_logs_user_id FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE
);

-- Index for user-based lookups
CREATE INDEX idx_login_logs_user_id ON login_logs(user_id);
CREATE INDEX idx_login_logs_created_at ON login_logs(created_at);

-- 000017_seed_data.up.sql
-- Migration 017: Seed departments, programs, and semesters
-- ============================================================
-- NOTE: department names are stored in LOWERCASE for consistency
-- with the code-level lowercase comparison used in handlers.
-- ============================================================

-- ============================================================
-- STEP 1: Departments
-- 7 departments total: 1 admin + 6 academic
-- ============================================================
INSERT INTO departments (dept_name) VALUES
  ('administrator'),
  ('applied sciences'),
  ('civil engineering'),
  ('electrical engineering'),
  ('electronics and computer engineering'),
  ('mechanical and automobile engineering'),
  ('geomatics engineering')
ON CONFLICT (dept_name) DO NOTHING;

-- ============================================================
-- STEP 2: Programs
-- Each program is linked to its correct department.
--
-- Groupings:
--   civil engineering                    -> BCE
--   electrical engineering               -> BEL
--   electronics and computer engineering -> BEI, BCT
--   mechanical and automobile engineering-> BME, BAME
--   geomatics engineering                -> BGE
-- ============================================================

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of civil engineering', 'BCE'
FROM departments d WHERE d.dept_name = 'civil engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of electrical engineering', 'BEL'
FROM departments d WHERE d.dept_name = 'electrical engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of electronics communication and information engineering', 'BEI'
FROM departments d WHERE d.dept_name = 'electronics and computer engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of computer engineering', 'BCT'
FROM departments d WHERE d.dept_name = 'electronics and computer engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of mechanical engineering', 'BME'
FROM departments d WHERE d.dept_name = 'mechanical and automobile engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of automobile engineering', 'BAME'
FROM departments d WHERE d.dept_name = 'mechanical and automobile engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of geomatics engineering', 'BGE'
FROM departments d WHERE d.dept_name = 'geomatics engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

-- ============================================================
-- STEP 3: Semesters
--
-- academic_year stores the BATCH YEAR (e.g. '2078').
-- 7 programs x 8 semesters x 5 batches = 280 rows total
-- ============================================================
INSERT INTO semesters (program_id, semester_number, academic_year, is_active)
SELECT
  p.id,
  s.sem,
  b.batch_year,
  true
FROM programs p
CROSS JOIN (VALUES (1),(2),(3),(4),(5),(6),(7),(8)) AS s(sem)
CROSS JOIN (
  VALUES ('2078'),('2079'),('2080'),('2081'),('2082')
) AS b(batch_year)
WHERE p.program_code IN ('BCE','BEL','BEI','BCT','BME','BAME','BGE')
ON CONFLICT (program_id, semester_number, academic_year) DO NOTHING;


-- 000018_class_routines.up.sql
CREATE TABLE IF NOT EXISTS classrooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_number VARCHAR(50) UNIQUE NOT NULL,
    capacity INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS routines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    semester_id UUID NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    shift VARCHAR(20) NOT NULL CHECK (shift IN ('MORNING', 'DAY')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_routine_semester_shift UNIQUE (semester_id, shift)
);

CREATE TABLE IF NOT EXISTS routine_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    routine_id UUID NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6 AND day_of_week != 6), -- 6 is Saturday (Holiday)
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    teacher_subject_id UUID NOT NULL REFERENCES teacher_subjects(id) ON DELETE CASCADE,
    classroom_id UUID REFERENCES classrooms(id) ON DELETE SET NULL,
    
    is_permanent BOOLEAN NOT NULL DEFAULT TRUE,
    specific_date DATE NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'APPROVED',
    
    proposed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_routine_slot_time CHECK (end_time > start_time)
);

CREATE INDEX idx_routine_slots_routine_day_time ON routine_slots(routine_id, day_of_week, start_time, end_time);
CREATE INDEX idx_routine_slots_teacher_subj ON routine_slots(teacher_subject_id);
CREATE INDEX idx_routine_slots_classroom ON routine_slots(classroom_id);


-- 000019_add_cr_vcr_roles.up.sql
-- Add CR and VCR roles to USER_ROLE enum
ALTER TYPE USER_ROLE ADD VALUE IF NOT EXISTS 'cr';
ALTER TYPE USER_ROLE ADD VALUE IF NOT EXISTS 'vcr';


-- 000020_update_classrooms_table.up.sql
ALTER TABLE classrooms ADD COLUMN block VARCHAR(50) NOT NULL DEFAULT 'RIC';
ALTER TABLE classrooms ADD COLUMN floor INT NOT NULL DEFAULT 1;

-- Drop unique constraint on room_number as it might be same in different blocks
ALTER TABLE classrooms DROP CONSTRAINT classrooms_room_number_key;
-- Add unique constraint on block and room_number
ALTER TABLE classrooms ADD CONSTRAINT uk_block_room UNIQUE (block, room_number);


-- 000021_seed_blocks_classrooms.up.sql
-- Classrooms seeding has been removed.
-- Administrators/HOD will create classrooms dynamically through the Admin/HOD panels.


-- 000022_add_dept_to_classrooms.up.sql
ALTER TABLE classrooms ADD COLUMN dept_id UUID;
ALTER TABLE classrooms ADD CONSTRAINT fk_classrooms_dept_id FOREIGN KEY (dept_id) REFERENCES departments(id) ON DELETE CASCADE;

-- If there are existing classrooms, they might need a default department or be deleted.
-- For now, let's keep it nullable or assign a dummy if needed. 
-- But ideally, it should be NOT NULL.


-- 000023_add_dhod_role.up.sql
-- Add 'dhod' to the user_role enum
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'dhod';


-- 000024_add_classroom_device_id.up.sql
ALTER TABLE classrooms ADD COLUMN IF NOT EXISTS device_id VARCHAR(100);

CREATE UNIQUE INDEX IF NOT EXISTS idx_classrooms_device_id_unique
ON classrooms(device_id)
WHERE device_id IS NOT NULL AND device_id <> '';


-- 000025_add_late_attendance_status.up.sql
ALTER TYPE ATTENDANCE_STATUS ADD VALUE IF NOT EXISTS 'late';


-- 000026_allow_saturday_classes.up.sql
ALTER TABLE routine_slots DROP CONSTRAINT IF EXISTS routine_slots_day_of_week_check;
ALTER TABLE routine_slots ADD CONSTRAINT routine_slots_day_of_week_check CHECK (day_of_week BETWEEN 0 AND 6);


