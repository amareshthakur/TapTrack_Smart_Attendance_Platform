import PptxGenJS from "pptxgenjs";

const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "TapTrack Team";
pptx.title = "TapTrack Final Defence Presentation";

// Colors — Exact theme from mid-defence sample (navy/white only, NO colorful accents)
const NAVY = "1B2A4A";
const LIGHT_BLUE = "6EB0DE";
const WHITE = "FFFFFF";
const BLACK = "333333";
const GRAY = "666666";
const LIGHT_GRAY = "F0F4F8";

function addHeader(slide, text) {
  slide.addShape("roundRect", {
    x: 3.2, y: 0.25, w: 7, h: 0.85,
    fill: { color: LIGHT_BLUE },
    rectRadius: 0.15,
  });
  slide.addText(text, {
    x: 3.2, y: 0.25, w: 7, h: 0.85,
    fontSize: 28, color: WHITE, bold: true,
    align: "center", valign: "middle",
  });
}

function addSlideNum(slide, num) {
  slide.addText(String(num), {
    x: 12.1, y: 6.9, w: 0.8, h: 0.4,
    fontSize: 11, color: GRAY, align: "right",
  });
}

let sn = 0;

// ===== SLIDE 1: TITLE =====
sn++;
let s = pptx.addSlide();
s.background = { color: NAVY };
s.addText("TapTrack: A Smart Tracking System", {
  x: 1.2, y: 0.8, w: 10.9, h: 1.2,
  fontSize: 40, bold: true, color: WHITE, align: "center",
});
s.addText("RFID & Fingerprint Based Attendance Management System", {
  x: 1.2, y: 2.1, w: 10.9, h: 0.7,
  fontSize: 22, color: LIGHT_BLUE, align: "center",
});
s.addText("FINAL DEFENCE PRESENTATION", {
  x: 3.5, y: 3.2, w: 6.3, h: 0.6,
  fontSize: 18, bold: true, color: WHITE, align: "center",
});
s.addText([
  { text: "Department of Electronics and Computer Engineering\n", options: { fontSize: 15, color: "BBCCDD" } },
  { text: "Pashchimanchal Campus, Institute of Engineering\n", options: { fontSize: 15, color: "BBCCDD" } },
  { text: "Tribhuvan University, Lamachaur, Pokhara", options: { fontSize: 14, color: "99AABB" } },
], { x: 2, y: 4.2, w: 9.3, h: 1.5, align: "center" });
s.addText("May 2026", { x: 5, y: 6.2, w: 3.3, h: 0.5, fontSize: 15, color: "99AABB", align: "center" });
// Add TU logo
s.addImage({ path: "C:\\Users\\umana\\Downloads\\TUlogo.png", x: 0.5, y: 0.2, w: 1.2, h: 1.0 });
addSlideNum(s, sn);

// ===== SLIDE 2: TEAM =====
sn++;
s = pptx.addSlide();
addHeader(s, "Project Team");

const members = [
  ["Uma Nath Dhakal", "PAS078BEI023"],
  ["Bishal Khanal", "PAS078BEI010"],
  ["Mukesh Nath Timilsina", "PAS078BEI019"],
  ["Puran Amgai", "PAS078BEI026"],
];

s.addText("Team Members", { x: 1.2, y: 1.4, w: 5, h: 0.5, fontSize: 22, bold: true, color: NAVY });
members.forEach((m, i) => {
  s.addText([
    { text: `${i + 1}. ${m[0]}`, options: { bold: true, fontSize: 19, color: BLACK } },
    { text: `  (${m[1]})`, options: { fontSize: 17, color: GRAY } },
  ], { x: 1.5, y: 2.1 + i * 0.65, w: 5.5, h: 0.55 });
});

s.addText("Supervisor", { x: 7.2, y: 1.8, w: 5, h: 0.5, fontSize: 22, bold: true, color: NAVY });
s.addText("Er. Manoj Ghimire", { x: 7.5, y: 2.5, w: 5, h: 0.4, fontSize: 20, color: BLACK });

s.addText("Department", { x: 7.2, y: 3.5, w: 5, h: 0.5, fontSize: 22, bold: true, color: NAVY });
s.addText("Electronics and Computer Engineering\nPashchimanchal Campus, IOE, TU", {
  x: 7.5, y: 4.2, w: 5, h: 0.8, fontSize: 17, color: BLACK,
});
addSlideNum(s, sn);

// ===== SLIDE 3: OUTLINE =====
sn++;
s = pptx.addSlide();
addHeader(s, "Presentation Outline");

const outline = [
  "1.  Introduction & Problem Statement",
  "2.  Objectives",
  "3.  System Architecture & Design",
  "4.  Hardware Implementation",
  "5.  Software Implementation",
  "6.  Database Design",
  "7.  Attendance Validation Process",
  "8.  Role-Based Access Control",
  "9.  Deployment Architecture",
  "10. Testing & Results",
  "11. Challenges Faced",
  "12. Conclusion & Future Scope",
];
outline.forEach((item, i) => {
  const col = i < 6 ? 0 : 1;
  const row = i < 6 ? i : i - 6;
  s.addText(item, {
    x: 1.3 + col * 5.8, y: 1.5 + row * 0.85, w: 5.5, h: 0.7,
    fontSize: 19, color: BLACK,
  });
});
addSlideNum(s, sn);

// ===== SLIDE 4: INTRODUCTION =====
sn++;
s = pptx.addSlide();
addHeader(s, "Introduction");
s.addText([
  { text: "Traditional attendance systems in educational institutions rely on manual roll calls or basic sign-in sheets, which are time-consuming, error-prone, and vulnerable to proxy attendance.\n\n", options: { fontSize: 18, color: BLACK } },
  { text: "TapTrack is a smart attendance management system that integrates:\n\n", options: { fontSize: 18, color: BLACK, bold: true } },
  { text: "•  RFID card reader (MFRC522) for contactless identification\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Fingerprint sensor (R503) for biometric verification\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  ESP32 microcontroller for IoT connectivity via WiFi\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Web-based academic management platform for all stakeholders\n\n", options: { fontSize: 17, color: BLACK } },
  { text: "The system automates attendance recording, validates entries against class schedules, and provides real-time dashboards for students, teachers, HODs, and administrators.", options: { fontSize: 17, color: GRAY } },
], { x: 1, y: 1.4, w: 11.3, h: 5.5 });
addSlideNum(s, sn);

// ===== SLIDE 5: PROBLEM STATEMENT =====
sn++;
s = pptx.addSlide();
addHeader(s, "Problem Statement");
const problems = [
  ["Manual Attendance: ", "Time-consuming roll calls waste valuable class time"],
  ["Proxy Attendance: ", "Students can sign in for absent peers with no verification"],
  ["Data Inaccuracy: ", "Paper-based records are prone to errors and hard to analyze"],
  ["No Real-Time Tracking: ", "Teachers and administrators lack instant attendance visibility"],
  ["Fragmented Systems: ", "Separate tools for attendance, routines, and management create inefficiency"],
  ["No Validation: ", "Existing systems don't verify if attendance matches the scheduled class/time"],
];
problems.forEach((p, i) => {
  s.addText([
    { text: `•  ${p[0]}`, options: { bold: true, fontSize: 19, color: NAVY } },
    { text: p[1], options: { fontSize: 18, color: BLACK } },
  ], { x: 1.2, y: 1.5 + i * 0.85, w: 11, h: 0.75 });
});
addSlideNum(s, sn);

// ===== SLIDE 6: OBJECTIVES =====
sn++;
s = pptx.addSlide();
addHeader(s, "Objectives");
const objectives = [
  "Design and develop an IoT-based attendance system using RFID and fingerprint sensors integrated with an ESP32 microcontroller",
  "Build a web-based academic management platform with role-based dashboards for students, teachers, HODs, CRs/VCRs, and administrators",
  "Implement real-time attendance validation against class routines, semester enrollment, and scheduled time windows",
  "Develop a secure backend API with PASETO authentication and hierarchical role-based access control",
  "Deploy the complete system on cloud infrastructure (Vercel, Railway, Render) for production use",
];
objectives.forEach((obj, i) => {
  s.addText([
    { text: `${i + 1}.  `, options: { bold: true, fontSize: 19, color: LIGHT_BLUE } },
    { text: obj, options: { fontSize: 18, color: BLACK } },
  ], { x: 1.2, y: 1.5 + i * 1.05, w: 11, h: 0.95 });
});
addSlideNum(s, sn);

// ===== SLIDE 7: USE CASE DIAGRAM =====
sn++;
s = pptx.addSlide();
addHeader(s, "Use Case Overview");
// Add use case diagram image
s.addImage({ path: "C:\\Users\\umana\\Downloads\\usecase_diagram.png", x: 0.5, y: 1.3, w: 12.4, h: 5.2 });
addSlideNum(s, sn);

// ===== SLIDE 8: SYSTEM ARCHITECTURE =====
sn++;
s = pptx.addSlide();
addHeader(s, "System Architecture");
// Add architecture diagram image
s.addImage({ path: "C:\\Users\\umana\\Downloads\\system_architecture.png", x: 0.5, y: 1.3, w: 12.4, h: 5.2 });
addSlideNum(s, sn);

// ===== SLIDE 8: HARDWARE =====
sn++;
s = pptx.addSlide();
addHeader(s, "Hardware Implementation");
const hw = [
  ["ESP32 Microcontroller: ", "Central unit with WiFi, connects all sensors via SPI/I2C/UART"],
  ["MFRC522 RFID Reader: ", "Reads RFID cards/tags for contactless student identification"],
  ["R503 Fingerprint Sensor: ", "Biometric authentication to prevent proxy attendance"],
  ["16x2 I2C LCD Display: ", "Shows real-time attendance status and feedback messages"],
  ["WiFi Communication: ", "HTTP POST requests to backend server via REST API"],
  ["NTP Time Sync: ", "Ensures accurate time-stamping for attendance validation"],
];
hw.forEach((h, i) => {
  s.addText([
    { text: `•  ${h[0]}`, options: { bold: true, fontSize: 18, color: NAVY } },
    { text: h[1], options: { fontSize: 17, color: BLACK } },
  ], { x: 1.0, y: 1.5 + i * 0.85, w: 11.3, h: 0.75 });
});
s.addText("Flow:  Student → RFID/Fingerprint → ESP32 → HTTP POST → Backend Validation → LCD Feedback", {
  x: 1.0, y: 6.8, w: 11.3, h: 0.4, fontSize: 14, italic: true, color: LIGHT_BLUE,
});
addSlideNum(s, sn);

// ===== SLIDE 9: BACKEND =====
sn++;
s = pptx.addSlide();
addHeader(s, "Backend Architecture");
s.addText([
  { text: "Technology Stack\n\n", options: { fontSize: 20, bold: true, color: NAVY } },
  { text: "•  Language:  Go (Golang)\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Framework:  Gin Web Framework\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Database:  PostgreSQL with pgx/v5\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Query Generation:  sqlc (type-safe SQL)\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Authentication:  PASETO v4 tokens\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Password Hashing:  bcrypt\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Rate Limiting:  Per-endpoint controls", options: { fontSize: 17, color: BLACK } },
], { x: 0.8, y: 1.4, w: 5.8, h: 5.5 });

s.addText([
  { text: "Layered Design\n\n", options: { fontSize: 20, bold: true, color: NAVY } },
  { text: "•  HTTP Handler Layer (request routing)\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Service Layer (business logic)\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Repository Layer (database access)\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Middleware Layer (auth, CORS, rate limit)\n\n", options: { fontSize: 17, color: BLACK } },
  { text: "API Domains:\n", options: { fontSize: 17, bold: true, color: NAVY } },
  { text: "/auth  /attendance  /routines\n/users  /admin  /hardware", options: { fontSize: 16, color: LIGHT_BLUE } },
], { x: 6.8, y: 1.4, w: 5.8, h: 5.5 });
addSlideNum(s, sn);

// ===== SLIDE 10: FRONTEND =====
sn++;
s = pptx.addSlide();
addHeader(s, "Frontend Architecture");
s.addText([
  { text: "Technology Stack\n\n", options: { fontSize: 20, bold: true, color: NAVY } },
  { text: "•  Framework:  Next.js 16 (React)\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Language:  TypeScript\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Styling:  Tailwind CSS + shadcn/ui\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Validation:  Zod schema validation\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Auth:  Cookie-based PASETO tokens", options: { fontSize: 17, color: BLACK } },
], { x: 0.8, y: 1.4, w: 5.8, h: 4.5 });

s.addText([
  { text: "Key Features\n\n", options: { fontSize: 20, bold: true, color: NAVY } },
  { text: "•  Role-based routing (Student/Teacher/HOD/Admin/CR)\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Real-time attendance dashboards with stats\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Responsive design for desktop and mobile\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Attendance sheets with inline editing\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Routine viewer/editor with approval workflow\n", options: { fontSize: 17, color: BLACK } },
  { text: "•  Profile management with image uploads", options: { fontSize: 17, color: BLACK } },
], { x: 6.8, y: 1.4, w: 5.8, h: 4.5 });
addSlideNum(s, sn);

// ===== SLIDE 11: DATABASE =====
sn++;
s = pptx.addSlide();
addHeader(s, "Database Design");
s.addText("PostgreSQL Relational Database — Entity Relationship Diagram", {
  x: 0.8, y: 1.3, w: 11.7, h: 0.4, fontSize: 17, bold: true, color: NAVY, align: "center",
});
// Add ER diagram image
s.addImage({ path: "C:\\Users\\umana\\Downloads\\Er_diagram.png", x: 0.5, y: 1.8, w: 12.4, h: 4.8 });
addSlideNum(s, sn);

// ===== SLIDE 12: ATTENDANCE VALIDATION =====
sn++;
s = pptx.addSlide();
addHeader(s, "Attendance Validation Process");
const steps = [
  "Student scans RFID card or fingerprint on ESP32 device",
  "Backend verifies student identity via RFID code or fingerprint ID",
  "System confirms student is enrolled in current semester and subject",
  "Checks class routine for a valid scheduled session at current time",
  "Validates attendance is within the allowed time window (grace period)",
  "Prevents duplicate attendance for the same session",
  "Records attendance as Present / Late / Rejected",
  "Sends status response to ESP32 LCD display",
];
steps.forEach((step, i) => {
  s.addText([
    { text: `Step ${i + 1}:  `, options: { bold: true, fontSize: 18, color: LIGHT_BLUE } },
    { text: step, options: { fontSize: 17, color: BLACK } },
  ], { x: 1.0, y: 1.4 + i * 0.67, w: 11.3, h: 0.6 });
});
addSlideNum(s, sn);

// ===== SLIDE 13: ROLE-BASED ACCESS =====
sn++;
s = pptx.addSlide();
addHeader(s, "Role-Based Access Control");

const roleRows = [
  ["Admin", "5", "Full system access, manage all departments/users/subjects"],
  ["HOD", "4", "Department-level management, routines, teacher assignments"],
  ["DHOD", "4", "Deputy HOD, same level as HOD within department"],
  ["Teacher", "3", "View/mark attendance, manage own subjects, request changes"],
  ["CR / VCR", "2", "Approve routine slot proposals, manage class-level requests"],
  ["Student", "1", "View personal attendance, class routine, enroll fingerprint"],
];

s.addTable(
  [
    [
      { text: "Role", options: { bold: true, color: WHITE, fill: { color: NAVY }, fontSize: 15, align: "center" } },
      { text: "Level", options: { bold: true, color: WHITE, fill: { color: NAVY }, fontSize: 15, align: "center" } },
      { text: "Key Permissions", options: { bold: true, color: WHITE, fill: { color: NAVY }, fontSize: 15, align: "center" } },
    ],
    ...roleRows.map((r, i) => [
      { text: r[0], options: { fontSize: 14, color: BLACK, fill: { color: i % 2 === 0 ? "F0F4F8" : WHITE }, align: "center" } },
      { text: r[1], options: { fontSize: 14, color: BLACK, fill: { color: i % 2 === 0 ? "F0F4F8" : WHITE }, align: "center" } },
      { text: r[2], options: { fontSize: 14, color: BLACK, fill: { color: i % 2 === 0 ? "F0F4F8" : WHITE } } },
    ]),
  ],
  { x: 1.0, y: 1.4, w: 11.3, colW: [1.8, 1.2, 8.3], border: { color: "CCCCCC" } }
);

s.addText([
  { text: "Hierarchical Middleware: ", options: { bold: true, fontSize: 17, color: NAVY } },
  { text: "Higher roles inherit all permissions of lower roles\n", options: { fontSize: 16, color: BLACK } },
  { text: "PASETO token → Middleware validates role level → Access granted or 403 Forbidden", options: { fontSize: 15, color: GRAY } },
], { x: 1.0, y: 5.3, w: 11.3, h: 1.0 });
addSlideNum(s, sn);

// ===== SLIDE 14: DEPLOYMENT =====
sn++;
s = pptx.addSlide();
addHeader(s, "Deployment Architecture");
const deploy = [
  ["Frontend — Vercel", "Next.js app with automatic CI/CD from GitHub, global CDN", "EBF5FB"],
  ["Backend — Railway", "Go binary deployed via Dockerfile, auto-deploy on push", "F5F7FA"],
  ["Database — Render", "Managed PostgreSQL with SSL connections", "EBF5FB"],
  ["Email — Brevo", "Transactional email for OTP verification and password reset", "F5F7FA"],
  ["Images — Cloudinary", "Cloud storage for profile images with CDN delivery", "EBF5FB"],
  ["Hardware — ESP32", "Connects to production backend via HTTPS with device API key", "F5F7FA"],
];
deploy.forEach((d, i) => {
  s.addShape("roundRect", { x: 0.8, y: 1.4 + i * 0.9, w: 11.7, h: 0.75, fill: { color: d[2] }, rectRadius: 0.1 });
  s.addText([
    { text: `${d[0]}:  `, options: { bold: true, fontSize: 17, color: NAVY } },
    { text: d[1], options: { fontSize: 16, color: BLACK } },
  ], { x: 1.2, y: 1.4 + i * 0.9, w: 11, h: 0.75, valign: "middle" });
});
addSlideNum(s, sn);

// ===== SLIDE 15: TESTING RESULTS =====
sn++;
s = pptx.addSlide();
addHeader(s, "Testing & Results");

s.addText("RFID Attendance Testing", { x: 0.8, y: 1.3, w: 5.5, h: 0.5, fontSize: 20, bold: true, color: NAVY });
s.addText("•  Registered RFID cards successfully recorded\n•  Unregistered cards correctly blocked\n•  Instant dashboard reflection\n•  Time validation correctly applied\n•  LCD displayed status messages", {
  x: 0.8, y: 1.9, w: 5.5, h: 2.2, fontSize: 15, color: BLACK,
});

s.addText("Fingerprint Testing", { x: 7.0, y: 1.3, w: 5.5, h: 0.5, fontSize: 20, bold: true, color: NAVY });
s.addText("•  Enrollment and authentication successful\n•  Prevented impersonation/proxy attendance\n•  Status displayed on LCD\n•  Backend fingerprint ID validation\n•  Works alongside RFID as dual-factor", {
  x: 7.0, y: 1.9, w: 5.5, h: 2.2, fontSize: 15, color: BLACK,
});

s.addText("Attendance Validation Analysis", { x: 0.8, y: 4.3, w: 11.5, h: 0.5, fontSize: 20, bold: true, color: NAVY });
s.addText("•  Validates against: class routine, semester/program matching, classroom, and time window\n•  Late arrivals correctly classified  |  Out-of-schedule attempts rejected\n•  Duplicate attendance attempts for same session prevented\n•  Eliminates proxy attendance through hardware-based authentication", {
  x: 0.8, y: 4.9, w: 11.5, h: 2.0, fontSize: 15, color: BLACK,
});
addSlideNum(s, sn);

// ===== SLIDE 16: TEST TABLE =====
sn++;
s = pptx.addSlide();
addHeader(s, "System Testing Results");

const testRows = [
  ["RFID Attendance Scan", "Attendance recorded successfully", "Passed"],
  ["Fingerprint Verification", "User authenticated correctly", "Passed"],
  ["Routine Validation", "Invalid attendance rejected", "Passed"],
  ["Late Attendance Detection", "Attendance marked as late", "Passed"],
  ["Role-Based Access Control", "Unauthorized access restricted", "Passed"],
  ["Dashboard Loading", "Correct information displayed", "Passed"],
  ["API Communication", "Successful data transmission", "Passed"],
  ["Database Storage", "Attendance data stored correctly", "Passed"],
];

s.addTable(
  [
    [
      { text: "Test Case", options: { bold: true, color: WHITE, fill: { color: NAVY }, fontSize: 14, align: "center" } },
      { text: "Expected Result", options: { bold: true, color: WHITE, fill: { color: NAVY }, fontSize: 14, align: "center" } },
      { text: "Status", options: { bold: true, color: WHITE, fill: { color: NAVY }, fontSize: 14, align: "center" } },
    ],
    ...testRows.map((r, i) => [
      { text: r[0], options: { fontSize: 13, color: BLACK, fill: { color: i % 2 === 0 ? "F0F4F8" : WHITE } } },
      { text: r[1], options: { fontSize: 13, color: BLACK, fill: { color: i % 2 === 0 ? "F0F4F8" : WHITE } } },
      { text: r[2], options: { fontSize: 13, color: LIGHT_BLUE, bold: true, fill: { color: i % 2 === 0 ? "F0F4F8" : WHITE }, align: "center" } },
    ]),
  ],
  { x: 1.5, y: 1.4, w: 10.3, colW: [3.0, 4.8, 2.5], border: { color: "CCCCCC" } }
);

s.addShape("roundRect", { x: 3.0, y: 6.0, w: 7.3, h: 0.7, fill: { color: "EBF5FB" }, line: { color: LIGHT_BLUE }, rectRadius: 0.1 });
s.addText("All 8 test cases PASSED — System fully functional", {
  x: 3.0, y: 6.0, w: 7.3, h: 0.7, fontSize: 19, bold: true, color: LIGHT_BLUE, align: "center", valign: "middle",
});
addSlideNum(s, sn);

// ===== SLIDE 17: DASHBOARDS =====
sn++;
s = pptx.addSlide();
addHeader(s, "Dashboard Interfaces");
const dashboards = [
  ["Student Dashboard", "View attendance %, subjects, class routine, device setup (RFID/Fingerprint)"],
  ["Teacher Dashboard", "View assigned subjects, attendance sheets, mark/edit attendance, subject stats"],
  ["Administrator Dashboard", "Manage users/roles/subjects, assign teachers, view department overview"],
  ["HOD Dashboard", "Department-level stats, manage teachers/students, view subject attendance"],
  ["Routine Management", "Create/edit routines with approval workflow (Admin → Teacher → CR/VCR)"],
];
dashboards.forEach((d, i) => {
  s.addText([
    { text: `•  ${d[0]}`, options: { bold: true, fontSize: 19, color: NAVY } },
  ], { x: 1.0, y: 1.4 + i * 1.05, w: 11.3, h: 0.45 });
  s.addText(d[1], { x: 1.5, y: 1.85 + i * 1.05, w: 10.8, h: 0.5, fontSize: 16, color: GRAY });
});
addSlideNum(s, sn);

// ===== SLIDE 17: DATA FLOW =====
sn++;
s = pptx.addSlide();
addHeader(s, "System Data Flow");
// Add system block diagram image
s.addImage({ path: "C:\\Users\\umana\\Downloads\\system_block_diagram.png", x: 0.5, y: 1.3, w: 12.4, h: 5.2 });
addSlideNum(s, sn);

// ===== SLIDE 18: COMMUNICATION FLOWS =====
sn++;
s = pptx.addSlide();
addHeader(s, "System Communication Flows");

s.addText("1. Hardware → Backend", { x: 0.8, y: 1.3, w: 11.5, h: 0.5, fontSize: 19, bold: true, color: NAVY });
s.addText("ESP32 captures RFID/fingerprint → HTTP POST with device API key → Backend validates → Stores in DB → Returns status → LCD displays", {
  x: 1.2, y: 1.9, w: 11, h: 0.6, fontSize: 16, color: BLACK,
});

s.addText("2. Frontend → Backend", { x: 0.8, y: 2.8, w: 11.5, h: 0.5, fontSize: 19, bold: true, color: NAVY });
s.addText("User authenticates → PASETO token issued → API requests with Bearer token → Middleware validates role → Database query → JSON response", {
  x: 1.2, y: 3.4, w: 11, h: 0.6, fontSize: 16, color: BLACK,
});

s.addText("3. Backend → Database", { x: 0.8, y: 4.3, w: 11.5, h: 0.5, fontSize: 19, bold: true, color: NAVY });
s.addText("Connection pooling via pgx/v5 → Type-safe sqlc queries → Transactional attendance writes → Commit/Rollback → Return to pool", {
  x: 1.2, y: 4.9, w: 11, h: 0.6, fontSize: 16, color: BLACK,
});
addSlideNum(s, sn);

// ===== SLIDE 19: CHALLENGES =====
sn++;
s = pptx.addSlide();
addHeader(s, "Challenges Faced");
const challenges = [
  ["Hardware Integration: ", "Multiple sensors (RFID + Fingerprint + LCD) on single ESP32 with limited GPIO pins and power management"],
  ["Real-Time Validation: ", "Checking routine, enrollment, time window, and duplicates in a single fast API call"],
  ["Role Hierarchy: ", "Designing hierarchical RBAC (Admin > HOD > Teacher > CR > Student) across 80+ endpoints"],
  ["Clock Synchronization: ", "Keeping ESP32 time in sync with server via NTP for accurate time-stamping"],
  ["Multi-Platform Deployment: ", "Coordinating Vercel + Railway + Render with proper CORS, SSL, and environment config"],
];
challenges.forEach((c, i) => {
  s.addText([
    { text: `${i + 1}. ${c[0]}`, options: { bold: true, fontSize: 17, color: NAVY } },
    { text: c[1], options: { fontSize: 16, color: BLACK } },
  ], { x: 1.0, y: 1.4 + i * 1.05, w: 11.3, h: 0.9 });
});
addSlideNum(s, sn);

// ===== SLIDE 20: CONCLUSION =====
sn++;
s = pptx.addSlide();
addHeader(s, "Conclusion");
const conclusions = [
  "Successfully designed and developed TapTrack — a complete smart attendance management system integrating RFID, fingerprint, IoT, and web technologies",
  "Dual authentication (RFID + Fingerprint) effectively prevents proxy attendance and unauthorized marking",
  "Real-time attendance validation against class routines, semester enrollment, and time windows ensures data accuracy",
  "Role-based dashboards serve all stakeholders: Students, Teachers, HODs, CRs/VCRs, and Administrators",
  "Cloud deployment (Vercel + Railway + Render) provides reliable, scalable production infrastructure",
  "All 8 system test cases passed, demonstrating full functionality across hardware, software, and database",
];
conclusions.forEach((c, i) => {
  s.addText(`•  ${c}`, {
    x: 1.0, y: 1.4 + i * 0.9, w: 11.3, h: 0.85,
    fontSize: 18, color: BLACK,
  });
});
addSlideNum(s, sn);

// ===== SLIDE 21: FUTURE SCOPE =====
sn++;
s = pptx.addSlide();
addHeader(s, "Future Scope");
const future = [
  ["Mobile Application: ", "Native mobile apps for attendance monitoring and academic management"],
  ["Enhanced Device Security: ", "Secure hardware provisioning with encrypted communication and OTA updates"],
  ["Automated Testing: ", "Automated testing and monitoring systems for improved reliability"],
  ["Additional Biometrics: ", "Face recognition or iris scanning for enhanced multi-factor authentication"],
  ["Analytics Dashboard: ", "Advanced analytics with attendance trends, predictions, and automated alerts"],
  ["Multi-Campus Support: ", "Extend system to support multiple campuses with centralized management"],
];
future.forEach((f, i) => {
  s.addText([
    { text: `•  ${f[0]}`, options: { bold: true, fontSize: 18, color: NAVY } },
    { text: f[1], options: { fontSize: 17, color: BLACK } },
  ], { x: 1.0, y: 1.4 + i * 0.9, w: 11.3, h: 0.8 });
});
addSlideNum(s, sn);

// ===== SLIDE 22: REFERENCES =====
sn++;
s = pptx.addSlide();
addHeader(s, "References");
const refs = [
  '[1] Alnajjar et al., "Attendance system based on biometrics and RFID," 2019.',
  '[2] Baskaran & Karthi, "Attendance management system based on RFID and fingerprint reader," IRJCS, 2023.',
  '[3] Bhingarde et al., "RFID based automatic student attendance and parent SMS notification," IJSRST, 2018.',
  '[4] Dhanush et al., "Automated attendance system using RFID and IoT," J. of IoT in SMAC, 2025.',
  '[5] Goud et al., "Cloud-based smart attendance system: Design and architecture," IJLTEMAS, 2026.',
  '[6] Al-Naima et al., "A proposed RFID based student attendance system," IJCNT, 2015.',
  '[7] Oloniyo et al., "Multimodal attendance using RFID, face recognition, fingerprint," IJISRT, 2025.',
  '[8] Shukla et al., "RFID based attendance management system," IJECE, 2013.',
  '[9] Srividhyasaradha et al., "RFID and PIR sensor based automated attendance system," IJRTE.',
];
refs.forEach((r, i) => {
  s.addText(r, { x: 0.8, y: 1.3 + i * 0.58, w: 11.7, h: 0.52, fontSize: 13, color: BLACK });
});
addSlideNum(s, sn);

// ===== SLIDE 23: THANK YOU =====
sn++;
s = pptx.addSlide();
s.background = { color: NAVY };
s.addText("Thank You!", {
  x: 2, y: 1.8, w: 9.3, h: 1.2, fontSize: 48, bold: true, color: WHITE, align: "center",
});
s.addText("Questions & Discussion", {
  x: 2, y: 3.3, w: 9.3, h: 0.8, fontSize: 26, color: LIGHT_BLUE, align: "center",
});
s.addText([
  { text: "TapTrack: A Smart Tracking System\n", options: { fontSize: 17, color: "99AABB" } },
  { text: "Uma Nath Dhakal  |  Bishal Khanal  |  Mukesh Nath Timilsina  |  Puran Amgai\n", options: { fontSize: 15, color: "8899AA" } },
  { text: "Department of Electronics and Computer Engineering, Pashchimanchal Campus", options: { fontSize: 13, color: "778899" } },
], { x: 2, y: 4.8, w: 9.3, h: 1.5, align: "center" });
addSlideNum(s, sn);

// SAVE
const outPath = "C:\\Users\\umana\\OneDrive\\Desktop\\TapTrack_Final_Defence_Presentation.pptx";
pptx.writeFile({ fileName: outPath }).then(() => {
  console.log(`Saved: ${outPath}`);
  console.log(`Total slides: ${sn}`);
});
