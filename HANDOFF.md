# WRC Attendance System — Full Handoff Document

**Last updated:** 2026-05-13  
**Author:** thaakur-u  
**Repo branch:** `main`

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Architecture](#2-architecture)
3. [Deployment & Infrastructure](#3-deployment--infrastructure)
4. [Backend (Go)](#4-backend-go)
5. [Frontend (Next.js)](#5-frontend-nextjs)
6. [Hardware (ESP32)](#6-hardware-esp32)
7. [Database Schema (Key Tables)](#7-database-schema-key-tables)
8. [User Roles & Permissions](#8-user-roles--permissions)
9. [Authentication Flow](#9-authentication-flow)
10. [Attendance Flow (End to End)](#10-attendance-flow-end-to-end)
11. [Environment Variables](#11-environment-variables)
12. [API Reference](#12-api-reference)
13. [Known Issues & Gotchas](#13-known-issues--gotchas)
14. [How to Run Locally](#14-how-to-run-locally)
15. [Deployment Steps](#15-deployment-steps)

---

## 1. System Overview

A campus attendance management system for WRC (Westpoint Research College). Students scan RFID cards or their fingerprint on an ESP32 device placed outside classrooms. The device sends the scan to the Go backend which looks up the student's active class slot, marks attendance, and responds to the device with a confirmation message displayed on the LCD.

**Core capabilities:**
- RFID + fingerprint dual-factor attendance marking via hardware
- Manual attendance marking by teachers via web dashboard
- Per-subject attendance statistics for students, teachers, HODs, and admins
- Class routine (timetable) management with role-based proposal/approval workflow
- PWA-installable web app (works as a home screen icon on Android & iOS)

---

## 2. Architecture

```
[ESP32 Device]
  RFID + Fingerprint sensor
  16x2 LCD display
  WiFi (hardcoded SSID: thaakur / 23456789)
        │
        │ POST /api/attendance
        │ Header: X-Device-API-Key
        ▼
[Railway — Go Backend]
  Gin HTTP server
  PASETO token auth
  Brevo email (OTP)
  Cloudinary (profile images)
        │
        │ pgx/v5 connection pool
        ▼
[Render — PostgreSQL Database]
        ▲
        │ REST API (JWT in Authorization header)
[Vercel — Next.js Frontend]
  React 19, Tailwind CSS v4
  PWA (installable)
```

---

## 3. Deployment & Infrastructure

| Service | Platform | URL / Notes |
|---|---|---|
| Frontend | Vercel | Auto-deploys on `git push` to `main` |
| Backend | Railway | Auto-deploys on `git push` to `main` |
| Database | Render (PostgreSQL) | Free tier — may have cold start ~30s if idle |
| Image storage | Cloudinary | Free tier |
| Email (OTP) | Brevo | Free tier, works for any recipient email |

**Critical Railway env var:** `TZ=Asia/Kathmandu` must be set. Railway runs UTC by default. Without this env var, the active-class lookup fails for Nepal time (UTC+5:45), so students get "No active class" when scanning.

---

## 4. Backend (Go)

### Stack
- **Language:** Go 1.24
- **HTTP framework:** Gin v1.11
- **Database driver:** pgx/v5 with pgxpool (connection pooling)
- **Auth:** PASETO tokens (`aidanwoods.dev/go-paseto`)
- **SQL codegen:** sqlc (queries in `backend/internal/db/query/`, generated code in `backend/internal/db/sqlc/`)
- **Config:** Viper (reads from `app.env` locally, env vars on Railway)
- **Email:** Brevo HTTP API (fallback: SMTP via Gmail)
- **Images:** Cloudinary SDK

### Directory structure
```
backend/
├── cmd/
│   └── main.go                    # Entry point
├── internal/
│   ├── api/
│   │   ├── middleware/            # Auth, CORS, rate limit, role, timeout, security
│   │   └── routes/                # All HTTP handlers (one file per domain)
│   ├── auth/                      # PASETO token maker
│   ├── cloudinary/                # Image upload service
│   ├── config/                    # Viper config loader
│   ├── db/
│   │   ├── query/                 # Raw .sql files (sqlc source)
│   │   └── sqlc/                  # Auto-generated Go code + store interface
│   └── mail/                      # Brevo + SMTP email senders
└── go.mod
```

### Store interface
All database access goes through `sqlc.Store` (defined in `backend/internal/db/sqlc/dbStore.go`). It embeds the sqlc-generated `Querier` interface plus:
- `ExecTx(ctx, fn)` — runs a function inside a transaction
- `Ping(ctx)` — health check DB connectivity

Raw SQL queries (bypassing sqlc) use `store.(*sqlc.PostgreStore).GetPool()` to get the `*pgxpool.Pool` directly. This pattern is used in the admin overview and several HOD handlers.

### Rate limiting
| Middleware | Limit | Applied to |
|---|---|---|
| `StrictRateLimitMiddleware` | 5 req/min | Auth endpoints (login, signup, OTP) |
| `ModerateRateLimitMiddleware` | 100 req/min | All authenticated routes + device API |

### Role hierarchy (numeric levels)
```
admin   = 5
hod     = 4  (same as dhod)
dhod    = 4
teacher = 3
cr      = 2  (same as vcr)
vcr     = 2
student = 1
```
`HierarchicalRoleMiddleware("hod")` means level ≥ 4, so both HOD and admin can access.

---

## 5. Frontend (Next.js)

### Stack
- **Framework:** Next.js 16.1.1 (App Router)
- **React:** 19.2.3
- **Styling:** Tailwind CSS v4
- **Icons:** lucide-react
- **Forms:** react-hook-form + zod
- **Toasts:** sonner
- **Charts:** recharts
- **Auth storage:** `js-cookie` (token stored in cookies)
- **Image in code:** `next/og` ImageResponse (used for circular favicon)

### Directory structure
```
frontend/
├── app/
│   ├── icon.tsx                   # App favicon (circular WRC logo via ImageResponse)
│   ├── layout.tsx                 # Root layout — fonts, Toaster, PWA meta tags
│   ├── login/                     # Login page
│   ├── signup/                    # Signup + OTP verification
│   ├── profile-completion/        # After signup: fill in student/teacher profile
│   └── dashboard/
│       ├── layout.tsx             # Shared sidebar + header shell
│       ├── page.tsx               # Role-based redirect to correct dashboard
│       ├── admin/                 # Admin pages
│       ├── hod/                   # HOD pages
│       ├── teacher/               # Teacher pages
│       └── student/               # Student pages
├── components/
│   ├── dashboard/                 # Shared dashboard widgets (AttendanceCard, RFIDModal…)
│   ├── dashboard_view/            # Full dashboard pages (AdminDashboard, StudentDashboard…)
│   └── routine/                   # Timetable components (RoutineDashboard, TimetableGrid…)
├── lib/
│   ├── auth.ts                    # getAuthHeaders() helper
│   └── utils/
│       └── nameFormatter.ts       # getInitials() helper
└── public/
    ├── manifest.json              # PWA manifest
    └── wrc-logo.png               # App icon (512×512)
```

### Key patterns
- `getAuthHeaders()` — returns `{ Authorization: "Bearer <token>", "Content-Type": "application/json" }` from cookie
- All API calls use `${process.env.NEXT_PUBLIC_API_URL}/v1/api/...`
- Dashboard routing: `/dashboard/page.tsx` reads the role from the token and redirects to the right sub-dashboard

### PWA (installable as mobile app)
- `public/manifest.json` — `display: "standalone"` makes it open without browser chrome
- `app/icon.tsx` — generates the circular WRC logo as the app icon
- `app/layout.tsx` — `appleWebApp` metadata for iOS Safari "Add to Home Screen"
- **To install on Android:** Chrome → 3-dot menu → Add to Home screen
- **To install on iOS:** Safari → Share → Add to Home Screen

---

## 6. Hardware (ESP32)

### File location
`firmware/codeforesp32.ino` (Arduino sketch)

### Components wired up
| Component | Type | Pins |
|---|---|---|
| RFID reader | MFRC522 | SS=5, RST=4, SPI |
| LCD display | 16×2 I2C | SDA=21, SCL=22 (I2C addr 0x27) |
| Fingerprint sensor | Adafruit AS608 | RX=16, TX=17 (UART2, 57600 baud) |
| WiFi | ESP32 built-in | — |

### Key constants in firmware
```cpp
DEVICE_API_KEY  = "2da6e00c1202c0a2e6befc95d1c268020430dfa39b39fa745006eaa40273b04d"
serverURL       = "https://attendance-backend-production-cf00.up.railway.app/api/attendance"
WIFI_SSID       = "thaakur"
WIFI_PASSWORD   = "23456789"
deviceID        = "ESP32_01"
```

### How it works
1. On boot: connects to WiFi, initialises RFID + fingerprint sensor, shows "Ready" on LCD
2. **RFID scan:** reads card UID → `POST /api/attendance` with `{"uid": "AABBCCDD", "method": "RFID", "device_id": "ESP32_01"}`
3. **Fingerprint scan:** matches stored template → sends fingerprint slot ID as uid with `"method": "FINGER"`
4. Backend responds with `{"status": "known"|"new"|"rejected", "name": "...", "fingerprint_enrolled": true|false, ...}`
5. If `status=known` and `fingerprint_enrolled=false`, the device immediately starts the fingerprint enrollment flow (2-scan)
6. After enrollment, calls `POST /api/device/fingerprint-enroll` to save the fingerprint ID → RFID UID association on the server
7. WiFi is checked every 30 seconds; if disconnected, calls `WiFi.reconnect()`
8. Cooldown between scans: 3000ms (prevents double-marking)

### Device-agnostic design
The device does **not** need to know which room/class it's in. The backend receives the student's UID, looks up the student's semester and program, finds the currently active routine slot for that student at the current time, and marks attendance. One device works for all classes.

### Libraries required (Arduino IDE)
- MFRC522
- LiquidCrystal_I2C
- Adafruit Fingerprint Sensor Library
- WiFiManager (included but `WiFi.begin()` is used directly now)
- HTTPClient (built-in with ESP32 board package)

---

## 7. Database Schema (Key Tables)

```
departments          id, dept_name
programs             id, dept_id, program_name, program_code
semesters            id, program_id, semester_number, academic_year, is_active
subjects             id, program_id, semester_id, subject_name, subject_code, is_elective
users                id, email, hashed_password, role, is_verified
teacher_profiles     id, user_id, dept_id, first_name, middle_name, last_name,
                     designation, employee_id, image_url
student_profiles     id, user_id, program_id, semester_id, roll_no,
                     first_name, middle_name, last_name, admission_year,
                     rfid_uid, fingerprint_id, image_url
teacher_subjects     id, teacher_id, subject_id  (many-to-many)
classrooms           id, dept_id, room_number, block, device_id
routines             id, semester_id, shift (MORNING|DAY), status
routine_slots        id, routine_id, subject_id, teacher_subject_id, day_of_week (0=Sun),
                     start_time, end_time, status (APPROVED|PROPOSED)
attendance_sessions  id, class_schedule_id, session_date, teacher_id, shift
attendance_records   id, attendance_session_id, student_id, status (present|late|absent),
                     marked_at, rfid_timestamp, fingerprint_timestamp
```

**Shift values:** `MORNING` or `DAY`  
**Day of week:** 0 = Sunday … 6 = Saturday  

---

## 8. User Roles & Permissions

| Role | What they can do |
|---|---|
| `admin` | Everything — all departments, create subjects/programs/routines, assign RFID, manage roles |
| `hod` | Same as admin but scoped to their department |
| `dhod` | Same level as HOD |
| `teacher` | View/mark attendance for their assigned subjects, propose routine changes |
| `cr` | Approve/reject teacher-proposed slot changes for their class |
| `vcr` | Same as CR |
| `student` | View own attendance, view class routine (read-only, locked to their semester) |

---

## 9. Authentication Flow

1. **Signup:** `POST /api/signup` → creates user with `is_verified=false` → sends OTP email via Brevo
2. **Verify email:** `POST /api/verify-email` with OTP → sets `is_verified=true`
3. **Login:** `POST /api/login` → returns PASETO access token (stored in browser cookie)
4. **Profile completion:** After first login, user is redirected to `/profile-completion` to fill in student/teacher details
5. **Subsequent requests:** token sent as `Authorization: Bearer <token>` header
6. **Token payload contains:** user ID (`uid`), email, role
7. **OTP resend:** `POST /api/resend-otp`

---

## 10. Attendance Flow (End to End)

### Via hardware (ESP32)
```
Student taps RFID / places finger
    ↓
ESP32 sends POST /api/attendance
    { uid, method, device_id }
    Header: X-Device-API-Key
    ↓
Backend: GetStudentByRFID / GetStudentByFingerprintID
    ↓
Backend: GetActiveRoutineSlotForStudent
    — joins student_profiles → semesters → routine_slots
    — checks current Nepal time against slot start/end
    ↓
If no active slot → respond { status: "rejected", message: "No active class" }
    ↓
If slot found → check if attendance_session exists for today's date + slot
    — create session if not exists
    — insert attendance_record with status=present
    ↓
Respond { status: "known", name: "First", fingerprint_enrolled: true }
    ↓
LCD shows "Hi, FirstName / Attendance Done!"
```

### Via teacher web dashboard (manual)
```
Teacher opens subject attendance sheet
    ↓
POST /v1/api/teacher/dashboard/subjects/:id/attendance/mark
    { student_id, session_date, status }
    ↓
Backend upserts attendance_record
```

---

## 11. Environment Variables

### Backend (`backend/app.env` locally, Railway env vars in production)

| Variable | Description | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgres://user:pass@host/db?sslmode=require` |
| `HTTP_SERVER_ADDRESS` | Port to bind | `0.0.0.0:8080` |
| `TOKEN_SYMMETRIC_KEY` | 32-char PASETO key | `your32characterlongsecretkey123` |
| `ACCESS_TOKEN_DURATION` | Token lifetime | `24h` |
| `REFRESH_TOKEN_DURATION` | Refresh lifetime | `168h` |
| `BREVO_API_KEY` | Brevo email API key | `xkeysib-...` |
| `CLOUDINARY_URL` | Cloudinary connection URL | `cloudinary://api_key:secret@cloud_name` |
| `DEVICE_API_KEY` | Must match firmware constant | `2da6e00c...` |
| `TZ` | **Required on Railway** | `Asia/Kathmandu` |

### Frontend (Vercel environment variables)

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend base URL, e.g. `https://attendance-backend-production-cf00.up.railway.app` |

---

## 12. API Reference

### Public endpoints (no auth)
| Method | Path | Description |
|---|---|---|
| GET | `/health` | DB ping health check |
| POST | `/api/signup` | Create user account |
| POST | `/api/login` | Login, returns token |
| POST | `/api/verify-email` | Verify OTP |
| POST | `/api/resend-otp` | Resend OTP email |
| POST | `/api/attendance` | ESP32 attendance scan (device key required) |
| POST | `/api/device/fingerprint-enroll` | ESP32 fingerprint enrollment (device key required) |

### Authenticated endpoints (`v1/api/...`, Bearer token)
| Method | Path | Description |
|---|---|---|
| GET | `/me` | Current user info |
| GET | `/departments` | List all departments |
| GET | `/programs?dept_id=` | List programs |
| GET | `/semesters?program_id=` | List semesters |
| GET | `/subjects?program_id=` | List subjects |
| GET | `/student/dashboard` | Student dashboard data + attendance stats |
| GET | `/student/attendance/records?subject_id=` | Per-class attendance records with timestamps |
| GET | `/teacher/dashboard` | Teacher dashboard |
| GET | `/teacher/dashboard/subjects/:id/attendance` | Attendance sheet for a subject |
| POST | `/teacher/dashboard/subjects/:id/attendance/mark` | Manual mark attendance |
| GET | `/admin/overview` | **Single endpoint** — departments, programs, semesters, subjects, stats (all in parallel) |
| GET | `/admin/dashboard-stats` | Legacy stats endpoint (use overview instead) |
| GET | `/admin/subject-teachers?subject_id=` | Teachers assigned to a subject |
| GET | `/routines?semester_id=&shift=` | Get routine + slots for a semester |
| GET | `/routines/list?dept_id=` | List all routines for a department |
| POST | `/routines` | Create routine (HOD+) |
| POST | `/routines/slots` | Add slot to routine (HOD+) |
| DELETE | `/routines/slots/:id` | Delete a slot (HOD+) |
| GET | `/hardware/enrollment-status` | Check student fingerprint/RFID enrollment |
| POST | `/hardware/rfid/assign` | Assign RFID to student (HOD+) |
| GET | `/classrooms` | List classrooms |
| GET | `/hod/dashboard-stats` | HOD department stats |
| GET | `/hod/subjects/:id/attendance` | Subject attendance sheet (HOD bypass) |

---

## 13. Known Issues & Gotchas

### Timezone (most critical)
Railway runs UTC. Nepal is UTC+5:45. The `TZ=Asia/Kathmandu` env var on Railway fixes this. Without it, at 10:30 AM Nepal time the backend sees 4:45 AM and no routine slot matches — students get "No active class" on every scan.

### Render database cold start
Render's free PostgreSQL tier spins down after 15 minutes of inactivity. First request after idle may take 20–30 seconds. No fix other than upgrading to a paid tier or migrating to a different provider (Neon, Supabase).

### Fingerprint sensor slot limit
The AS608 fingerprint sensor stores a maximum of 127 templates (slots 1–127). Once full, new enrollments fail silently. The firmware finds the first empty slot but doesn't notify the admin. Currently no cleanup/management UI for fingerprint slots.

### WiFiManager leftover import
The firmware still imports `WiFiManager.h` but uses `WiFi.begin()` directly. It compiles fine and `wm` is declared but never `start()`-ed. Safe to leave or remove.

### Device API key in firmware
The `DEVICE_API_KEY` is hardcoded in `firmware/codeforesp32.ino`. If the key ever needs to change, the firmware must be reflashed on all physical devices. Store the same key in the Railway `DEVICE_API_KEY` env var — the backend validates the `X-Device-API-Key` header on every attendance request.

### Subject teacher names on admin dashboard
On the admin dashboard, teacher names for subjects are loaded **lazily** — only when a semester card is expanded for the first time. They show "Loading..." until then. This is intentional to avoid making N×subject API calls on page load.

---

## 14. How to Run Locally

### Backend
```bash
cd backend

# Create app.env with required variables (see section 11)
# Minimum required:
# DATABASE_URL=postgres://...
# HTTP_SERVER_ADDRESS=0.0.0.0:8080
# TOKEN_SYMMETRIC_KEY=<exactly 32 characters>
# ACCESS_TOKEN_DURATION=24h
# REFRESH_TOKEN_DURATION=168h
# DEVICE_API_KEY=2da6e00c1202c0a2e6befc95d1c268020430dfa39b39fa745006eaa40273b04d

go run cmd/main.go
# Server starts on :8080
```

### Frontend
```bash
cd frontend

# Create .env.local
# NEXT_PUBLIC_API_URL=http://localhost:8080

npm install
npm run dev
# App starts on http://localhost:3000
```

### ESP32
1. Open `firmware/codeforesp32.ino` in Arduino IDE
2. Install board: ESP32 by Espressif (Boards Manager)
3. Install libraries: MFRC522, LiquidCrystal I2C, Adafruit Fingerprint Sensor Library
4. Update `WIFI_SSID`, `WIFI_PASSWORD`, `serverURL` if testing locally
5. Select board: `ESP32 Dev Module`, correct COM port
6. Upload

---

## 15. Deployment Steps

### Push backend changes
```bash
git add .
git commit -m "your message"
git push origin main
# Railway auto-deploys
```

### Push frontend changes
```bash
git push origin main
# Vercel auto-deploys
```

### After backend deploy — verify
```
GET https://attendance-backend-production-cf00.up.railway.app/health
→ {"status": "ok"}
```

### Database migrations
There is no migration tool set up. Schema changes are applied manually by connecting to the Render PostgreSQL instance with a client (e.g. psql or TablePlus) and running the SQL directly.

### Reflash ESP32 firmware
1. Open `firmware/codeforesp32.ino` in Arduino IDE
2. Connect ESP32 via USB
3. Click Upload
4. No OTA update mechanism — physical USB connection required
