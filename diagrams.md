# TapTrack - System Diagrams

---

## 1. ER Diagram (Entity Relationship Diagram)

```mermaid
erDiagram
    USERS {
        uuid id PK
        varchar email UK
        varchar password_hash
        enum role "admin|hod|dhod|teacher|cr|vcr|student"
        boolean is_email_verified
        boolean is_profile_completed
        boolean is_active
        timestamptz last_login
        timestamptz created_at
        timestamptz updated_at
    }

    SESSIONS {
        uuid id PK
        uuid user_id FK
        text refresh_token
        boolean is_active
        timestamptz expires_at
        timestamptz created_at
    }

    EMAIL_VERIFICATIONS {
        uuid id PK
        uuid user_id FK
        varchar otp
        boolean is_used
        timestamptz expires_at
        timestamptz created_at
    }

    DEPARTMENTS {
        uuid id PK
        varchar dept_name UK
        timestamptz created_at
        timestamptz updated_at
    }

    PROGRAMS {
        uuid id PK
        uuid dept_id FK
        varchar program_name
        varchar program_code
        timestamptz created_at
    }

    SEMESTERS {
        uuid id PK
        uuid program_id FK
        int semester_number "1-8"
        varchar academic_year
        boolean is_active
        timestamptz created_at
    }

    SUBJECTS {
        uuid id PK
        uuid semester_id FK
        uuid program_id FK
        varchar subject_name
        varchar subject_code UK
        boolean is_elective
        timestamptz created_at
    }

    STUDENT_PROFILES {
        uuid id PK
        uuid user_id FK "UK"
        varchar rfid_uid UK
        varchar fingerprint_id UK
        varchar first_name
        varchar middle_name
        varchar last_name
        varchar roll_no
        uuid semester_id FK
        uuid program_id FK
        char admission_year
        text image_url
    }

    TEACHER_PROFILES {
        uuid id PK
        uuid user_id FK "UK"
        uuid dept_id FK
        varchar first_name
        varchar middle_name
        varchar last_name
        varchar employee_id UK
        varchar designation
        text specialization
        text image_url
    }

    TEACHER_SUBJECTS {
        uuid id PK
        uuid teacher_id FK
        uuid subject_id FK
    }

    CLASSROOMS {
        uuid id PK
        varchar room_number
        varchar block
        int floor
        int capacity
        varchar device_id
        uuid dept_id FK
    }

    ROUTINES {
        uuid id PK
        uuid semester_id FK
        enum shift "MORNING|DAY"
        timestamptz created_at
    }

    ROUTINE_SLOTS {
        uuid id PK
        uuid routine_id FK
        uuid teacher_subject_id FK
        uuid classroom_id FK
        int day_of_week "0-5"
        time start_time
        time end_time
        boolean is_permanent
        date specific_date
        varchar status "APPROVED|PROPOSED"
        uuid proposed_by FK
        uuid approved_by FK
    }

    CLASS_SCHEDULES {
        uuid id PK
        uuid teacher_id FK
        uuid subject_id FK
        int day_of_week
        time start_time
        time end_time
        varchar room_number
        boolean is_active
    }

    ATTENDANCE_SESSIONS {
        uuid id PK
        uuid class_schedule_id FK
        date session_date
        timestamptz started_at
        timestamptz ended_at
        int late_threshold_minutes
    }

    ATTENDANCE_RECORDS {
        uuid id PK
        uuid attendance_session_id FK
        uuid student_id FK
        enum status "present|absent|excused|late"
        enum marker "device|teacher"
        uuid marked_by_user_id FK
        timestamptz marked_at
        timestamptz rfid_timestamp
        timestamptz fingerprint_timestamp
        text notes
    }

    ATTENDANCE_OVERRIDES {
        uuid id PK
        uuid attendance_record_id FK
        enum previous_status
        enum new_status
        uuid changed_by FK
        text reason
        timestamptz created_at
    }

    ACTIVITY_LOGS {
        uuid id PK
        uuid user_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        jsonb details
        inet ip_address
        timestamptz created_at
    }

    LOGIN_LOGS {
        uuid id PK
        uuid user_id FK
        timestamptz login_time
        inet ip_address
        boolean success
    }

    %% Relationships
    USERS ||--o{ SESSIONS : "has"
    USERS ||--o{ EMAIL_VERIFICATIONS : "has"
    USERS ||--o| STUDENT_PROFILES : "has"
    USERS ||--o| TEACHER_PROFILES : "has"
    USERS ||--o{ ACTIVITY_LOGS : "generates"
    USERS ||--o{ LOGIN_LOGS : "generates"

    DEPARTMENTS ||--o{ PROGRAMS : "contains"
    DEPARTMENTS ||--o{ TEACHER_PROFILES : "employs"
    DEPARTMENTS ||--o{ CLASSROOMS : "has"

    PROGRAMS ||--o{ SEMESTERS : "has"
    PROGRAMS ||--o{ SUBJECTS : "offers"
    PROGRAMS ||--o{ STUDENT_PROFILES : "enrolls"

    SEMESTERS ||--o{ SUBJECTS : "includes"
    SEMESTERS ||--o{ STUDENT_PROFILES : "has"
    SEMESTERS ||--o{ ROUTINES : "has"

    TEACHER_PROFILES ||--o{ TEACHER_SUBJECTS : "assigned"
    SUBJECTS ||--o{ TEACHER_SUBJECTS : "taught by"
    TEACHER_PROFILES ||--o{ CLASS_SCHEDULES : "teaches"
    SUBJECTS ||--o{ CLASS_SCHEDULES : "scheduled in"

    TEACHER_SUBJECTS ||--o{ ROUTINE_SLOTS : "scheduled as"
    CLASSROOMS ||--o{ ROUTINE_SLOTS : "used in"
    ROUTINES ||--o{ ROUTINE_SLOTS : "contains"

    CLASS_SCHEDULES ||--o{ ATTENDANCE_SESSIONS : "generates"
    ATTENDANCE_SESSIONS ||--o{ ATTENDANCE_RECORDS : "contains"
    STUDENT_PROFILES ||--o{ ATTENDANCE_RECORDS : "has"
    ATTENDANCE_RECORDS ||--o{ ATTENDANCE_OVERRIDES : "overridden by"
```

---

## 2. Use Case Diagram

```mermaid
flowchart TB
    subgraph Actors
        STU["🎓 Student"]
        TCH["👨‍🏫 Teacher"]
        CR["📋 CR / VCR"]
        HOD["🏛️ HOD / DHOD"]
        ADM["⚙️ Admin"]
        ESP["📡 ESP32 Device"]
        EXT["☁️ External Services"]
    end

    subgraph UC_Auth["Authentication & Profile"]
        A1["Sign Up (email + password)"]
        A2["Verify Email (OTP)"]
        A3["Login"]
        A4["Complete Profile"]
        A5["Upload Profile Image"]
    end

    subgraph UC_Student["Student Use Cases"]
        S1["View Attendance Dashboard"]
        S2["View Attendance Records by Subject"]
        S3["View Class Routine"]
        S4["Change Active Semester"]
        S5["Enroll Fingerprint via Web"]
        S6["Check Hardware Enrollment Status"]
    end

    subgraph UC_Teacher["Teacher Use Cases"]
        T1["View Assigned Subjects"]
        T2["Mark Attendance Manually"]
        T3["Edit Attendance Record"]
        T4["View Subject Attendance Sheet"]
        T5["View Own Routine"]
        T6["Request Routine Change"]
    end

    subgraph UC_CR["CR / VCR Use Cases"]
        C1["View Pending Routine Requests"]
        C2["Approve / Reject Routine Request"]
    end

    subgraph UC_HOD["HOD Use Cases"]
        H1["View Department Dashboard"]
        H2["Manage Department Teachers"]
        H3["Manage Department Students"]
        H4["Manage Subjects"]
        H5["Assign Subjects to Teachers"]
        H6["Create / Edit Routines"]
        H7["Manage Classrooms"]
        H8["Manage Semesters / Batches"]
        H9["Assign Roles (CR, VCR, Teacher)"]
        H10["View Any Subject Attendance"]
    end

    subgraph UC_Admin["Admin Use Cases"]
        AD1["View System-wide Dashboard"]
        AD2["Manage All Departments"]
        AD3["Manage All Programs"]
        AD4["Manage All Users"]
        AD5["Assign Any Role"]
        AD6["View Admin Overview Stats"]
    end

    subgraph UC_Device["Hardware / Device Use Cases"]
        D1["Scan RFID Card"]
        D2["Scan Fingerprint"]
        D3["Auto-mark Attendance"]
        D4["Enroll New Fingerprint"]
        D5["Display Status on LCD"]
    end

    subgraph UC_External["External Service Use Cases"]
        E1["Send OTP Email (Brevo)"]
        E2["Store Profile Image (Cloudinary)"]
        E3["Host Database (Render PostgreSQL)"]
    end

    %% Student connections
    STU --> A1 & A2 & A3 & A4 & A5
    STU --> S1 & S2 & S3 & S4 & S5 & S6

    %% Teacher connections (inherits student auth)
    TCH --> A1 & A3 & A4 & A5
    TCH --> T1 & T2 & T3 & T4 & T5 & T6

    %% CR connections (inherits student)
    CR --> S1 & S3
    CR --> C1 & C2

    %% HOD connections (inherits teacher)
    HOD --> T1 & T4 & T5
    HOD --> H1 & H2 & H3 & H4 & H5 & H6 & H7 & H8 & H9 & H10

    %% Admin connections (full access)
    ADM --> AD1 & AD2 & AD3 & AD4 & AD5 & AD6
    ADM --> H6 & H7 & H8

    %% Device connections
    ESP --> D1 & D2 & D3 & D4 & D5

    %% External service connections
    EXT --> E1 & E2 & E3

    %% Cross-cutting relationships
    D3 -.->|"creates"| S2
    T2 -.->|"creates"| S2
    T3 -.->|"modifies"| S2
    A2 -.->|"uses"| E1
    A5 -.->|"uses"| E2
```

---

## 3. Data Flow Diagram (DFD - Level 0 & Level 1)

### Level 0 - Context Diagram

```mermaid
flowchart LR
    STU(("👤 Student"))
    TCH(("👨‍🏫 Teacher"))
    ADM(("⚙️ Admin/HOD"))
    ESP(("📡 ESP32\nDevice"))

    SYS["🏫 TapTrack\nSmart Tracking\nSystem"]

    BREVO[("☁️ Brevo\nEmail API")]
    CLOUD[("☁️ Cloudinary\nImage Store")]
    DB[("🗄️ PostgreSQL\nDatabase")]

    STU -->|"signup, login, profile,\nview attendance, enroll fingerprint"| SYS
    SYS -->|"dashboard, attendance records,\nroutine, enrollment status"| STU

    TCH -->|"login, mark attendance,\nedit attendance, request routine change"| SYS
    SYS -->|"subject list, attendance sheet,\nroutine schedule"| TCH

    ADM -->|"manage users/subjects/routines,\nassign roles, view stats"| SYS
    SYS -->|"dashboard stats, overview,\nuser lists, routine data"| ADM

    ESP -->|"RFID scan, fingerprint scan,\ndevice API key"| SYS
    SYS -->|"attendance status,\nstudent name, enrollment flag"| ESP

    SYS -->|"send OTP email"| BREVO
    SYS -->|"upload/retrieve images"| CLOUD
    SYS <-->|"read/write data"| DB
```

### Level 1 - Detailed DFD

```mermaid
flowchart TB
    STU(("👤 Student"))
    TCH(("👨‍🏫 Teacher"))
    ADM(("⚙️ Admin/HOD"))
    ESP(("📡 ESP32"))

    DB[("🗄️ PostgreSQL")]
    BREVO[("☁️ Brevo")]
    CLOUD[("☁️ Cloudinary")]

    subgraph P1["1.0 Authentication"]
        P1A["1.1 Sign Up"]
        P1B["1.2 Email Verification"]
        P1C["1.3 Login"]
        P1D["1.4 Token Management"]
    end

    subgraph P2["2.0 Profile Management"]
        P2A["2.1 Complete Profile"]
        P2B["2.2 Upload Image"]
        P2C["2.3 Hardware Enrollment"]
    end

    subgraph P3["3.0 Academic Management"]
        P3A["3.1 Manage Departments"]
        P3B["3.2 Manage Programs"]
        P3C["3.3 Manage Semesters"]
        P3D["3.4 Manage Subjects"]
        P3E["3.5 Assign Teachers to Subjects"]
    end

    subgraph P4["4.0 Routine Management"]
        P4A["4.1 Create Routine"]
        P4B["4.2 Manage Routine Slots"]
        P4C["4.3 Teacher Change Request"]
        P4D["4.4 CR Approval"]
    end

    subgraph P5["5.0 Attendance Processing"]
        P5A["5.1 Device Attendance\n(RFID/Fingerprint)"]
        P5B["5.2 Manual Attendance\n(Teacher)"]
        P5C["5.3 Attendance Override"]
        P5D["5.4 Attendance Queries"]
    end

    subgraph P6["6.0 Dashboard & Reporting"]
        P6A["6.1 Student Dashboard"]
        P6B["6.2 Teacher Dashboard"]
        P6C["6.3 HOD Dashboard"]
        P6D["6.4 Admin Overview"]
    end

    %% Auth flows
    STU & TCH -->|"email, password, role"| P1A
    P1A -->|"create user, generate OTP"| DB
    P1A -->|"send OTP"| BREVO
    STU & TCH -->|"email, OTP"| P1B
    P1B -->|"verify & activate"| DB
    STU & TCH -->|"credentials"| P1C
    P1C -->|"validate, create session"| DB
    P1C -->|"PASETO token"| P1D

    %% Profile flows
    STU & TCH -->|"profile data"| P2A
    P2A -->|"store profile"| DB
    STU & TCH -->|"image file"| P2B
    P2B -->|"upload"| CLOUD
    P2B -->|"save URL"| DB
    ESP -->|"fingerprint scan"| P2C
    P2C -->|"save fingerprint ID"| DB

    %% Academic management
    ADM -->|"CRUD operations"| P3A & P3B & P3C & P3D & P3E
    P3A & P3B & P3C & P3D & P3E -->|"store/retrieve"| DB

    %% Routine flows
    ADM -->|"create routine"| P4A
    ADM -->|"add/edit/delete slots"| P4B
    TCH -->|"request change"| P4C
    P4C -->|"store request"| DB
    P4D -->|"fetch pending"| DB
    STU -->|"approve/reject\n(as CR/VCR)"| P4D
    P4A & P4B & P4D -->|"store/retrieve"| DB

    %% Attendance flows
    ESP -->|"RFID/fingerprint scan"| P5A
    P5A -->|"lookup student,\nfind active slot,\nupsert record"| DB
    P5A -->|"status response"| ESP
    TCH -->|"mark/edit attendance"| P5B
    P5B -->|"upsert record"| DB
    TCH -->|"change status"| P5C
    P5C -->|"store override + update"| DB
    STU & TCH & ADM -->|"query"| P5D
    P5D -->|"fetch records"| DB

    %% Dashboard flows
    STU -->|"request"| P6A
    P6A -->|"aggregate attendance"| DB
    TCH -->|"request"| P6B
    P6B -->|"fetch subjects & attendance"| DB
    ADM -->|"request"| P6C & P6D
    P6C & P6D -->|"parallel queries"| DB
```

---

## 4. Deployment Diagram

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        subgraph Browser["🌐 Web Browser"]
            NEXT_APP["Next.js 16 PWA\n(React 19 + Tailwind CSS v4)\nApp Router"]
        end
        subgraph Mobile["📱 Mobile (PWA)"]
            PWA["Installable PWA\n(manifest.json)"]
        end
        subgraph HW["🔧 Hardware Layer"]
            subgraph ESP["ESP32 Microcontroller"]
                RFID["MFRC522\nRFID Reader\n(SPI: SS=5, RST=4)"]
                FP["AS608\nFingerprint Sensor\n(UART2: RX=16, TX=17)"]
                LCD["16x2 I2C LCD\n(SDA=21, SCL=22)"]
                WIFI["WiFi Module\n(802.11 b/g/n)"]
            end
        end
    end

    subgraph Vercel["☁️ Vercel (Frontend Hosting)"]
        VERCEL_EDGE["Vercel Edge Network\n(CDN + SSR)"]
        VERCEL_BUILD["Auto-deploy\non git push to main"]
        VERCEL_ENV["Env: NEXT_PUBLIC_API_URL\n= Railway backend URL"]
    end

    subgraph Railway["🚂 Railway (Backend Hosting)"]
        subgraph Docker["Docker Container (Alpine)"]
            GO_SERVER["Go 1.24 + Gin Server\nPort: 8080\nPASETO v4 Auth"]
            MIDDLEWARE["Middleware Stack:\n- CORS\n- Auth (Bearer Token)\n- Role-based Access\n- Device API Key\n- Activity Logging"]
        end
        RAILWAY_ENV["Env Vars:\nDATABASE_URL\nTOKEN_SYMMETRIC_KEY\nDEVICE_API_KEY\nBREVO_API_KEY\nCLOUDINARY_URL\nTZ=Asia/Kathmandu"]
    end

    subgraph Render["🗄️ Render (Database)"]
        PG["PostgreSQL\n(Free Tier)\n26 migrations\nsqlc generated queries\npgxpool connection pool"]
        PG_NOTE["Note: ~30s cold start\nafter 15min idle"]
    end

    subgraph ExtServices["☁️ External Services"]
        BREVO["Brevo API\n(OTP Email Delivery)\nHTTP POST v3 API"]
        CLOUDINARY["Cloudinary\n(Image CDN)\nProfile Photos"]
        SMTP["Gmail SMTP\n(Fallback Email)\nsmtp.gmail.com:587"]
    end

    %% Client to Vercel
    Browser -->|"HTTPS"| VERCEL_EDGE
    Mobile -->|"HTTPS"| VERCEL_EDGE

    %% Vercel to Railway
    VERCEL_EDGE -->|"HTTPS API calls\nAuthorization: Bearer token"| GO_SERVER

    %% ESP32 to Railway
    WIFI -->|"HTTPS POST\n/api/attendance\n/api/device/fingerprint-enroll\nX-Device-API-Key header"| GO_SERVER

    %% Railway to Database
    GO_SERVER -->|"PostgreSQL\n(pgx/v5 + pgxpool)\nSSL required"| PG

    %% Railway to External Services
    GO_SERVER -->|"HTTP POST\napi-key header"| BREVO
    GO_SERVER -->|"Cloudinary SDK\nimage upload/retrieve"| CLOUDINARY
    GO_SERVER -->|"SMTP TLS\n(fallback only)"| SMTP

    %% Internal ESP32 connections
    RFID -.->|"SPI"| ESP
    FP -.->|"UART"| ESP
    LCD -.->|"I2C"| ESP

    %% Styling
    style Vercel fill:#000,color:#fff
    style Railway fill:#0B0D17,color:#fff
    style Render fill:#4A90D9,color:#fff
    style ExtServices fill:#F5F5F5,color:#333
    style Client fill:#E8F5E9,color:#333
```

### Deployment Summary Table

| Component | Platform | Technology | URL/Port |
|-----------|----------|------------|----------|
| Frontend | Vercel | Next.js 16 + React 19 | Auto-assigned Vercel URL |
| Backend | Railway | Go 1.24 + Gin (Docker) | Port 8080 |
| Database | Render | PostgreSQL (free tier) | Internal connection string |
| Email | Brevo | HTTP API v3 | api.brevo.com |
| Images | Cloudinary | Cloud CDN | cloudinary.com |
| Hardware | On-premise | ESP32 + RFID + Fingerprint | WiFi to Railway |

### Build Pipeline

```
Git Push to main
    ├── Vercel: Auto-build Next.js → Deploy to Edge CDN
    └── Railway: Docker multi-stage build
            Stage 1: golang:1.24-alpine → compile binary
            Stage 2: alpine:latest → minimal runtime image
```

---

## Notes

- **Timezone Critical**: Backend must run with `TZ=Asia/Kathmandu` (UTC+5:45) for routine matching
- **Auth**: PASETO v4 symmetric tokens (not JWT), bcrypt password hashing
- **Device Security**: ESP32 authenticates via `X-Device-API-Key` header
- **Role Hierarchy**: admin(5) > hod/dhod(4) > teacher(3) > cr/vcr(2) > student(1)
- **Attendance Logic**: Device-scanned attendance auto-determines class from student's routine + current time
