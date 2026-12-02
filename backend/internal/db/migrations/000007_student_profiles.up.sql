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