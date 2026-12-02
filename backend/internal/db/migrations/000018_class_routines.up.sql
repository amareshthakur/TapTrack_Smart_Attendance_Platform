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
