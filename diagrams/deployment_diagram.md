# Deployment Diagram - TapTrack: A Smart Tracking System

```mermaid
flowchart TB
    subgraph Client["Clients"]
        WEB["Web Browser\n(Next.js PWA)"]
        MOB["Mobile\n(Installable PWA)"]
        subgraph ESP32["ESP32 Module"]
            RFID["RFID Reader\n(MFRC522)"]
            FP["Fingerprint Sensor\n(AS608)"]
            LCD["16x2 LCD"]
        end
    end

    subgraph Vercel["Vercel"]
        FE["Frontend\nNext.js 16 + React 19\nTailwind CSS v4\nAuto-deploy on push"]
    end

    subgraph Railway["Railway"]
        BE["Backend\nGo 1.24 + Gin\nDocker Alpine\nPort 8080\nPASETO v4 Auth"]
    end

    subgraph Render["Render"]
        PG[("PostgreSQL\n26 migrations\npgxpool")]
    end

    subgraph External["External Services"]
        BR["Brevo\nOTP Emails"]
        CL["Cloudinary\nProfile Images"]
    end

    WEB & MOB -->|"HTTPS"| FE
    FE -->|"API calls\nBearer token"| BE
    ESP32 -->|"HTTPS POST\nDevice API Key"| BE
    BE -->|"pgx/v5 SSL"| PG
    BE -->|"HTTP API"| BR
    BE -->|"SDK"| CL

    RFID & FP -.-> ESP32
    LCD -.-> ESP32
```

## Infrastructure Summary

| Layer | Service | Technology |
|-------|---------|------------|
| Frontend | Vercel | Next.js 16, React 19, Tailwind v4, PWA |
| Backend | Railway | Go 1.24, Gin, Docker Alpine, PASETO v4 |
| Database | Render | PostgreSQL, pgxpool, 26 migrations |
| Email | Brevo | HTTP API v3 (OTP delivery) |
| Images | Cloudinary | SDK upload, CDN delivery |
| Hardware | On-premise | ESP32 + MFRC522 RFID + AS608 Fingerprint |
