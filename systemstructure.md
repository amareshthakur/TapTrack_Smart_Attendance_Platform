# System Structure: TapTrack - A Smart Tracking System

Date analyzed: 2026-05-15

Project root: `C:\Users\umana\OneDrive\Desktop\attendence_wasted`

This document explains the complete structure and runtime behavior of the attendance system: how it starts, where it gets data, how attendance is captured, how data moves through the backend, how the frontend presents it, how the ESP32 device communicates with the server, and how the project is deployed.

## 1. System Summary

The project is a role-based smart attendance management system for WRC. It combines:

- A Go backend API that handles authentication, users, profiles, roles, routines, attendance, hardware enrollment, dashboards, and database operations.
- A PostgreSQL database that stores users, students, teachers, departments, programs, semesters, subjects, routines, classroom data, attendance sessions, attendance records, and logs.
- A Next.js frontend called "TapTrack" that gives different dashboards and management screens to students, teachers, admins, HODs, DHODs, CRs, and VCRs.
- ESP32 firmware that reads RFID cards and fingerprint scans, sends attendance events to the backend, and guides users through LCD messages.
- External services for image uploads, email OTP delivery, hosting, and database hosting.

At a high level, the system uses classroom routines to decide whether a student is currently allowed to mark attendance. A device scan is accepted only when the student belongs to the active program and semester and there is an approved routine slot active at that time. The backend then creates or finds the class schedule and attendance session for that day and stores the student's attendance record.

## 2. Repository Layout

The root repository is organized into these main areas:

```text
attendence_wasted/
  backend/                 Go backend API, database access, migrations, deployment files
  frontend/                Next.js frontend application
  firmware/                ESP32 Arduino firmware copy
  codeforesp32/            ESP32 Arduino firmware copy
  scripts/                 Utility scripts, including database migration helper
  node_modules/            Root-level Node dependencies
  render.yaml              Render deployment definition for backend
  export_db.sh             Local PostgreSQL export helper
  HANDOFF.md               Existing handoff notes
  .gitignore               Git ignore rules
```

Important note: both `firmware/codeforesp32.ino` and `codeforesp32/codeforesp32.ino` contain the same ESP32 program.

## 3. Overall Architecture

```text
Student / Teacher / Admin / HOD / CR / VCR
        |
        | Browser
        v
Next.js Frontend
        |
        | HTTP REST API with Bearer access token
        v
Go Gin Backend API
        |
        | SQL through sqlc and pgx
        v
PostgreSQL Database

ESP32 RFID/Fingerprint Device
        |
        | HTTP POST with X-Device-API-Key
        v
Go Gin Backend API

Backend also integrates with:
  - Cloudinary for profile image uploads
  - Brevo or Gmail SMTP for OTP email
  - Railway/Render/Vercel style hosting depending on environment files
```

The system is API-first. The frontend does not directly access the database. The ESP32 also does not directly access the database. Both communicate through the backend, and the backend is the only layer that applies business rules such as role permissions, routine validation, class time validation, and attendance status calculation.

## 4. How The System Starts

### 4.1 Backend Startup

Backend entrypoint:

```text
backend/cmd/server/main.go
```

Startup sequence:

1. The backend initializes a Zap production logger.
2. It loads configuration using `config.LoadConfig(".")`.
3. It reads `DATABASE_URL` from environment variables first.
4. If `DATABASE_URL` is not found directly in the environment, it falls back to the Viper-loaded configuration.
5. It protects against accidentally passing a value like `DATABASE_URL=postgresql://...` by stripping the prefix before connecting.
6. It opens a PostgreSQL connection pool using `pgxpool.New`.
7. It pings the database to verify that the connection is valid.
8. It creates a SQL store with `sqlc.NewStore(connPool)`.
9. It creates the API server with `api.NewServer(cfg, store)`.
10. It creates an `http.Server` with configured address and timeouts.
11. It starts the server in a goroutine.
12. It listens for `SIGINT` or `SIGTERM`.
13. On shutdown, it gives the server 10 seconds to stop gracefully.

The backend HTTP server uses these settings:

- Address: from `HTTP_SERVER_ADDRESS`
- Read timeout: 15 seconds
- Write timeout: 15 seconds
- Idle timeout: 60 seconds
- Max header size: 1 MB
- Graceful shutdown timeout: 10 seconds

### 4.2 Backend Configuration

Configuration file:

```text
backend/internal/config/config.go
```

The backend can load values from a local `app.env` file and from environment variables.

Required configuration:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `HTTP_SERVER_ADDRESS` | Host and port for the API server |
| `TOKEN_SYMMETRIC_KEY` | 32-character key used for PASETO tokens |
| `ACCESS_TOKEN_DURATION` | Lifetime of access tokens |
| `REFRESH_TOKEN_DURATION` | Lifetime of refresh tokens |

Optional configuration:

| Variable | Purpose |
| --- | --- |
| `SMTP_HOST` | SMTP host for OTP email |
| `SMTP_PORT` | SMTP port |
| `SMTP_USERNAME` | SMTP username |
| `SMTP_PASSWORD` | SMTP password |
| `SMTP_FROM` | Sender email address |
| `CLOUDINARY_URL` | Cloudinary image upload connection URL |
| `DEVICE_API_KEY` | Secret key expected from ESP32 devices |
| `BREVO_API_KEY` | Brevo email API key |

Important behavior:

- `TOKEN_SYMMETRIC_KEY` must be exactly 32 characters because the PASETO token maker requires it.
- If `BREVO_API_KEY` is present, the backend uses Brevo for email.
- If `BREVO_API_KEY` is not present, the backend uses SMTP.
- If `DEVICE_API_KEY` is empty, the device attendance endpoint does not enforce device API key validation.

### 4.3 Frontend Startup

Frontend application directory:

```text
frontend/
```

Important files:

```text
frontend/package.json
frontend/app/layout.tsx
frontend/app/page.tsx
frontend/app/dashboard/layout.tsx
frontend/lib/api.ts
frontend/lib/auth.ts
frontend/next.config.ts
```

Frontend startup behavior:

1. Next.js starts the React application.
2. `frontend/app/layout.tsx` defines global metadata, PWA metadata, fonts, and the Sonner toast provider.
3. `frontend/app/page.tsx` redirects the root path `/` to `/login`.
4. Public users can access `/login`, `/signup`, and `/email-verify`.
5. Dashboard routes are wrapped by `ProtectedRoute` and `GlobalHeaderWrapper`.
6. The frontend stores the backend API base URL in `NEXT_PUBLIC_API_URL`.
7. The production frontend environment points to the deployed backend:

```text
https://attendance-backend-production-cf00.up.railway.app
```

Frontend environment files:

| File | Purpose |
| --- | --- |
| `frontend/.env.local` | Local backend URL, usually `http://localhost:8080` |
| `frontend/.env.production` | Production backend URL |

### 4.4 ESP32 Device Startup

Firmware files:

```text
codeforesp32/codeforesp32.ino
firmware/codeforesp32.ino
```

Device startup sequence:

1. Serial communication starts at 115200 baud.
2. LCD display is initialized through I2C.
3. WiFi connection is started.
4. SPI is initialized for the RFID reader.
5. MFRC522 RFID reader is initialized.
6. UART2 is initialized for the fingerprint sensor.
7. The fingerprint sensor password is verified.
8. The LCD shows that the device is ready.
9. The main loop starts watching for RFID cards and fingerprint scans.

The ESP32 sends attendance events to:

```text
/api/attendance
```

It sends fingerprint enrollment updates to:

```text
/api/device/fingerprint-enroll
```

## 5. Backend Technology Stack

Backend stack:

| Area | Technology |
| --- | --- |
| Language | Go |
| HTTP framework | Gin |
| Database | PostgreSQL |
| Database driver | pgx/v5 and pgxpool |
| Query generation | sqlc |
| Config | Viper |
| Validation | go-playground/validator |
| Auth token | PASETO v4 local |
| Password hashing | bcrypt |
| Email | Brevo API or SMTP |
| Image upload | Cloudinary |
| Logging | Zap |
| Container | Docker |
| Deployment config | Railway and Render files |

Important backend folders:

```text
backend/cmd/server/             Main backend entrypoint
backend/internal/api/           HTTP server, routes, middleware, handlers
backend/internal/config/        Config loading and validation
backend/internal/db/migrations/ Database migrations
backend/internal/db/query/      SQL queries used by sqlc
backend/internal/db/sqlc/       Generated sqlc Go code and store wrapper
backend/internal/token/         PASETO token creation and verification
backend/internal/util/          Passwords, random values, validators
backend/internal/email/         Email sender implementations
backend/internal/cloudinary/    Cloudinary image upload service
```

## 6. Backend Server Structure

### 6.1 Server Creation

Server creation happens in:

```text
backend/internal/api/server.go
```

`api.NewServer(cfg, store)` does the following:

1. Creates a PASETO token maker using `TOKEN_SYMMETRIC_KEY`.
2. Creates an email sender.
3. Creates a Cloudinary image service.
4. Creates a `Server` struct with config, database store, token maker, validator, email sender, and image service.
5. Calls `setupRouter()` to register middleware and routes.

### 6.2 Database Store

Store wrapper:

```text
backend/internal/db/sqlc/dbStore.go
```

The store:

- Embeds sqlc's generated `Querier` interface.
- Holds a PostgreSQL connection pool.
- Provides `ExecTx(ctx, fn)` for transaction-safe database operations.
- Provides `Ping(ctx)` for database health checks.

Transaction behavior:

1. Begin transaction.
2. Create transaction-bound sqlc queries.
3. Run the provided callback.
4. Roll back if there is an error or panic.
5. Commit if everything succeeds.

This is used where several database operations must happen together, such as marking attendance and updating related attendance records.

### 6.3 Middleware

Backend middleware is registered in `setupRouter()`.

Main middleware:

| Middleware | Purpose |
| --- | --- |
| Request ID | Adds or preserves `X-Request-ID` |
| Logging | Logs request method, path, status, latency, client IP |
| Recovery | Recovers from panics and logs stack traces |
| Timeout | Gives each request a 10-second context timeout |
| Security headers | Adds frame, content type, CSP, referrer, and permissions headers |
| CORS | Allows local development and deployed frontend domains |
| Error handler | Converts internal errors into JSON responses |
| Rate limiter | Limits sensitive endpoints using an in-memory sliding window |
| Auth middleware | Validates Bearer access tokens |
| Role middleware | Restricts routes by role hierarchy |

Security headers include:

- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `X-XSS-Protection: 1; mode=block`
- `Content-Security-Policy: default-src 'self'; frame-ancestors 'none';`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

CORS allows:

- `http://localhost:3000`
- `http://127.0.0.1:3000`
- Vercel preview/production domains
- Railway domains

Allowed CORS methods:

- GET
- POST
- PUT
- PATCH
- DELETE
- HEAD
- OPTIONS

### 6.4 Role Hierarchy

The role middleware uses a numeric hierarchy:

| Role | Level |
| --- | --- |
| `admin` | 5 |
| `hod` | 4 |
| `dhod` | 4 |
| `teacher` | 3 |
| `cr` | 2 |
| `vcr` | 2 |
| `student` | 1 |

This means a route requiring `teacher` can also be accessed by `hod`, `dhod`, or `admin`, because they have higher role levels.

## 7. Authentication And User Flow

### 7.1 Token System

Token package:

```text
backend/internal/token/
```

The backend uses PASETO v4 local encrypted tokens. Each token payload includes:

- Token ID
- User ID
- User role
- Token type
- Issued time
- Expiry time

Token types:

| Token | Internal Type | Purpose |
| --- | --- | --- |
| Access token | `A` | Used for authenticated API requests |
| Refresh token | `R` | Stored in sessions for longer-lived login |

### 7.2 Signup

Endpoint:

```text
POST /api/signup
```

Signup flow:

1. User submits email, password, and role.
2. Backend validates the email format.
3. Backend validates password strength.
4. Backend only allows `student` and `teacher` self-signup.
5. Backend hashes the password using bcrypt.
6. Backend creates a row in `users`.
7. The new user starts with email verification and profile completion status handled separately.

Password rules:

- Minimum length: 8
- Must include uppercase letter
- Must include lowercase letter
- Must include number
- Must include special character
- Rejects common weak passwords

### 7.3 Login

Endpoint:

```text
POST /api/login
```

Login flow:

1. User submits email and password.
2. Backend finds user by email.
3. Backend checks bcrypt password hash.
4. Backend creates access and refresh tokens.
5. Backend creates a session row.
6. If email is not verified, backend creates an OTP row and sends OTP by email.
7. Backend returns the token, user information, and a redirect target.

If email is not verified, the frontend redirects to:

```text
/email-verify
```

If the profile is not completed, the frontend redirects to:

```text
/complete-profile
```

Otherwise, the frontend redirects to the correct dashboard.

### 7.4 Email Verification

Endpoints:

```text
POST /api/verify-email
POST /api/resend-otp
```

Email verification flow:

1. Backend creates a six-digit OTP.
2. OTP is stored in `email_verifications`.
3. OTP is sent through Brevo or SMTP.
4. User enters OTP in the frontend.
5. Backend verifies the latest unused OTP for that user.
6. Backend marks the user email as verified.
7. Backend marks the OTP as used.

### 7.5 Current User

Endpoint:

```text
GET /v1/api/me
```

Returns:

- User ID
- Email
- Role
- Email verification status
- Profile completion status

The frontend uses this endpoint to protect routes and decide which dashboard to show.

## 8. Backend API Map

### 8.1 Public Health And Device Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Check backend health and database connectivity |
| POST | `/api/attendance` | Receive RFID/fingerprint attendance from ESP32 |
| POST | `/api/device/fingerprint-enroll` | Receive fingerprint enrollment result from ESP32 |

### 8.2 Public Auth And Setup Routes

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/signup` | Create a student or teacher user |
| POST | `/api/login` | Authenticate and create session/tokens |
| POST | `/api/verify-email` | Verify email OTP |
| POST | `/api/resend-otp` | Send another OTP |
| POST | `/api/departments` | Create department |
| POST | `/api/programs` | Create program |
| POST | `/api/semesters` | Create semester |

### 8.3 Authenticated Base Routes

All routes below are under:

```text
/v1/api
```

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/me` | Get current authenticated user |
| GET | `/departments` | List departments |
| POST | `/student_reg` | Complete student profile |
| POST | `/teacher_reg` | Complete teacher profile |

### 8.4 Student Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/student/dashboard` | Student profile and attendance summary |
| GET | `/student/attendance/records` | Detailed attendance records by subject |
| GET | `/student/available-semesters` | Semesters available for student batch/program |
| PUT | `/student/semester` | Update student semester |
| PUT | `/student/image` | Update student profile image |

### 8.5 Teacher Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/teacher/dashboard` | Teacher profile and assigned subjects |
| GET | `/teacher/dashboard/subjects/:subject_id/attendance` | Subject attendance sheet |
| POST | `/teacher/dashboard/subjects/:subject_id/attendance/mark` | Manually mark attendance |
| PUT | `/teacher/image` | Update teacher profile image |

### 8.6 Shared Data Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/programs` | List programs |
| GET | `/semesters` | List semesters |
| GET | `/subjects` | List subjects |
| GET | `/classrooms` | List classrooms |
| POST | `/upload/image` | Upload image to Cloudinary |

### 8.7 Admin And HOD Management Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/teachers` | List teachers |
| POST | `/admin/assign-subject` | Assign subject to teacher |
| DELETE | `/admin/assign-subject` | Remove teacher-subject assignment |
| GET | `/admin/teacher-subjects` | List teacher-subject assignments |
| GET | `/admin/subject-teachers` | List teachers for a subject |
| GET | `/admin/dashboard-stats` | Admin dashboard statistics |
| GET | `/admin/overview` | Combined admin overview payload |
| GET | `/admin/teachers-with-roles` | Teachers including role information |
| POST | `/admin/subjects` | Create subject |
| DELETE | `/admin/subjects/:id` | Delete subject |
| GET | `/users/students-in-semester` | List students in semester |
| GET | `/users/students` | List students for management |
| POST | `/users/assign-role` | Assign role to user |
| PUT | `/semesters/:id/activate` | Activate semester |
| POST | `/classrooms` | Create classroom |
| DELETE | `/classrooms/:id` | Delete classroom |
| GET | `/hod/dashboard-stats` | HOD dashboard statistics |
| PUT | `/hod/teachers/:id` | Update teacher |
| DELETE | `/hod/teachers/:id` | Delete teacher |
| DELETE | `/hod/students/:id` | Delete student |
| GET | `/hod/subjects/:subject_id/attendance` | HOD subject attendance view |

### 8.8 Hardware Management Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/hardware/students` | List students for hardware assignment |
| POST | `/hardware/rfid/assign` | Assign RFID to student |
| PUT | `/hardware/rfid/edit` | Edit RFID assignment |
| POST | `/hardware/fingerprint/enroll` | Save fingerprint ID entered through web |
| GET | `/hardware/enrollment-status` | Get current student's RFID/fingerprint state |

### 8.9 Routine Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/routines` | Get routine and slots |
| GET | `/routines/list` | List routines |
| POST | `/routines` | Create routine |
| POST | `/routines/confirm` | Confirm/replace routine slots |
| POST | `/routines/slots` | Create routine slot |
| PUT | `/routines/slots/:id` | Update routine slot |
| DELETE | `/routines/slots/:id` | Delete routine slot |
| DELETE | `/routines/:id` | Delete routine |
| POST | `/routines/teacher/proposals` | Teacher proposes routine slot |
| GET | `/routines/teacher/all` | Teacher views all relevant routine slots |
| GET | `/routines/teacher/mine` | Teacher views own routine slots |
| POST | `/routines/teacher/request-change` | Teacher requests cancel/reschedule |
| PUT | `/routines/cr/proposals/:id/approve` | CR approves legacy proposed slot |
| PUT | `/routines/cr/proposals/:id/reject` | CR rejects legacy proposed slot |
| GET | `/routines/cr/routine-requests` | CR/VCR views pending teacher routine requests |
| POST | `/routines/cr/routine-requests/:id/approve` | CR/VCR approves or rejects teacher request |

## 9. Database Structure

### 9.1 Database Tooling

Database files:

```text
backend/internal/db/migrations/
backend/internal/db/query/
backend/internal/db/sqlc/
backend/sqlc.yaml
```

The project uses:

- PostgreSQL migrations for schema changes.
- SQL files for queries.
- sqlc to generate type-safe Go code.
- pgx/v5 as the database driver.
- A custom store wrapper for transactions.

The sqlc config uses:

- Engine: PostgreSQL
- Schema path: `internal/db/migrations`
- Query path: `internal/db/query`
- Generated Go package: `sqlc`
- Output path: `internal/db/sqlc`
- JSON tags
- Prepared queries disabled
- pgx/v5
- Empty slices emitted instead of nil slices

### 9.2 Main Tables

| Table | Purpose |
| --- | --- |
| `users` | Login identity, role, email verification, profile completion |
| `sessions` | Refresh token sessions |
| `email_verifications` | OTP records for email verification |
| `departments` | Academic or administrative departments |
| `programs` | Programs under departments, such as BCE/BCT/BEI |
| `semesters` | Program semester records by semester number and academic year |
| `student_profiles` | Student personal and academic profile, RFID and fingerprint data |
| `teacher_profiles` | Teacher personal, department, designation, specialization data |
| `subjects` | Subjects for program and semester |
| `teacher_subjects` | Many-to-many assignment between teachers and subjects |
| `class_schedules` | Class schedule records used by attendance sessions |
| `attendance_sessions` | One attendance session for a class schedule on a date |
| `attendance_records` | Student attendance result for a session |
| `attendance_overrides` | Tracks manual changes to attendance |
| `activity_logs` | Activity logging table |
| `login_logs` | Login event logging table |
| `classrooms` | Classroom/block/floor/device information |
| `routines` | Timetable container for semester and shift |
| `routine_slots` | Individual timetable slots |

### 9.3 Role Enum

The database role enum starts with:

- `admin`
- `hod`
- `teacher`
- `student`

Later migrations add:

- `cr`
- `vcr`
- `dhod`

### 9.4 Attendance Status Enum

Attendance status values include:

- `present`
- `absent`
- `excused`
- `late`

The `late` status is added in a later migration.

### 9.5 Marker Enum

Attendance marker values:

- `device`
- `teacher`

This tells whether attendance was created by hardware or manually by a teacher.

### 9.6 Seed Data

Seed migration:

```text
backend/internal/db/migrations/000017_seed_data.up.sql
```

Seeded departments include:

- Administrator
- Applied Sciences
- Civil
- Electrical
- Electronics and Computer
- Mechanical and Automobile
- Geomatics

Seeded programs include:

- BCE
- BEL
- BEI
- BCT
- BME
- BAME
- BGE

Seeded semesters are generated for:

- 7 programs
- 8 semester numbers
- Academic years/batches 2078 to 2082
- Total seed rows: 280 semester records

### 9.7 Important Relationships

Important relationships:

- One `user` can have one `student_profile`.
- One `user` can have one `teacher_profile`.
- A `student_profile` belongs to a `program` and `semester`.
- A `teacher_profile` belongs to a `department`.
- A `program` belongs to a `department`.
- A `semester` belongs to a `program`.
- A `subject` belongs to a `program` and `semester`.
- `teacher_subjects` assigns many teachers to many subjects.
- A `routine` belongs to a `semester` and a shift.
- A `routine_slot` belongs to a routine, subject, teacher, and classroom.
- A `class_schedule` represents a class occurrence pattern.
- An `attendance_session` belongs to a class schedule and date.
- An `attendance_record` belongs to a student and an attendance session.

## 10. Core Data Flows

### 10.1 Student Signup And Profile Completion

Flow:

1. Student signs up from frontend.
2. Backend creates user with role `student`.
3. Student logs in.
4. If email is not verified, backend sends OTP.
5. Student verifies OTP.
6. Student completes profile with name, roll number, program, batch, and semester.
7. Backend creates `student_profiles`.
8. Backend marks `users.is_profile_completed = true`.
9. Student is redirected to student dashboard.

Student profile data is stored in:

```text
student_profiles
```

Student academic links:

- `program_id`
- `semester_id`
- `admission_year`

Hardware links:

- `rfid_uid`
- `fingerprint_id`

### 10.2 Teacher Signup And Profile Completion

Flow:

1. Teacher signs up from frontend.
2. Backend creates user with role `teacher`.
3. Teacher logs in and verifies email if required.
4. Teacher completes profile with employee ID, department, designation, and specialization.
5. Backend creates `teacher_profiles`.
6. Backend marks profile as completed.
7. Teacher is redirected to teacher dashboard.

Teacher profile data is stored in:

```text
teacher_profiles
```

Teacher subject assignments are stored in:

```text
teacher_subjects
```

### 10.3 Device Attendance Flow

Device attendance endpoint:

```text
POST /api/attendance
```

ESP32 sends:

```json
{
  "uid": "RFID_OR_FINGERPRINT_ID",
  "method": "RFID",
  "device_id": "ESP32_01"
}
```

or:

```json
{
  "uid": "FINGERPRINT_ID",
  "method": "FINGER",
  "device_id": "ESP32_01"
}
```

Backend flow:

1. Backend optionally validates `X-Device-API-Key`.
2. Backend validates the request JSON.
3. Backend checks whether `method` is `RFID`, `FINGERPRINT`, or `FINGER`.
4. Backend looks up the student by RFID UID or fingerprint ID.
5. If no student exists, backend returns `status: "new"`.
6. If the method is RFID, backend also checks whether the student has fingerprint enrolled.
7. Backend calculates the current date and time.
8. Backend searches for an active routine slot for the student's program and semester.
9. The active slot must be approved and must match the current time window.
10. The time window starts 15 minutes before class start and ends at class end.
11. If no active class is found, backend returns `status: "rejected"`.
12. If class is found, backend calculates attendance status.
13. If scan time is more than 45 minutes after class start, status becomes `late`.
14. Otherwise status becomes `present`.
15. Backend creates or finds a `class_schedules` row for the routine slot.
16. Backend creates or finds an `attendance_sessions` row for today.
17. Backend upserts an `attendance_records` row for the student and session.
18. Backend returns success to the ESP32.

Backend response for known accepted student includes:

- `status`
- student name
- RFID/fingerprint enrollment status
- attendance message

### 10.4 RFID First, Fingerprint Later Flow

The firmware supports a two-step hardware enrollment process:

1. Student scans RFID card.
2. Backend identifies student by RFID.
3. If the student does not have fingerprint enrolled, backend says fingerprint is not enrolled.
4. ESP32 starts fingerprint enrollment.
5. Student scans finger twice.
6. ESP32 stores the fingerprint model in the sensor.
7. ESP32 sends RFID UID and fingerprint ID to backend.
8. Backend saves the fingerprint ID for that student.

Device enrollment endpoint:

```text
POST /api/device/fingerprint-enroll
```

### 10.5 Web-Based Fingerprint Enrollment Flow

The frontend also supports a web-side fingerprint enrollment status and update flow:

1. Student opens dashboard.
2. `HardwareEnrollmentCard` calls `/hardware/enrollment-status`.
3. Frontend shows whether RFID and fingerprint are assigned.
4. Student opens the fingerprint enrollment modal.
5. Student enters the fingerprint ID obtained from the device.
6. Frontend sends it to `/hardware/fingerprint/enroll`.
7. Backend stores the fingerprint ID against the logged-in student's profile.

### 10.6 Manual Teacher Attendance Flow

Manual attendance endpoint:

```text
POST /v1/api/teacher/dashboard/subjects/:subject_id/attendance/mark
```

Flow:

1. Teacher opens subject attendance sheet.
2. Frontend fetches students, dates, and previous records.
3. Teacher edits attendance for a selected date.
4. Frontend sends attendance records to backend.
5. Backend verifies that the teacher is assigned to the subject.
6. Backend gets or creates class schedule/session for the date.
7. Backend creates or updates attendance records.
8. If an existing status changes, backend stores an attendance override.
9. Frontend reloads the sheet.

Manual marking stores `marker = teacher`.

Device marking stores `marker = device`.

### 10.7 Student Dashboard Flow

Student dashboard endpoint:

```text
GET /v1/api/student/dashboard
```

Flow:

1. Frontend checks access token.
2. Frontend calls student dashboard endpoint.
3. Backend loads student profile.
4. Backend loads subjects for the student's semester.
5. Backend calculates attendance statistics for each subject.
6. Backend returns profile and subject-wise attendance summary.
7. Frontend displays subject cards, charts, attendance percentages, and hardware enrollment status.

Attendance percentage calculation uses weighted logic:

- `present` counts as 1.0
- `late` counts as 0.7
- other statuses count lower or zero depending on the query result

Frontend labels:

- Good: 80 percent and above
- Warning: 70 to 79 percent
- Critical: below 70 percent

### 10.8 Teacher Dashboard Flow

Teacher dashboard endpoint:

```text
GET /v1/api/teacher/dashboard
```

Flow:

1. Teacher logs in.
2. Frontend calls teacher dashboard endpoint.
3. Backend loads teacher profile.
4. Backend loads teacher-subject assignments.
5. Backend calculates class and attendance metrics.
6. Frontend shows assigned subjects, charts, and quick access to attendance sheets.

### 10.9 Admin Overview Flow

Admin overview endpoint:

```text
GET /v1/api/admin/overview
```

Flow:

1. Admin dashboard loads.
2. Frontend may ping `/health` to wake backend/database.
3. Frontend calls admin overview endpoint.
4. Backend loads departments, programs, semesters, subjects, and statistics.
5. Several database reads are run concurrently.
6. Frontend presents global statistics, department statistics, program/semester/subject data, and management entry points.

### 10.10 Routine Flow

Routine data is central to attendance validation.

Routine creation flow:

1. Admin or HOD selects department, program, batch, semester, shift, block, and classroom.
2. Frontend calls routine endpoints.
3. Backend creates a `routines` row or returns an existing routine.
4. Admin/HOD adds routine slots.
5. Each approved slot contains subject, teacher, classroom, day, start time, end time, and status.
6. Backend checks teacher and classroom conflicts.
7. Approved routine slots can create or sync `class_schedules`.

When a student scans attendance, the backend does not blindly accept it. It checks routine slots to find whether the student has a valid class at that time.

### 10.11 Role Assignment Flow

Role assignment endpoint:

```text
POST /v1/api/users/assign-role
```

Flow:

1. Admin/HOD/DHOD opens role management.
2. Frontend sends target user and desired role.
3. Backend checks the acting user's permission.
4. Admin can assign all supported roles.
5. HOD/DHOD can assign limited academic roles such as CR/VCR/student/teacher.
6. HOD/DHOD/admin role targets must have teacher profiles.
7. Backend prevents duplicate HOD/DHOD in the same department.
8. Backend prevents duplicate CR/VCR in the same semester and batch.

## 11. Frontend Structure

### 11.1 Frontend Stack

Frontend package:

```text
frontend/package.json
```

Main technologies:

| Area | Technology |
| --- | --- |
| Framework | Next.js |
| UI library | React |
| Styling | Tailwind CSS |
| Icons | lucide-react |
| Forms | react-hook-form |
| Validation | zod |
| UI primitives | Radix UI |
| Toasts | sonner |
| Charts | recharts |
| Cookies | js-cookie |
| Excel export | xlsx |

### 11.2 Frontend App Routes

Important app routes:

```text
frontend/app/page.tsx
frontend/app/login/page.tsx
frontend/app/signup/page.tsx
frontend/app/email-verify/page.tsx
frontend/app/complete-profile/page.tsx
frontend/app/dashboard/page.tsx
frontend/app/dashboard/layout.tsx
```

Dashboard routes:

```text
frontend/app/dashboard/student/page.tsx
frontend/app/dashboard/student/routines/page.tsx
frontend/app/dashboard/student/cr-requests/page.tsx

frontend/app/dashboard/teacher/page.tsx
frontend/app/dashboard/teacher/routines/page.tsx
frontend/app/dashboard/teacher/subject/[id]/page.tsx

frontend/app/dashboard/admin/page.tsx
frontend/app/dashboard/admin/students/page.tsx
frontend/app/dashboard/admin/teachers/page.tsx
frontend/app/dashboard/admin/classrooms/page.tsx
frontend/app/dashboard/admin/subjects/page.tsx
frontend/app/dashboard/admin/assign-subjects/page.tsx
frontend/app/dashboard/admin/batches/page.tsx
frontend/app/dashboard/admin/routines/page.tsx
frontend/app/dashboard/admin/manage-routines/page.tsx
frontend/app/dashboard/admin/manage-roles/page.tsx
frontend/app/dashboard/admin/subjects/[subjectId]/attendance/page.tsx

frontend/app/dashboard/hod/page.tsx
frontend/app/dashboard/hod/students/page.tsx
frontend/app/dashboard/hod/teachers/page.tsx
frontend/app/dashboard/hod/classrooms/page.tsx
frontend/app/dashboard/hod/subjects/page.tsx
frontend/app/dashboard/hod/assign-subjects/page.tsx
frontend/app/dashboard/hod/batches/page.tsx
frontend/app/dashboard/hod/routines/page.tsx
frontend/app/dashboard/hod/subjects/[subjectId]/attendance/page.tsx
```

### 11.3 Frontend Auth Storage

Auth helper:

```text
frontend/lib/auth.ts
```

The frontend stores:

- Access token in a browser cookie named `access_token`.
- Refresh token if provided.
- Some cached user data in `sessionStorage`.

Authenticated requests use:

```text
Authorization: Bearer <access_token>
```

The frontend also caches `/v1/api/me` for a short time to reduce repeated requests.

### 11.4 Frontend API Client

API client:

```text
frontend/lib/api.ts
```

Responsibilities:

- Builds backend API URLs.
- Adds authentication headers.
- Handles JSON requests.
- Handles file upload requests.
- Throws structured API errors.
- Redirects to login on unauthorized responses.

### 11.5 Route Protection

Protected route component:

```text
frontend/components/auth/ProtectedRoute.tsx
```

Responsibilities:

- Reads current user.
- Redirects unauthenticated users to `/login`.
- Blocks users from dashboard sections they are not allowed to access.
- Applies special HOD/DHOD behavior for switching between HOD view and teacher view.

### 11.6 Global Header

Global header wrapper:

```text
frontend/components/layout/GlobalHeaderWrapper.tsx
```

Responsibilities:

- Displays current user identity.
- Loads student or teacher dashboard data for name/avatar display.
- Shows navigation actions depending on role.
- Supports HOD/DHOD toggle between administrative HOD view and teacher view.
- Shows student actions such as routine view, profile update, and CR/VCR request approval.
- Shows admin/HOD actions such as managing students, teachers, classrooms, routines, subjects, batches, roles, and RFID.

### 11.7 Student UI

Main component:

```text
frontend/components/dashboard/StudentDashboard.tsx
```

Student dashboard features:

- Shows student profile.
- Shows subject-wise attendance.
- Shows attendance percentage and status.
- Shows charts through attendance cards.
- Opens detailed attendance records modal.
- Shows hardware enrollment status.
- Links to routine view.
- Supports semester update.

Important supporting components:

```text
frontend/components/dashboard/AttendanceCard.tsx
frontend/components/dashboard/HardwareEnrollmentCard.tsx
frontend/components/dashboard/FingerprintEnrollmentModal.tsx
frontend/components/routine/StudentRoutineViewer.tsx
frontend/components/routine/CRApprovalDashboard.tsx
```

### 11.8 Teacher UI

Main component:

```text
frontend/components/dashboard/TeacherDashboard.tsx
```

Teacher dashboard features:

- Shows teacher profile.
- Shows assigned subjects.
- Shows attendance charts.
- Opens attendance sheet per subject.
- Supports teacher routine view.
- Supports routine change requests.

Important supporting components:

```text
frontend/components/dashboard/SubjectAttendanceView.tsx
frontend/components/routine/TeacherRoutineViewer.tsx
```

`SubjectAttendanceView` behaves like an attendance spreadsheet:

- Shows students as rows.
- Shows class dates as columns.
- Shows attendance statuses in cells.
- Supports manual editing for a selected date.
- Supports Excel export.
- Supports print view.

### 11.9 Admin UI

Main admin component:

```text
frontend/components/dashboard/AdminDashboard.tsx
```

Admin dashboard features:

- Shows total departments, programs, semesters, subjects, students, and teachers.
- Shows department-wise summaries.
- Shows program and semester breakdowns.
- Allows navigation to management screens.
- Can open RFID assignment modal.

Important admin management components:

```text
frontend/components/admin/ManageStudents.tsx
frontend/components/admin/ManageTeachers.tsx
frontend/components/admin/ManageClassroom.tsx
frontend/components/admin/SubjectManager.tsx
frontend/components/admin/AssignSubject.tsx
frontend/components/admin/ManageBatch.tsx
frontend/components/admin/ManageRoles.tsx
frontend/components/admin/RFIDAssignmentModal.tsx
frontend/components/admin/EditRFIDModal.tsx
```

### 11.10 HOD UI

Main component:

```text
frontend/components/dashboard/HODDashboard.tsx
```

HOD dashboard features:

- Shows department-specific statistics.
- Shows programs and subjects under the HOD's department.
- Shows teachers and students under the department.
- Allows teacher-mode view because HOD/DHOD are also teacher-level users.
- Uses local storage key `hod_view_mode` to switch view mode.

### 11.11 Routine UI

Important components:

```text
frontend/components/routine/RoutineDashboard.tsx
frontend/components/routine/RoutineSelector.tsx
frontend/components/routine/TimetableGrid.tsx
frontend/components/routine/AddClassModal.tsx
frontend/components/routine/StudentRoutineViewer.tsx
frontend/components/routine/TeacherRoutineViewer.tsx
frontend/components/routine/CRApprovalDashboard.tsx
```

Routine UI features:

- Select department, program, batch, semester, shift, block, and classroom.
- Create or load a routine.
- Display timetable grid.
- Add, edit, delete routine slots.
- Validate teacher and classroom conflicts through backend.
- Show student routine.
- Show teacher routine.
- Allow teacher cancel/reschedule requests.
- Allow CR/VCR approval workflow.

Timetable periods:

- Morning shift: roughly 06:05 to 11:35, with break 07:35 to 07:50.
- Day shift: roughly 10:05 to 17:35, with break 13:05 to 13:50.

The timetable UI normalizes PostgreSQL time values and merges adjacent matching slots for display.

## 12. ESP32 Firmware Structure

### 12.1 Hardware Used

The firmware is written for an ESP32 attendance device using:

- MFRC522 RFID reader
- Adafruit fingerprint sensor
- I2C LCD
- WiFi connection

### 12.2 Pin Configuration

Important pins:

| Device | Pin/Setting |
| --- | --- |
| RFID SS | GPIO 5 |
| RFID RST | GPIO 4 |
| LCD I2C SDA | GPIO 21 |
| LCD I2C SCL | GPIO 22 |
| Fingerprint RX | GPIO 16 |
| Fingerprint TX | GPIO 17 |
| Fingerprint baud | 57600 |
| Serial baud | 115200 |
| LCD address | `0x27` |

### 12.3 Firmware Libraries

The firmware imports:

- `SPI`
- `MFRC522`
- `Wire`
- `LiquidCrystal_I2C`
- `WiFi`
- `WiFiManager`
- `HTTPClient`
- `HardwareSerial`
- `Adafruit_Fingerprint`

### 12.4 Firmware Main Loop

The ESP32 loop does three main things:

1. Checks WiFi connection every 30 seconds and reconnects if needed.
2. Watches for RFID cards.
3. Watches for fingerprint scans.

RFID behavior:

1. Detect card.
2. Read UID bytes.
3. Convert UID to uppercase hexadecimal text.
4. Apply a 3000 ms cooldown to prevent repeated scans.
5. Send attendance request with method `RFID`.

Fingerprint behavior:

1. Wait for finger image.
2. Convert image to template.
3. Search stored fingerprint models.
4. If a match is found, use fingerprint ID as UID.
5. Send attendance request with method `FINGER`.

### 12.5 Firmware HTTP Request

The firmware sends JSON to the backend:

```json
{
  "uid": "VALUE_FROM_RFID_OR_FINGERPRINT",
  "method": "RFID_OR_FINGER",
  "device_id": "ESP32_01"
}
```

It also sends:

```text
Content-Type: application/json
X-Device-API-Key: <device api key>
```

The firmware parses these backend fields:

- `status`
- `message`
- `student_name`
- `fingerprint_enrolled`

Firmware LCD behavior:

- `status = new`: shows not registered and asks admin.
- `status = known`: shows greeting and attendance success.
- `status = rejected`: shows rejected message.
- RFID known but fingerprint missing: starts fingerprint enrollment.

### 12.6 Firmware Fingerprint Enrollment

Enrollment behavior:

1. ESP32 finds the first empty fingerprint slot from 1 to 127.
2. Student scans finger once.
3. ESP32 stores first scan in buffer 1.
4. Student removes finger.
5. Student scans same finger again.
6. ESP32 stores second scan in buffer 2.
7. ESP32 creates fingerprint model.
8. ESP32 stores model under the free fingerprint ID.
9. ESP32 sends RFID UID and fingerprint ID to backend.

Backend endpoint:

```text
POST /api/device/fingerprint-enroll
```

## 13. Deployment Structure

### 13.1 Backend Docker Deployment

Backend Dockerfile:

```text
backend/Dockerfile
```

Deployment behavior:

1. Multi-stage Docker build compiles the Go server.
2. Final image is Alpine-based.
3. It installs CA certificates and timezone data.
4. It exposes port 8080.
5. It runs the compiled server binary.

### 13.2 Railway Configuration

Railway file:

```text
backend/railway.json
```

Railway uses:

- Dockerfile builder
- Restart on failure
- Max retries configured

### 13.3 Render Configuration

Render file:

```text
render.yaml
```

Render configuration defines a backend web service with:

- Root directory: `backend`
- Runtime: Docker
- Environment variables for database, token key, email, Cloudinary, and device API key

### 13.4 Frontend Deployment

The frontend is a Next.js application and is suitable for platforms such as Vercel.

Production backend URL is configured in:

```text
frontend/.env.production
```

The production value points to a Railway backend URL.

### 13.5 Database Migration Deployment

Migration helper:

```text
scripts/migrate.ps1
```

This script applies all `*.up.sql` migration files to a provided PostgreSQL database URL using `psql`.

Backend Makefile also includes migration-related commands for the Go migration tool.

### 13.6 Database Export

Export helper:

```text
export_db.sh
```

It exports a local PostgreSQL database named `attendance` into:

```text
db_seed/init.sql
```

## 14. External Services

| Service | Used For | Code Area |
| --- | --- | --- |
| PostgreSQL | Main database | Backend sqlc/pgx |
| Cloudinary | Profile image upload | `backend/internal/cloudinary` |
| Brevo | OTP email delivery when API key exists | `backend/internal/email` |
| Gmail SMTP or other SMTP | OTP fallback delivery | `backend/internal/email` |
| Railway | Backend hosting based on env file and railway config | `backend/railway.json` |
| Render | Backend deployment alternative and database hosting config | `render.yaml` |
| Vercel-style domains | Frontend hosting/CORS support | CORS middleware |

## 15. How Data Is Presented To Users

### 15.1 Student Presentation

Students see:

- Profile summary
- Current semester/program information
- Subject-wise attendance percentage
- Attendance status categories
- Visual charts
- Detailed attendance records by subject
- RFID/fingerprint enrollment status
- Class routine
- CR/VCR approval screen if their role is CR or VCR

### 15.2 Teacher Presentation

Teachers see:

- Teacher profile
- Assigned subjects
- Attendance summary per subject
- Subject attendance spreadsheet
- Manual attendance editing controls
- Print/export attendance options
- Own routine
- Routine change request options

### 15.3 Admin Presentation

Admins see:

- Whole-system overview
- Department/program/semester/subject statistics
- Student management
- Teacher management
- Subject management
- Teacher-subject assignment
- Classroom management
- Batch/semester management
- Routine management
- Role management
- RFID assignment

### 15.4 HOD/DHOD Presentation

HODs and DHODs see:

- Department-specific dashboard
- Department teachers and students
- Department subjects and programs
- Department routine management
- Teacher-like dashboard mode
- Role management for limited roles
- Attendance views for department subjects

### 15.5 ESP32 LCD Presentation

The device LCD shows:

- WiFi connection state
- Ready state
- RFID/fingerprint scan progress
- Student known/unknown status
- Attendance success
- Rejection messages
- Fingerprint enrollment instructions

## 16. Important Business Rules

### 16.1 Attendance Rules

- Student must exist in `student_profiles`.
- RFID or fingerprint must match a known student.
- Student must belong to the semester and program of an active routine slot.
- Routine slot must be approved.
- Current time must be inside the class attendance window.
- Attendance can start 15 minutes before class start.
- Attendance is accepted until class end.
- If scan is more than 45 minutes after class start, status becomes `late`.
- Otherwise, status becomes `present`.
- A student has one attendance record per attendance session.
- Upsert logic prevents duplicate records for the same student/session.

### 16.2 Role Rules

- Student/teacher can self-signup.
- Higher roles are assigned by admins/HOD/DHOD users.
- HOD and DHOD are department-level roles.
- CR and VCR are semester/batch-level roles.
- One HOD/DHOD is allowed per department.
- One CR/VCR is allowed per semester/batch.
- Teacher-only routes can also be used by higher hierarchy roles.

### 16.3 Routine Rules

- Routine belongs to semester and shift.
- Routine slot belongs to subject, teacher, classroom, day, and time.
- Backend checks for teacher time conflicts.
- Backend checks for classroom time conflicts.
- Approved slots are used for actual attendance validation.
- Proposed/requested routine changes require approval workflows.

### 16.4 Profile Rules

- Users need completed profiles before dashboards make full sense.
- Student profiles connect users to academic structure.
- Teacher profiles connect users to departments.
- Image uploads go through Cloudinary.

## 17. Important Implementation Notes And Gaps

These are not necessarily failures, but they are important to know for documentation, defense, and future improvement.

### 17.1 Device API Key Behavior

The backend validates `X-Device-API-Key` only if `DEVICE_API_KEY` is configured. If the environment variable is empty, device attendance requests are accepted without device-key validation.

Recommendation for production: always set `DEVICE_API_KEY`.

### 17.2 Firmware Secrets Are Hardcoded

The ESP32 firmware contains hardcoded WiFi/server/device credential values. For security, final reports should mention that these should be replaced with safer provisioning or environment-specific configuration.

Do not print real secrets in reports.

### 17.3 Frontend Token Storage

The frontend stores tokens in JavaScript-accessible cookies through `js-cookie`. This is simple and convenient, but less secure than HttpOnly server-set cookies.

Future improvement: use HttpOnly secure cookies for access/refresh tokens.

### 17.4 Dashboard Redirect Field Mismatch

The frontend dashboard router expects a field named `user_role` in one place, while the backend `/me` response returns `role`. This may affect the generic `/dashboard` redirect route, although direct role dashboard pages still exist.

Relevant frontend file:

```text
frontend/app/dashboard/page.tsx
```

### 17.5 CR Pending Routine Request Role Check

The CR pending routine request handler checks `ctx.Get("user_role")`, but the auth middleware stores the token payload as `authorization_payload`. Because of that, this specific handler may reject valid users even though route middleware already checked role.

Relevant backend area:

```text
backend/internal/api/routine_handler.go
```

### 17.6 Student Semester Lookup During Registration

Student registration accepts batch/admission year, but the profile creation logic selects active semester mainly by program and semester number. This can matter if multiple batches have the same semester number.

Relevant backend area:

```text
backend/internal/api/user_handler.go
```

### 17.7 Batch Creation UI And Backend Payload May Differ

The frontend batch management screen appears to send batch creation data in a shape that may not fully match the backend public `/api/semesters` creation handler.

Relevant frontend component:

```text
frontend/components/admin/ManageBatch.tsx
```

### 17.8 Classroom Department Field

The frontend classroom form includes department-related selection, but the backend classroom creation currently behaves like classroom creation is mostly global rather than strongly department-scoped.

Relevant areas:

```text
frontend/components/admin/ManageClassroom.tsx
backend/internal/api/classroom_handler.go
```

### 17.9 Timezone Sensitivity

Attendance uses the backend server's current time through `time.Now()`. In deployment, the server timezone must match the institution's expected local time or the routine matching may be wrong.

Recommendation: explicitly set server timezone or use a configured campus timezone.

### 17.10 In-Memory Rate Limiting

Rate limiting is stored in backend memory. This is fine for a single server instance, but if the backend runs multiple replicas, each replica will have its own independent rate limiter.

### 17.11 Test Coverage

No dedicated automated test suite was identified during this structural analysis. For a final-year project, this can be mentioned as a future improvement: add backend unit/integration tests and frontend component tests for critical flows.

## 18. Report-Friendly System Description

TapTrack is a smart tracking system that combines a web-based academic management platform with an ESP32-based RFID and fingerprint attendance device. The backend is built in Go using Gin and PostgreSQL, while the frontend is built in Next.js. Students and teachers register, verify email, complete profiles, and use role-specific dashboards. Admins and HODs manage departments, programs, semesters, subjects, teachers, classrooms, roles, and class routines. Attendance is captured through RFID or fingerprint scans, validated against the approved class routine and current time, then stored in the database as present or late. Teachers can also manually manage attendance sheets, export records, and view subject-wise statistics. The system uses Cloudinary for image uploads and Brevo or SMTP for OTP email verification.

## 19. End-To-End Example

Example: a student marks attendance using RFID.

1. Admin/HOD creates departments, programs, semesters, subjects, teachers, classrooms, and routine slots.
2. Admin/HOD assigns a subject to a teacher.
3. Student signs up, verifies email, and completes academic profile.
4. Admin/HOD assigns RFID to the student.
5. Student scans RFID on the ESP32 device.
6. ESP32 sends UID, method, and device ID to backend.
7. Backend finds the student by RFID.
8. Backend checks if a class is active for the student's program and semester.
9. Backend checks whether the scan time is inside the allowed attendance window.
10. Backend creates/fetches class schedule and attendance session.
11. Backend writes attendance record.
12. ESP32 displays success or rejection.
13. Student dashboard shows updated attendance.
14. Teacher dashboard and subject sheet also show the updated record.

## 20. File Map By Responsibility

### Backend

| Responsibility | Main Files/Folders |
| --- | --- |
| Server startup | `backend/cmd/server/main.go` |
| Config | `backend/internal/config/config.go` |
| Router and server object | `backend/internal/api/server.go` |
| Auth middleware | `backend/internal/api/middleware.go` |
| Error handling | `backend/internal/api/errors.go` |
| User/auth handlers | `backend/internal/api/user_handler.go` |
| Student/teacher dashboards | `backend/internal/api/dashboard_handler.go` |
| Attendance | `backend/internal/api/attendance_handler.go` |
| Routines | `backend/internal/api/routine_handler.go` |
| Hardware | `backend/internal/api/hardware_handler.go` |
| Admin/HOD | `backend/internal/api/admin_handler.go`, `backend/internal/api/hod_handler.go` |
| Classroom | `backend/internal/api/classroom_handler.go` |
| Image upload | `backend/internal/api/upload_handler.go`, `backend/internal/cloudinary/` |
| Email | `backend/internal/email/` |
| Tokens | `backend/internal/token/` |
| Utilities | `backend/internal/util/` |
| Migrations | `backend/internal/db/migrations/` |
| Queries | `backend/internal/db/query/` |
| Generated DB code | `backend/internal/db/sqlc/` |

### Frontend

| Responsibility | Main Files/Folders |
| --- | --- |
| App root/layout | `frontend/app/layout.tsx`, `frontend/app/page.tsx` |
| Auth pages | `frontend/app/login/`, `frontend/app/signup/`, `frontend/app/email-verify/` |
| Profile completion | `frontend/app/complete-profile/page.tsx` |
| Dashboard routing | `frontend/app/dashboard/` |
| API helpers | `frontend/lib/api.ts`, `frontend/lib/auth.ts` |
| Role constants | `frontend/lib/roles.ts` |
| Protected routing | `frontend/components/auth/ProtectedRoute.tsx` |
| Header/navigation | `frontend/components/layout/GlobalHeaderWrapper.tsx` |
| Student dashboard | `frontend/components/dashboard/StudentDashboard.tsx` |
| Teacher dashboard | `frontend/components/dashboard/TeacherDashboard.tsx` |
| Admin dashboard | `frontend/components/dashboard/AdminDashboard.tsx` |
| HOD dashboard | `frontend/components/dashboard/HODDashboard.tsx` |
| Attendance sheet | `frontend/components/dashboard/SubjectAttendanceView.tsx` |
| Admin management | `frontend/components/admin/` |
| Routine UI | `frontend/components/routine/` |
| Shared UI | `frontend/components/ui/` |

### Firmware

| Responsibility | File |
| --- | --- |
| ESP32 attendance firmware | `codeforesp32/codeforesp32.ino` |
| Duplicate firmware copy | `firmware/codeforesp32.ino` |

## 21. Short Defense Explanation

If asked in a project defense, the system can be explained like this:

The system has three main layers. The first layer is the ESP32 attendance device, which captures RFID and fingerprint input and sends scan events to the backend. The second layer is the Go backend, which authenticates users, manages academic data, validates attendance against approved routines, and stores all records in PostgreSQL. The third layer is the Next.js frontend, which presents dashboards and management tools according to user roles. This separation keeps hardware, business logic, and user interface independent while still connected through secure API communication.
