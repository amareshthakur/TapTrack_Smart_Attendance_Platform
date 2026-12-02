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