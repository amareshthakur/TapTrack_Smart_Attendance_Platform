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