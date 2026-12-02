# System Overview Diagram - TapTrack: A Smart Tracking System

```mermaid
flowchart TB
    subgraph Users["Users"]
        direction LR
        S["Student"]
        T["Teacher"]
        H["HOD"]
        A["Admin"]
    end

    subgraph Hardware["Hardware Layer"]
        direction LR
        RFID["RFID Card"]
        FP["Fingerprint"]
        ESP["ESP32\nController"]
        LCD["LCD Display"]
        RFID & FP --> ESP
        ESP --> LCD
    end

    subgraph Frontend["Frontend — Vercel"]
        direction LR
        AUTH_UI["Auth Pages\nLogin, Signup,\nVerify Email"]
        STU_UI["Student\nDashboard"]
        TCH_UI["Teacher\nDashboard"]
        ADM_UI["Admin / HOD\nDashboard"]
        ROUTINE_UI["Routine\nViewer"]
    end

    subgraph Backend["Backend — Railway (Go + Gin)"]
        direction LR
        AUTH_API["Auth\nService"]
        ATT_API["Attendance\nService"]
        ACAD_API["Academic\nService"]
        ROUTINE_API["Routine\nService"]
        HW_API["Device\nService"]
    end

    subgraph Database["Database — Render"]
        PG[("PostgreSQL")]
    end

    subgraph External["External Services"]
        direction LR
        BREVO["Brevo\nEmail OTP"]
        CLOUD["Cloudinary\nImage CDN"]
    end

    Users -->|"HTTPS"| Frontend
    Hardware -->|"HTTPS\nDevice API Key"| HW_API
    Hardware -->|"HTTPS"| ATT_API

    Frontend -->|"REST API\nBearer Token"| Backend
    Backend <-->|"pgx/v5\nSSL"| PG

    AUTH_API -->|"Send OTP"| BREVO
    AUTH_API -->|"Upload Image"| CLOUD
```
