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