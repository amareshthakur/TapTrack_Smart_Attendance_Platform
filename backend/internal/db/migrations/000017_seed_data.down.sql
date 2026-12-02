-- Rollback migration 017: Remove seeded data

DELETE FROM semesters
WHERE program_id IN (
    SELECT id FROM programs
    WHERE program_code IN ('BCE','BEL','BEI','BCT','BME','BAME','BGE')
);

DELETE FROM programs
WHERE program_code IN ('BCE','BEL','BEI','BCT','BME','BAME','BGE');

DELETE FROM departments
WHERE dept_name IN (
    'administrator',
    'applied sciences',
    'civil engineering',
    'electrical engineering',
    'electronics and computer engineering',
    'mechanical and automobile engineering',
    'geomatics engineering'
);
