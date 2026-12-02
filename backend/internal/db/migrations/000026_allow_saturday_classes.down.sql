ALTER TABLE routine_slots DROP CONSTRAINT IF EXISTS routine_slots_day_of_week_check;
ALTER TABLE routine_slots ADD CONSTRAINT routine_slots_day_of_week_check CHECK (day_of_week BETWEEN 0 AND 6 AND day_of_week != 6);
