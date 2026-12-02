
CREATE TABLE IF NOT EXISTS attendance_overrides(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attendance_record_id UUID NOT NULL,
    old_status ATTENDANCE_STATUS NOT NULL,
    new_status ATTENDANCE_STATUS NOT NULL,
    changed_by UUID NOT NULL,
    reason TEXT NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_attendance_overrides_record_id FOREIGN KEY (attendance_record_id) 
        REFERENCES attendance_records(id) ON DELETE CASCADE,
    CONSTRAINT fk_attendance_overrides_changed_by FOREIGN KEY (changed_by) 
        REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT chk_override_status CHECK (old_status != new_status)
);