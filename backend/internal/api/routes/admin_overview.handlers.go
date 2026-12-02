package api

import (
	"net/http"
	"sync"

	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
)

// GetAdminOverview returns departments, programs, semesters, subjects, and
// aggregated stats in a single response. All five SQL queries run in parallel.
func (S *Server) GetAdminOverview(ctx *gin.Context) {
	pool := S.store.(*sqlc.PostgreStore).GetPool()

	type dept struct {
		ID   string `json:"id"`
		Name string `json:"name"`
	}
	type program struct {
		ID          string `json:"id"`
		DeptID      string `json:"dept_id"`
		ProgramName string `json:"program_name"`
		ProgramCode string `json:"program_code"`
	}
	type semester struct {
		ID             string `json:"id"`
		ProgramID      string `json:"program_id"`
		SemesterNumber int    `json:"semester_number"`
		AcademicYear   string `json:"academic_year"`
		IsActive       bool   `json:"is_active"`
	}
	type subject struct {
		ID          string `json:"id"`
		ProgramID   string `json:"program_id"`
		SemesterID  string `json:"semester_id"`
		SubjectName string `json:"subject_name"`
		SubjectCode string `json:"subject_code"`
	}
	type deptStat struct {
		DeptID   string `json:"dept_id"`
		Teachers int64  `json:"teachers"`
		Students int64  `json:"students"`
		Batches  int64  `json:"batches"`
		Subjects int64  `json:"subjects"`
		Routines int64  `json:"routines"`
	}

	var (
		mu       sync.Mutex
		wg       sync.WaitGroup
		fetchErr error

		depts     []dept
		programs  []program
		semesters []semester
		subjects  []subject
		statsByID = map[string]*deptStat{}
	)

	setErr := func(err error) {
		mu.Lock()
		if fetchErr == nil {
			fetchErr = err
		}
		mu.Unlock()
	}

	// ── 1. Departments ──────────────────────────────────────────────────
	wg.Add(1)
	go func() {
		defer wg.Done()
		rows, err := pool.Query(ctx, `SELECT id, dept_name FROM departments ORDER BY dept_name`)
		if err != nil {
			setErr(err)
			return
		}
		defer rows.Close()
		var result []dept
		for rows.Next() {
			var d dept
			if err := rows.Scan(&d.ID, &d.Name); err != nil {
				setErr(err)
				return
			}
			result = append(result, d)
		}
		mu.Lock()
		depts = result
		mu.Unlock()
	}()

	// ── 2. All programs ─────────────────────────────────────────────────
	wg.Add(1)
	go func() {
		defer wg.Done()
		rows, err := pool.Query(ctx, `SELECT id, dept_id, program_name, COALESCE(program_code, '') FROM programs ORDER BY program_name`)
		if err != nil {
			setErr(err)
			return
		}
		defer rows.Close()
		var result []program
		for rows.Next() {
			var p program
			if err := rows.Scan(&p.ID, &p.DeptID, &p.ProgramName, &p.ProgramCode); err != nil {
				setErr(err)
				return
			}
			result = append(result, p)
		}
		mu.Lock()
		programs = result
		mu.Unlock()
	}()

	// ── 3. All semesters ────────────────────────────────────────────────
	wg.Add(1)
	go func() {
		defer wg.Done()
		rows, err := pool.Query(ctx, `SELECT id, program_id, semester_number, academic_year, is_active FROM semesters ORDER BY semester_number`)
		if err != nil {
			setErr(err)
			return
		}
		defer rows.Close()
		var result []semester
		for rows.Next() {
			var s semester
			if err := rows.Scan(&s.ID, &s.ProgramID, &s.SemesterNumber, &s.AcademicYear, &s.IsActive); err != nil {
				setErr(err)
				return
			}
			result = append(result, s)
		}
		mu.Lock()
		semesters = result
		mu.Unlock()
	}()

	// ── 4. All subjects ─────────────────────────────────────────────────
	wg.Add(1)
	go func() {
		defer wg.Done()
		rows, err := pool.Query(ctx, `SELECT id, program_id, semester_id, subject_name, subject_code FROM subjects ORDER BY subject_name`)
		if err != nil {
			setErr(err)
			return
		}
		defer rows.Close()
		var result []subject
		for rows.Next() {
			var s subject
			if err := rows.Scan(&s.ID, &s.ProgramID, &s.SemesterID, &s.SubjectName, &s.SubjectCode); err != nil {
				setErr(err)
				return
			}
			result = append(result, s)
		}
		mu.Lock()
		subjects = result
		mu.Unlock()
	}()

	// ── 5. Aggregated stats per department (all in SQL, no loops) ───────
	wg.Add(1)
	go func() {
		defer wg.Done()
		rows, err := pool.Query(ctx, `
			WITH
			teacher_counts AS (
				SELECT dept_id::text, COUNT(*) AS cnt FROM teacher_profiles GROUP BY dept_id
			),
			student_counts AS (
				SELECT p.dept_id::text, COUNT(*) AS cnt
				FROM student_profiles sp JOIN programs p ON sp.program_id = p.id
				GROUP BY p.dept_id
			),
			batch_counts AS (
				SELECT p.dept_id::text, COUNT(DISTINCT s.academic_year) AS cnt
				FROM semesters s JOIN programs p ON s.program_id = p.id
				GROUP BY p.dept_id
			),
			subject_counts AS (
				SELECT p.dept_id::text, COUNT(*) AS cnt
				FROM subjects sub JOIN programs p ON sub.program_id = p.id
				GROUP BY p.dept_id
			),
			routine_counts AS (
				SELECT p.dept_id::text, COUNT(*) AS cnt
				FROM routines r
				JOIN semesters s ON r.semester_id = s.id
				JOIN programs p ON s.program_id = p.id
				GROUP BY p.dept_id
			)
			SELECT
				d.id::text,
				COALESCE(tc.cnt, 0),
				COALESCE(sc.cnt, 0),
				COALESCE(bc.cnt, 0),
				COALESCE(subc.cnt, 0),
				COALESCE(rc.cnt, 0)
			FROM departments d
			LEFT JOIN teacher_counts  tc   ON tc.dept_id   = d.id::text
			LEFT JOIN student_counts  sc   ON sc.dept_id   = d.id::text
			LEFT JOIN batch_counts    bc   ON bc.dept_id   = d.id::text
			LEFT JOIN subject_counts  subc ON subc.dept_id = d.id::text
			LEFT JOIN routine_counts  rc   ON rc.dept_id   = d.id::text
		`)
		if err != nil {
			setErr(err)
			return
		}
		defer rows.Close()
		result := map[string]*deptStat{}
		for rows.Next() {
			var ds deptStat
			if err := rows.Scan(&ds.DeptID, &ds.Teachers, &ds.Students, &ds.Batches, &ds.Subjects, &ds.Routines); err != nil {
				setErr(err)
				return
			}
			result[ds.DeptID] = &ds
		}
		mu.Lock()
		statsByID = result
		mu.Unlock()
	}()

	wg.Wait()

	if fetchErr != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": fetchErr.Error()})
		return
	}

	// Build totals from the per-dept stats
	var totals struct {
		Teachers int64 `json:"total_teachers"`
		Students int64 `json:"total_students"`
		Batches  int64 `json:"total_batches"`
		Subjects int64 `json:"total_subjects"`
		Routines int64 `json:"total_routines"`
	}
	batchSet := map[string]bool{}
	for _, s := range semesters {
		batchSet[s.AcademicYear] = true
	}
	for _, ds := range statsByID {
		totals.Teachers += ds.Teachers
		totals.Students += ds.Students
		totals.Subjects += ds.Subjects
		totals.Routines += ds.Routines
	}
	totals.Batches = int64(len(batchSet))

	// Attach dept names to stats
	type deptStatNamed struct {
		deptStat
		DeptName string `json:"dept_name"`
	}
	byDept := make([]deptStatNamed, 0, len(depts))
	for _, d := range depts {
		ds, ok := statsByID[d.ID]
		if !ok {
			ds = &deptStat{DeptID: d.ID}
		}
		byDept = append(byDept, deptStatNamed{deptStat: *ds, DeptName: d.Name})
	}

	ctx.JSON(http.StatusOK, gin.H{
		"departments": depts,
		"programs":    programs,
		"semesters":   semesters,
		"subjects":    subjects,
		"stats": gin.H{
			"total_teachers": totals.Teachers,
			"total_students": totals.Students,
			"total_batches":  totals.Batches,
			"total_subjects": totals.Subjects,
			"total_routines": totals.Routines,
			"by_department":  byDept,
		},
	})
}
