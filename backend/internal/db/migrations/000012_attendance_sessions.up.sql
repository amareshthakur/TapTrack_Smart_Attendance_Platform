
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