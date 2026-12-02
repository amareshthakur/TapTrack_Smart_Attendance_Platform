# ER Diagram - TapTrack: A Smart Tracking System

```mermaid
erDiagram
    USERS {
        uuid id PK
        varchar email UK
        enum role "admin | hod | teacher | cr | student"
        boolean is_email_verified
        boolean is_profile_completed
    }

    DEPARTMENTS {
        uuid id PK
        varchar dept_name UK
    }

    PROGRAMS {
        uuid id PK
        uuid dept_id FK
        varchar program_name
        varchar program_code
    }

    SEMESTERS {
        uuid id PK
        uuid program_id FK
        int semester_number
        varchar academic_year
        boolean is_active
    }

    SUBJECTS {
        uuid id PK
        uuid semester_id FK
        uuid program_id FK
        varchar subject_name
        varchar subject_code UK
    }

    STUDENT_PROFILES {
        uuid id PK
        uuid user_id FK
        varchar rfid_uid UK
        varchar fingerprint_id UK
        varchar name
        varchar roll_no
        uuid semester_id FK
        uuid program_id FK
    }

    TEACHER_PROFILES {
        uuid id PK
        uuid user_id FK
        uuid dept_id FK
        varchar name
        varchar employee_id UK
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
        varchar device_id
    }

    ROUTINES {
        uuid id PK
        uuid semester_id FK
        enum shift "MORNING | DAY"
    }

    ROUTINE_SLOTS {
        uuid id PK
        uuid routine_id FK
        uuid teacher_subject_id FK
        uuid classroom_id FK
        int day_of_week
        time start_time
        time end_time
    }

    ATTENDANCE_SESSIONS {
        uuid id PK
        uuid class_schedule_id FK
        date session_date
    }

    ATTENDANCE_RECORDS {
        uuid id PK
        uuid session_id FK
        uuid student_id FK
        enum status "present | absent | late | excused"
        enum marker "device | teacher"
    }

    USERS ||--o| STUDENT_PROFILES : "is"
    USERS ||--o| TEACHER_PROFILES : "is"
    DEPARTMENTS ||--o{ PROGRAMS : "has"
    DEPARTMENTS ||--o{ TEACHER_PROFILES : "employs"
    PROGRAMS ||--o{ SEMESTERS : "has"
    PROGRAMS ||--o{ SUBJECTS : "offers"
    SEMESTERS ||--o{ SUBJECTS : "includes"
    SEMESTERS ||--o{ STUDENT_PROFILES : "enrolls"
    SEMESTERS ||--o{ ROUTINES : "has"
    TEACHER_PROFILES ||--o{ TEACHER_SUBJECTS : "teaches"
    SUBJECTS ||--o{ TEACHER_SUBJECTS : "taught by"
    ROUTINES ||--o{ ROUTINE_SLOTS : "contains"
    TEACHER_SUBJECTS ||--o{ ROUTINE_SLOTS : "scheduled"
    CLASSROOMS ||--o{ ROUTINE_SLOTS : "used in"
    ATTENDANCE_SESSIONS ||--o{ ATTENDANCE_RECORDS : "contains"
    STUDENT_PROFILES ||--o{ ATTENDANCE_RECORDS : "has"
```
