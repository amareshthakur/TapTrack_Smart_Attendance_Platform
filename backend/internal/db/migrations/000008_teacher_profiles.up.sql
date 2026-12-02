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