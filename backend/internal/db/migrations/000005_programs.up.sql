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