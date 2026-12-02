# Use Case Diagram - TapTrack: A Smart Tracking System

```mermaid
flowchart LR
    STU(("Student"))
    TCH(("Teacher"))
    HOD(("HOD / Admin"))
    CR(("CR / VCR"))
    ESP(("ESP32 Device"))

    subgraph Authentication
        UC1["Sign Up & Verify Email"]
        UC2["Login"]
        UC3["Complete Profile"]
    end

    subgraph Student_Functions["Student Functions"]
        UC4["View Attendance Dashboard"]
        UC5["View Class Routine"]
        UC6["Enroll Fingerprint"]
    end

    subgraph Teacher_Functions["Teacher Functions"]
        UC7["Mark Attendance Manually"]
        UC8["Edit Attendance Record"]
        UC9["View Subject Attendance"]
        UC10["Request Routine Change"]
    end

    subgraph Admin_Functions["Administration"]
        UC11["Manage Users & Roles"]
        UC12["Manage Subjects & Teachers"]
        UC13["Create & Edit Routines"]
        UC14["View Department Stats"]
    end

    subgraph CR_Functions["Class Rep Functions"]
        UC15["Approve Routine Requests"]
    end

    subgraph Device_Functions["Hardware Attendance"]
        UC16["Scan RFID Card"]
        UC17["Scan Fingerprint"]
        UC18["Auto-mark Attendance"]
    end

    STU --- UC1 & UC2 & UC3
    STU --- UC4 & UC5 & UC6

    TCH --- UC2 & UC3
    TCH --- UC7 & UC8 & UC9 & UC10

    HOD --- UC2
    HOD --- UC11 & UC12 & UC13 & UC14

    CR --- UC2
    CR --- UC15

    ESP --- UC16 & UC17 & UC18

    UC18 -.->|"creates"| UC4
    UC7 -.->|"creates"| UC4
    UC10 -.->|"needs approval"| UC15
```
