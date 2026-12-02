-- Migration 017: Seed departments, programs, and semesters
-- ============================================================
-- NOTE: department names are stored in LOWERCASE for consistency
-- with the code-level lowercase comparison used in handlers.
-- ============================================================

-- ============================================================
-- STEP 1: Departments
-- 7 departments total: 1 admin + 6 academic
-- ============================================================
INSERT INTO departments (dept_name) VALUES
  ('administrator'),
  ('applied sciences'),
  ('civil engineering'),
  ('electrical engineering'),
  ('electronics and computer engineering'),
  ('mechanical and automobile engineering'),
  ('geomatics engineering')
ON CONFLICT (dept_name) DO NOTHING;

-- ============================================================
-- STEP 2: Programs
-- Each program is linked to its correct department.
--
-- Groupings:
--   civil engineering                    -> BCE
--   electrical engineering               -> BEL
--   electronics and computer engineering -> BEI, BCT
--   mechanical and automobile engineering-> BME, BAME
--   geomatics engineering                -> BGE
-- ============================================================

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of civil engineering', 'BCE'
FROM departments d WHERE d.dept_name = 'civil engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of electrical engineering', 'BEL'
FROM departments d WHERE d.dept_name = 'electrical engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of electronics communication and information engineering', 'BEI'
FROM departments d WHERE d.dept_name = 'electronics and computer engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of computer engineering', 'BCT'
FROM departments d WHERE d.dept_name = 'electronics and computer engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of mechanical engineering', 'BME'
FROM departments d WHERE d.dept_name = 'mechanical and automobile engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of automobile engineering', 'BAME'
FROM departments d WHERE d.dept_name = 'mechanical and automobile engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

INSERT INTO programs (dept_id, program_name, program_code)
SELECT d.id, 'bachelor of geomatics engineering', 'BGE'
FROM departments d WHERE d.dept_name = 'geomatics engineering'
ON CONFLICT (dept_id, program_name) DO NOTHING;

-- ============================================================
-- STEP 3: Semesters
--
-- academic_year stores the BATCH YEAR (e.g. '2078').
-- 7 programs x 8 semesters x 5 batches = 280 rows total
-- ============================================================
INSERT INTO semesters (program_id, semester_number, academic_year, is_active)
SELECT
  p.id,
  s.sem,
  b.batch_year,
  true
FROM programs p
CROSS JOIN (VALUES (1),(2),(3),(4),(5),(6),(7),(8)) AS s(sem)
CROSS JOIN (
  VALUES ('2078'),('2079'),('2080'),('2081'),('2082')
) AS b(batch_year)
WHERE p.program_code IN ('BCE','BEL','BEI','BCT','BME','BAME','BGE')
ON CONFLICT (program_id, semester_number, academic_year) DO NOTHING;
