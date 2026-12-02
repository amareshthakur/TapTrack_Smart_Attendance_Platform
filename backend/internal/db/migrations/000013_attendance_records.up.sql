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