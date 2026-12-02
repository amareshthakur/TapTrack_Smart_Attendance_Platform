ALTER TABLE classrooms ADD COLUMN dept_id UUID;
ALTER TABLE classrooms ADD CONSTRAINT fk_classrooms_dept_id FOREIGN KEY (dept_id) REFERENCES departments(id) ON DELETE CASCADE;

-- If there are existing classrooms, they might need a default department or be deleted.
-- For now, let's keep it nullable or assign a dummy if needed. 
-- But ideally, it should be NOT NULL.
