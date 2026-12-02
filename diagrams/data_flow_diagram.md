# Data Flow Diagram - TapTrack: A Smart Tracking System

## Level 0 - Context Diagram

```mermaid
flowchart LR
    STU(("Student"))
    TCH(("Teacher"))
    ADM(("Admin / HOD"))
    ESP(("ESP32\nDevice"))

    SYS["TapTrack\nSmart Tracking System"]

    DB[("PostgreSQL")]
    BREVO[("Brevo\nEmail")]
    CLOUD[("Cloudinary\nImages")]

    STU -->|"signup, login,\nview attendance"| SYS
    SYS -->|"dashboard,\nattendance records"| STU

    TCH -->|"login, mark\nattendance"| SYS
    SYS -->|"subject list,\nattendance sheet"| TCH

    ADM -->|"manage users,\nsubjects, routines"| SYS
    SYS -->|"stats,\noverview"| ADM

    ESP -->|"RFID / fingerprint\nscan data"| SYS
    SYS -->|"status, student\nname"| ESP

    SYS <-->|"read / write"| DB
    SYS -->|"send OTP"| BREVO
    SYS -->|"upload images"| CLOUD
```

## Level 1 - Process Breakdown

```mermaid
flowchart TB
    STU(("Student"))
    TCH(("Teacher"))
    ADM(("Admin / HOD"))
    ESP(("ESP32"))

    DB[("PostgreSQL")]
    BREVO[("Brevo")]
    CLOUD[("Cloudinary")]

    P1["1.0\nAuthentication\n& Profile"]
    P2["2.0\nAcademic\nManagement"]
    P3["3.0\nRoutine\nManagement"]
    P4["4.0\nAttendance\nProcessing"]
    P5["5.0\nDashboard\n& Reports"]

    STU -->|"signup, login,\nprofile, image"| P1
    TCH -->|"signup, login,\nprofile"| P1
    P1 -->|"OTP email"| BREVO
    P1 -->|"profile image"| CLOUD
    P1 <-->|"users, sessions,\nprofiles"| DB

    ADM -->|"departments, programs,\nsemesters, subjects,\nteacher assignments"| P2
    P2 <-->|"academic data"| DB

    ADM -->|"create routine,\nadd slots"| P3
    TCH -->|"request change"| P3
    STU -->|"approve request\n(as CR)"| P3
    P3 <-->|"routines,\nslots"| DB

    ESP -->|"RFID / fingerprint\nscan"| P4
    TCH -->|"manual mark,\nedit status"| P4
    P4 <-->|"attendance\nrecords"| DB
    P4 -->|"scan result"| ESP

    STU -->|"view"| P5
    TCH -->|"view"| P5
    ADM -->|"view"| P5
    P5 -->|"query stats"| DB
```
