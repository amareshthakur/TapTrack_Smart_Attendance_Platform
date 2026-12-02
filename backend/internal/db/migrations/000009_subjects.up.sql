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