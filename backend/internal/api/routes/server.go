package api

import (
	"time"

	"github.com/attendence_backend/internal/api/middleware"
	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/cloudinary"
	"github.com/attendence_backend/internal/config"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/attendence_backend/internal/mail"
	"github.com/gin-gonic/gin"
)

type Server struct {
	config            config.Config
	store             sqlc.Store
	tokenMaker        auth.Maker
	emailSender       mail.EmailSender
	cloudinaryService *cloudinary.Service
	router            *gin.Engine
}

func NewServer(config config.Config, store sqlc.Store) (*Server, error) {
	tokenMaker, err := auth.NewPasetoMaker(config.TokenSymmetricKey)
	if err != nil {
		return nil, err
	}

	var emailSender mail.EmailSender
	if config.BrevoAPIKey != "" {
		emailSender = mail.NewBrevoSender(
			config.BrevoAPIKey,
			"Attendance System",
			"uma.nath000000@gmail.com",
		)
	} else {
		emailSender = mail.NewGmailSender(
			"Attendance System",
			config.SMTPFrom,
			config.SMTPUsername,
			config.SMTPPassword,
			config.SMTPHost,
			config.SMTPPort,
		)
	}

	cloudinaryService, err := cloudinary.NewService(config)
	if err != nil {
		return nil, err
	}

	server := &Server{
		config:            config,
		store:             store,
		tokenMaker:        tokenMaker,
		emailSender:       emailSender,
		cloudinaryService: cloudinaryService,
	}

	server.setupRouter()
	return server, nil
}

func (S *Server) setupRouter() {
	router := gin.Default()

	// Global middleware
	router.Use(middleware.ErrorHandlerMiddleware())
	router.Use(middleware.TimeoutMiddleware(10 * time.Second))
	router.Use(middleware.SecurityHeadersMiddleware())
	router.Use(middleware.RequestIDMiddleware())
	router.Use(middleware.CORSMiddleware())

	// Health check — tests DB connectivity
	router.GET("/health", func(ctx *gin.Context) {
		if err := S.store.Ping(ctx); err != nil {
			ctx.JSON(500, gin.H{"status": "db_error", "error": err.Error()})
			return
		}
		ctx.JSON(200, gin.H{"status": "ok"})
	})

	// Public API routes with strict rate limiting
	deviceAPI := router.Group("/api")
	deviceAPI.Use(middleware.ModerateRateLimitMiddleware())
	deviceAPI.POST("/attendance", S.MarkDeviceAttendance)
	deviceAPI.POST("/device/fingerprint-enroll", S.DeviceEnrollFingerprint)

	api := router.Group("/api")
	api.Use(middleware.StrictRateLimitMiddleware()) // 5 req/min for auth endpoints
	api.POST("/signup", S.CreateUser)
	api.POST("/login", S.Login)
	api.POST("/verify-email", S.VerifyEmail)
	api.POST("/resend-otp", S.ResendOTP)
	api.POST("/forgot-password", S.ForgotPassword)
	api.POST("/reset-password", S.ResetPassword)
	api.POST("/departments", S.CreateDepartments)
	api.POST("/programs", S.CreatePrograms)
	api.POST("/semesters", S.CreateSemesters)

	// Authenticated routes with moderate rate limiting
	authRoutes := router.Group("v1/api")
	authRoutes.Use(middleware.AuthMiddleware(S.tokenMaker))
	authRoutes.Use(middleware.ModerateRateLimitMiddleware()) // 100 req/min for authenticated users
	authRoutes.GET("/me", S.GetCurrentUser)
	authRoutes.GET("/departments", S.GetDepartments) // List departments for profile completion
	authRoutes.POST("/student_reg", S.CreateStudentProfile)
	authRoutes.POST("/teacher_reg", S.CreateTeacherProfile)
	authRoutes.GET("/student/dashboard", S.GetStudentDashboard)
	authRoutes.GET("/student/attendance/records", S.GetStudentAttendanceRecords)
	authRoutes.GET("/teacher/dashboard", S.GetTeacherDashboard)
	authRoutes.GET("/teacher/dashboard/subjects/:subject_id/attendance", S.GetSubjectAttendanceSheet)
	authRoutes.POST("/teacher/dashboard/subjects/:subject_id/attendance/mark", S.ManualMarkAttendance)

	// Image Upload Routes
	authRoutes.POST("/upload/image", S.UploadImage)
	authRoutes.PUT("/student/image", S.UpdateStudentProfileImage)
	authRoutes.PUT("/teacher/image", S.UpdateTeacherProfileImage)

	// Student semester management
	authRoutes.GET("/student/available-semesters", S.GetStudentAvailableSemesters)
	authRoutes.PUT("/student/semester", S.UpdateStudentSemesterHandler)

	// Programs and Semesters list (for profile completion and subject management)
	authRoutes.GET("/programs", S.ListProgramsHandler)
	authRoutes.GET("/semesters", S.ListSemestersHandler)

	// Subjects management (any auth user can read, admin/hod only for writes)
	authRoutes.GET("/subjects", S.ListSubjectsHandler)

	// Subject mutations (admin/hod only)
	subjectMgmt := authRoutes.Group("")
	subjectMgmt.Use(middleware.HierarchicalRoleMiddleware("hod"))
	{
		subjectMgmt.POST("/admin/subjects", S.CreateSubjectHandler)
		subjectMgmt.DELETE("/admin/subjects/:id", S.DeleteSubjectHandler)
	}

	// Admin/HOD routes (subject management and dashboard)
	adminRoutes := authRoutes.Group("/admin")
	adminRoutes.Use(middleware.HierarchicalRoleMiddleware("hod"))
	{
		adminRoutes.GET("/teachers", S.ListTeachersHandler)
		adminRoutes.POST("/assign-subject", S.AssignSubjectHandler)
		adminRoutes.DELETE("/assign-subject", S.RemoveSubjectAssignmentHandler)
		adminRoutes.GET("/teacher-subjects", S.ListTeacherAssignmentsHandler)
		adminRoutes.GET("/subject-teachers", S.ListSubjectTeachersHandler)
		adminRoutes.GET("/dashboard-stats", S.GetAdminDashboardStats)
		adminRoutes.GET("/overview", S.GetAdminOverview)
		adminRoutes.GET("/teachers-with-roles", S.ListTeachersWithRolesHandler)
	}

	// Routines
	routineRoutes := authRoutes.Group("/routines")
	{
		routineRoutes.GET("", S.GetRoutineHandler)
		routineRoutes.GET("/list", S.ListRoutinesByDeptHandler)

		// Admin/HOD only
		managementRoutes := routineRoutes.Group("")
		managementRoutes.Use(middleware.HierarchicalRoleMiddleware("hod"))
		{
			managementRoutes.POST("", S.CreateRoutineHandler)
			managementRoutes.POST("/confirm", S.ConfirmRoutineHandler)
			managementRoutes.POST("/slots", S.AdminCreateRoutineSlotHandler)
			managementRoutes.PUT("/slots/:id", S.AdminUpdateRoutineSlotHandler)
			managementRoutes.DELETE("/slots/:id", S.AdminDeleteRoutineSlotHandler)
			managementRoutes.DELETE("/:id", S.DeleteRoutineHandler)
		}

		// Teacher only
		teacherRoutes := routineRoutes.Group("/teacher")
		teacherRoutes.Use(middleware.HierarchicalRoleMiddleware("teacher"))
		{
			teacherRoutes.POST("/proposals", S.TeacherProposeSlotHandler) // legacy
			teacherRoutes.GET("/all", S.GetTeacherInvolvedRoutines)
			teacherRoutes.GET("/mine", S.GetTeacherSpecificRoutine)
			teacherRoutes.POST("/request-change", S.RequestTeacherRoutineChange)
		}

		// CR/VCR only
		crRoutes := routineRoutes.Group("/cr")
		crRoutes.Use(middleware.HierarchicalRoleMiddleware("vcr")) // Both CR and VCR have level 2
		{
			crRoutes.PUT("/proposals/:id/approve", S.CRApproveSlotHandler) // legacy
			crRoutes.PUT("/proposals/:id/reject", S.CRRejectSlotHandler)   // legacy
			crRoutes.GET("/routine-requests", S.GetPendingRoutineRequests)
			crRoutes.POST("/routine-requests/:id/approve", S.HandleRoutineRequestApproval)
		}
	}

	// User Management (HOD/Admin)
	userMgmt := authRoutes.Group("/users")
	userMgmt.Use(middleware.HierarchicalRoleMiddleware("hod"))
	{
		userMgmt.GET("/students-in-semester", S.ListStudentsInSemesterHandler)
		userMgmt.GET("/students", S.ListStudentsByDepartmentHandler)
		userMgmt.POST("/assign-role", S.AssignUserRoleHandler)
	}

	// Semester activation (HOD/Admin)
	semesterRoutes := authRoutes.Group("/semesters")
	semesterRoutes.Use(middleware.HierarchicalRoleMiddleware("hod"))
	{
		semesterRoutes.PUT("/:id/activate", S.ActivateSemesterHandler)
	}

	// Hardware/Device Management Routes
	hardwareRoutes := authRoutes.Group("/hardware")
	{
		// RFID Assignment (Admin only)
		adminHardware := hardwareRoutes.Group("")
		adminHardware.Use(middleware.HierarchicalRoleMiddleware("hod"))
		{
			adminHardware.GET("/students", S.GetAllStudents)
			adminHardware.POST("/rfid/assign", S.AssignRFIDToStudent)
			adminHardware.PUT("/rfid/edit", S.EditRFIDCode)
		}

		// Fingerprint Enrollment and Status Check (Student)
		hardwareRoutes.POST("/fingerprint/enroll", S.EnrollFingerprint)
		hardwareRoutes.GET("/enrollment-status", S.CheckEnrollmentStatus)
	}

	// Classrooms
	classroomRoutes := authRoutes.Group("/classrooms")
	classroomRoutes.GET("", S.ListClassroomsHandler)
	{
		management := classroomRoutes.Group("")
		management.Use(middleware.HierarchicalRoleMiddleware("hod"))
		management.POST("", S.CreateClassroomHandler)
		management.PUT("/:id", S.UpdateClassroomHandler)
		management.DELETE("/:id", S.DeleteClassroomHandler)
	}

	// HOD-specific routes
	hodRoutes := authRoutes.Group("/hod")
	hodRoutes.Use(middleware.HierarchicalRoleMiddleware("hod"))
	{
		hodRoutes.GET("/dashboard-stats", S.GetHODDashboardStats)
		hodRoutes.PUT("/teachers/:id", S.UpdateTeacherHandler)
		hodRoutes.DELETE("/teachers/:id", S.DeleteTeacherHandler)
		hodRoutes.DELETE("/students/:id", S.DeleteStudentHandler)
		hodRoutes.GET("/subjects/:subject_id/attendance", S.GetSubjectAttendanceForHOD)
	}

	S.router = router
}

func (S *Server) GetRouter() *gin.Engine {
	return S.router
}

func (S *Server) Start(address string) error {
	return S.router.Run(address)
}

func ErrorResponse(err error) gin.H {
	return gin.H{"error": err.Error()}
}
