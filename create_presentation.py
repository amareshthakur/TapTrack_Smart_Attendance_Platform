from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
import os

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)

# Colors matching mid-defence style
NAVY = RGBColor(0x1B, 0x2A, 0x4A)
HEADER_BLUE = RGBColor(0x6E, 0xB0, 0xDE)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
BLACK = RGBColor(0x00, 0x00, 0x00)
DARK_GRAY = RGBColor(0x33, 0x33, 0x33)
LIGHT_GRAY = RGBColor(0x66, 0x66, 0x66)
ACCENT_BLUE = RGBColor(0x2E, 0x86, 0xC1)
GREEN = RGBColor(0x27, 0xAE, 0x60)
RED = RGBColor(0xE7, 0x4C, 0x3C)

def add_header_bar(slide, title_text):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE,
        Inches(3.2), Inches(0.3), Inches(7), Inches(0.9)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = HEADER_BLUE
    shape.line.fill.background()
    tf = shape.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = title_text
    p.font.size = Pt(32)
    p.font.color.rgb = WHITE
    p.font.bold = True
    p.alignment = PP_ALIGN.CENTER

def add_slide_number(slide, num):
    txBox = slide.shapes.add_textbox(
        Inches(12.5), Inches(7.0), Inches(0.7), Inches(0.4)
    )
    tf = txBox.text_frame
    p = tf.paragraphs[0]
    p.text = str(num)
    p.font.size = Pt(12)
    p.font.color.rgb = LIGHT_GRAY
    p.alignment = PP_ALIGN.RIGHT

def add_body_text(slide, left, top, width, height, texts, font_size=18, bold_first=False, bullet=False):
    txBox = slide.shapes.add_textbox(
        Inches(left), Inches(top), Inches(width), Inches(height)
    )
    tf = txBox.text_frame
    tf.word_wrap = True
    for i, text in enumerate(texts):
        if i == 0:
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()
        if bullet:
            p.text = text
            p.level = 0
            p.space_before = Pt(6)
        else:
            p.text = text
        p.font.size = Pt(font_size)
        p.font.color.rgb = DARK_GRAY
        if bold_first and i == 0:
            p.font.bold = True
            p.font.color.rgb = BLACK
    return txBox

def add_bold_body(slide, left, top, width, height, items, font_size=18):
    txBox = slide.shapes.add_textbox(
        Inches(left), Inches(top), Inches(width), Inches(height)
    )
    tf = txBox.text_frame
    tf.word_wrap = True
    for i, (bold_text, normal_text) in enumerate(items):
        if i == 0:
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()
        run1 = p.add_run()
        run1.text = bold_text
        run1.font.size = Pt(font_size)
        run1.font.bold = True
        run1.font.color.rgb = BLACK
        if normal_text:
            run2 = p.add_run()
            run2.text = normal_text
            run2.font.size = Pt(font_size)
            run2.font.color.rgb = DARK_GRAY
        p.space_before = Pt(8)
    return txBox

def add_table(slide, left, top, width, height, headers, rows):
    table_shape = slide.shapes.add_table(
        len(rows) + 1, len(headers),
        Inches(left), Inches(top), Inches(width), Inches(height)
    )
    table = table_shape.table
    for i, h in enumerate(headers):
        cell = table.cell(0, i)
        cell.text = h
        for p in cell.text_frame.paragraphs:
            p.font.size = Pt(14)
            p.font.bold = True
            p.font.color.rgb = WHITE
            p.alignment = PP_ALIGN.CENTER
        cell.fill.solid()
        cell.fill.fore_color.rgb = NAVY
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            cell = table.cell(r + 1, c)
            cell.text = str(val)
            for p in cell.text_frame.paragraphs:
                p.font.size = Pt(13)
                p.font.color.rgb = DARK_GRAY
                p.alignment = PP_ALIGN.CENTER
            if r % 2 == 0:
                cell.fill.solid()
                cell.fill.fore_color.rgb = RGBColor(0xF0, 0xF4, 0xF8)
    return table_shape

slide_num = 0

# ============= SLIDE 1: TITLE =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
bg = slide.background
fill = bg.fill
fill.solid()
fill.fore_color.rgb = NAVY

# Title
txBox = slide.shapes.add_textbox(Inches(1.5), Inches(1.0), Inches(10.3), Inches(1.5))
tf = txBox.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
p.text = "TapTrack: A Smart Tracking System"
p.font.size = Pt(44)
p.font.bold = True
p.font.color.rgb = WHITE
p.alignment = PP_ALIGN.CENTER

# Subtitle
txBox = slide.shapes.add_textbox(Inches(1.5), Inches(2.5), Inches(10.3), Inches(0.8))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "RFID & Fingerprint Based Attendance Management System"
p.font.size = Pt(24)
p.font.color.rgb = HEADER_BLUE
p.alignment = PP_ALIGN.CENTER

# Final Defence label
txBox = slide.shapes.add_textbox(Inches(4.5), Inches(3.5), Inches(4.3), Inches(0.6))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "FINAL DEFENCE PRESENTATION"
p.font.size = Pt(20)
p.font.bold = True
p.font.color.rgb = RGBColor(0xFF, 0xD7, 0x00)
p.alignment = PP_ALIGN.CENTER

# University info
txBox = slide.shapes.add_textbox(Inches(2), Inches(4.3), Inches(9.3), Inches(1.5))
tf = txBox.text_frame
tf.word_wrap = True
lines = [
    "Department of Electronics and Computer Engineering",
    "Pashchimanchal Campus, Institute of Engineering",
    "Tribhuvan University",
    "Lamachaur, Pokhara"
]
for i, line in enumerate(lines):
    if i == 0:
        p = tf.paragraphs[0]
    else:
        p = tf.add_paragraph()
    p.text = line
    p.font.size = Pt(16)
    p.font.color.rgb = RGBColor(0xBB, 0xCC, 0xDD)
    p.alignment = PP_ALIGN.CENTER

# Date
txBox = slide.shapes.add_textbox(Inches(4.5), Inches(6.5), Inches(4.3), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "May 2026"
p.font.size = Pt(16)
p.font.color.rgb = RGBColor(0x99, 0xAA, 0xBB)
p.alignment = PP_ALIGN.CENTER

add_slide_number(slide, slide_num)

# ============= SLIDE 2: TEAM =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Project Team")

members = [
    ("Uma Nath Dhakal", "PAS078BEI023"),
    ("Bishal Khanal", "PAS078BEI010"),
    ("Mukesh Nath Timilsina", "PAS078BEI019"),
    ("Puran Amgai", "PAS078BEI026"),
]

txBox = slide.shapes.add_textbox(Inches(1.5), Inches(1.6), Inches(5), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Team Members"
p.font.size = Pt(24)
p.font.bold = True
p.font.color.rgb = NAVY

for i, (name, roll) in enumerate(members):
    y = 2.3 + i * 0.7
    txBox = slide.shapes.add_textbox(Inches(1.8), Inches(y), Inches(5), Inches(0.6))
    tf = txBox.text_frame
    p = tf.paragraphs[0]
    run = p.add_run()
    run.text = f"{i+1}. {name}"
    run.font.size = Pt(20)
    run.font.bold = True
    run.font.color.rgb = DARK_GRAY
    run2 = p.add_run()
    run2.text = f"  ({roll})"
    run2.font.size = Pt(18)
    run2.font.color.rgb = LIGHT_GRAY

# Supervisor
txBox = slide.shapes.add_textbox(Inches(7.5), Inches(2.0), Inches(5), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Supervisor"
p.font.size = Pt(24)
p.font.bold = True
p.font.color.rgb = NAVY

txBox = slide.shapes.add_textbox(Inches(7.8), Inches(2.7), Inches(5), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Er. Manoj Ghimire"
p.font.size = Pt(22)
p.font.color.rgb = DARK_GRAY

# Department
txBox = slide.shapes.add_textbox(Inches(7.5), Inches(3.8), Inches(5), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Department"
p.font.size = Pt(24)
p.font.bold = True
p.font.color.rgb = NAVY

txBox = slide.shapes.add_textbox(Inches(7.8), Inches(4.5), Inches(5), Inches(1.2))
tf = txBox.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
p.text = "Electronics and Computer Engineering"
p.font.size = Pt(18)
p.font.color.rgb = DARK_GRAY
p2 = tf.add_paragraph()
p2.text = "Pashchimanchal Campus, IOE, TU"
p2.font.size = Pt(16)
p2.font.color.rgb = LIGHT_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 3: OUTLINE =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Presentation Outline")

outline_items = [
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
]

for i, item in enumerate(outline_items):
    col = 0 if i < 6 else 1
    row = i if i < 6 else i - 6
    x = 1.5 + col * 5.5
    y = 1.7 + row * 0.85
    txBox = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(5), Inches(0.7))
    tf = txBox.text_frame
    p = tf.paragraphs[0]
    p.text = item
    p.font.size = Pt(20)
    p.font.color.rgb = DARK_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 4: INTRODUCTION =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Introduction")

add_body_text(slide, 1.2, 1.6, 11, 5.5, [
    "Traditional attendance systems in educational institutions rely on manual roll calls",
    "or basic sign-in sheets, which are time-consuming, error-prone, and vulnerable to",
    "proxy attendance.\n",
    "TapTrack is a smart attendance management system that integrates:",
    "",
    "  •  RFID card reader (MFRC522) for contactless identification",
    "  •  Fingerprint sensor (R503) for biometric verification",
    "  •  ESP32 microcontroller for IoT connectivity via WiFi",
    "  •  Web-based academic management platform for all stakeholders",
    "",
    "The system automates attendance recording, validates entries against class schedules,",
    "and provides real-time dashboards for students, teachers, HODs, and administrators.",
], font_size=19)

add_slide_number(slide, slide_num)

# ============= SLIDE 5: PROBLEM STATEMENT =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Problem Statement")

problems = [
    ("•  Manual Attendance: ", "Time-consuming roll calls waste valuable class time"),
    ("•  Proxy Attendance: ", "Students can sign in for absent peers with no verification"),
    ("•  Data Inaccuracy: ", "Paper-based records are prone to errors and hard to analyze"),
    ("•  No Real-Time Tracking: ", "Teachers and administrators lack instant attendance visibility"),
    ("•  Fragmented Systems: ", "Separate tools for attendance, routines, and management create inefficiency"),
    ("•  No Validation: ", "Existing systems don't verify if attendance matches the scheduled class/time"),
]

add_bold_body(slide, 1.2, 1.6, 11, 5.5, problems, font_size=20)

add_slide_number(slide, slide_num)

# ============= SLIDE 6: OBJECTIVES =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Objectives")

objectives = [
    "1.  Design and develop an IoT-based attendance system using RFID and fingerprint sensors",
    "     integrated with an ESP32 microcontroller",
    "",
    "2.  Build a web-based academic management platform with role-based dashboards",
    "     for students, teachers, HODs, CRs/VCRs, and administrators",
    "",
    "3.  Implement real-time attendance validation against class routines, semester",
    "     enrollment, and scheduled time windows",
    "",
    "4.  Develop a secure backend API with PASETO authentication and hierarchical",
    "     role-based access control",
    "",
    "5.  Deploy the complete system on cloud infrastructure (Vercel, Railway, Render)",
    "     for production use",
]

add_body_text(slide, 1.2, 1.5, 11, 5.5, objectives, font_size=19)

add_slide_number(slide, slide_num)

# ============= SLIDE 7: SYSTEM ARCHITECTURE =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "System Architecture")

# Three-tier description
txBox = slide.shapes.add_textbox(Inches(0.8), Inches(1.5), Inches(11.7), Inches(0.6))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Three-Tier Architecture: Presentation Layer  |  Business Logic Layer  |  Data Persistence Layer"
p.font.size = Pt(18)
p.font.bold = True
p.font.color.rgb = ACCENT_BLUE
p.alignment = PP_ALIGN.CENTER

# Hardware Layer Box
shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(2.4), Inches(3.5), Inches(4.2))
shape.fill.solid()
shape.fill.fore_color.rgb = RGBColor(0xEB, 0xF5, 0xFB)
shape.line.color.rgb = ACCENT_BLUE
tf = shape.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
p.text = "Hardware Layer (ESP32)"
p.font.size = Pt(18)
p.font.bold = True
p.font.color.rgb = NAVY
p.alignment = PP_ALIGN.CENTER
for item in ["\n• MFRC522 RFID Reader", "• R503 Fingerprint Sensor", "• 16x2 I2C LCD Display", "• WiFi HTTP Communication", "• Device API Key Auth", "• NTP Time Sync"]:
    p2 = tf.add_paragraph()
    p2.text = item
    p2.font.size = Pt(15)
    p2.font.color.rgb = DARK_GRAY

# Backend Box
shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(4.9), Inches(2.4), Inches(3.5), Inches(4.2))
shape.fill.solid()
shape.fill.fore_color.rgb = RGBColor(0xFD, 0xED, 0xEC)
shape.line.color.rgb = RGBColor(0xE7, 0x4C, 0x3C)
tf = shape.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
p.text = "Backend (Go + Gin)"
p.font.size = Pt(18)
p.font.bold = True
p.font.color.rgb = NAVY
p.alignment = PP_ALIGN.CENTER
for item in ["\n• RESTful API Server", "• PASETO v4 Authentication", "• Role-Based Middleware", "• Attendance Validation", "• Routine Management", "• PostgreSQL + pgx/v5"]:
    p2 = tf.add_paragraph()
    p2.text = item
    p2.font.size = Pt(15)
    p2.font.color.rgb = DARK_GRAY

# Frontend Box
shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(9.0), Inches(2.4), Inches(3.5), Inches(4.2))
shape.fill.solid()
shape.fill.fore_color.rgb = RGBColor(0xEA, 0xFA, 0xEA)
shape.line.color.rgb = GREEN
tf = shape.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
p.text = "Frontend (Next.js)"
p.font.size = Pt(18)
p.font.bold = True
p.font.color.rgb = NAVY
p.alignment = PP_ALIGN.CENTER
for item in ["\n• React + TypeScript", "• Tailwind CSS + shadcn/ui", "• Role-Based Dashboards", "• Attendance Visualization", "• Routine Management UI", "• Responsive Design"]:
    p2 = tf.add_paragraph()
    p2.text = item
    p2.font.size = Pt(15)
    p2.font.color.rgb = DARK_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 8: HARDWARE DESIGN =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Hardware Implementation")

hw_items = [
    ("ESP32 Microcontroller", "Central processing unit with WiFi, connects all sensors"),
    ("MFRC522 RFID Reader", "Reads RFID cards/tags for contactless student identification"),
    ("R503 Fingerprint Sensor", "Biometric authentication to prevent proxy attendance"),
    ("16x2 I2C LCD Display", "Shows real-time attendance status and feedback messages"),
    ("WiFi Communication", "HTTP POST requests to backend server via REST API"),
    ("NTP Time Sync", "Ensures accurate time-stamping for attendance validation"),
]

for i, (title, desc) in enumerate(hw_items):
    y = 1.5 + i * 0.9
    txBox = slide.shapes.add_textbox(Inches(1.2), Inches(y), Inches(11), Inches(0.8))
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    run1 = p.add_run()
    run1.text = f"•  {title}: "
    run1.font.size = Pt(19)
    run1.font.bold = True
    run1.font.color.rgb = NAVY
    run2 = p.add_run()
    run2.text = desc
    run2.font.size = Pt(18)
    run2.font.color.rgb = DARK_GRAY

# Communication flow
txBox = slide.shapes.add_textbox(Inches(1.2), Inches(6.8), Inches(11), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Flow: Student scans RFID/Fingerprint → ESP32 captures data → HTTP POST to backend → Validation → LCD feedback"
p.font.size = Pt(15)
p.font.italic = True
p.font.color.rgb = ACCENT_BLUE

add_slide_number(slide, slide_num)

# ============= SLIDE 9: BACKEND ARCHITECTURE =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Backend Architecture")

add_bold_body(slide, 1.2, 1.5, 5.5, 5.5, [
    ("Technology Stack", ""),
    ("•  Language: ", "Go (Golang)"),
    ("•  Framework: ", "Gin Web Framework"),
    ("•  Database: ", "PostgreSQL with pgx/v5"),
    ("•  Query Gen: ", "sqlc (type-safe SQL)"),
    ("•  Auth: ", "PASETO v4 tokens"),
    ("•  Password: ", "bcrypt hashing"),
], font_size=18)

add_bold_body(slide, 7.0, 1.5, 5.5, 5.5, [
    ("Layered Design", ""),
    ("•  HTTP Handler Layer: ", "Request routing"),
    ("•  Service Layer: ", "Business logic"),
    ("•  Repository Layer: ", "Database access"),
    ("•  Middleware Layer: ", "Auth, CORS, rate limiting"),
    ("", ""),
    ("API Domains: ", "/auth, /attendance, /routines, /users, /admin, /hardware"),
], font_size=18)

add_slide_number(slide, slide_num)

# ============= SLIDE 10: FRONTEND ARCHITECTURE =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Frontend Architecture")

add_bold_body(slide, 1.2, 1.5, 5.5, 5.5, [
    ("Technology Stack", ""),
    ("•  Framework: ", "Next.js 16 (React)"),
    ("•  Language: ", "TypeScript"),
    ("•  Styling: ", "Tailwind CSS + shadcn/ui"),
    ("•  Validation: ", "Zod schema validation"),
    ("•  State: ", "React hooks + cookie-based auth"),
], font_size=18)

add_bold_body(slide, 7.0, 1.5, 5.5, 5.5, [
    ("Key Features", ""),
    ("•  Role-based routing ", "(Student/Teacher/HOD/Admin/CR)"),
    ("•  Real-time dashboards ", "with attendance stats"),
    ("•  Responsive design ", "for desktop and mobile"),
    ("•  Attendance sheets ", "with inline editing"),
    ("•  Routine viewer/editor ", "with approval workflow"),
    ("•  Profile management ", "with image uploads"),
], font_size=18)

add_slide_number(slide, slide_num)

# ============= SLIDE 11: DATABASE DESIGN =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Database Design")

txBox = slide.shapes.add_textbox(Inches(1.0), Inches(1.5), Inches(11.3), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "PostgreSQL Relational Database with Normalized Schema"
p.font.size = Pt(20)
p.font.bold = True
p.font.color.rgb = NAVY
p.alignment = PP_ALIGN.CENTER

# Table categories
categories = [
    ("Academic Structure", ["Programs", "Semesters", "Departments", "Subjects", "Classrooms"]),
    ("User & Enrollment", ["Users", "Student Profiles", "Teacher Profiles", "Student Subject Mapping"]),
    ("Routine & Schedule", ["Routines", "Routine Slots", "Semester Subjects"]),
    ("Attendance", ["Attendance Records", "Attendance Sessions"]),
]

for i, (cat_name, tables) in enumerate(categories):
    col = i % 2
    row = i // 2
    x = 1.0 + col * 6.2
    y = 2.3 + row * 2.4

    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(5.5), Inches(2.0))
    shape.fill.solid()
    shape.fill.fore_color.rgb = RGBColor(0xF8, 0xF9, 0xFA)
    shape.line.color.rgb = ACCENT_BLUE
    tf = shape.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = cat_name
    p.font.size = Pt(17)
    p.font.bold = True
    p.font.color.rgb = ACCENT_BLUE
    p.alignment = PP_ALIGN.CENTER
    for t in tables:
        p2 = tf.add_paragraph()
        p2.text = f"• {t}"
        p2.font.size = Pt(14)
        p2.font.color.rgb = DARK_GRAY

# Indexing note
txBox = slide.shapes.add_textbox(Inches(1.0), Inches(7.0), Inches(11), Inches(0.4))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Indexed on: student_id, attendance_datetime, routine_slot_id, classroom_id for optimized queries"
p.font.size = Pt(14)
p.font.italic = True
p.font.color.rgb = LIGHT_GRAY
p.alignment = PP_ALIGN.CENTER

add_slide_number(slide, slide_num)

# ============= SLIDE 12: ATTENDANCE VALIDATION =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Attendance Validation Process")

steps = [
    ("Step 1:", " Student scans RFID card or fingerprint on ESP32 device"),
    ("Step 2:", " Backend verifies student identity via RFID code or fingerprint ID"),
    ("Step 3:", " System confirms student is enrolled in current semester and subject"),
    ("Step 4:", " Checks class routine for a valid scheduled session at current time"),
    ("Step 5:", " Validates attendance is within the allowed time window (grace period)"),
    ("Step 6:", " Prevents duplicate attendance for the same session"),
    ("Step 7:", " Records attendance as Present / Late / Rejected"),
    ("Step 8:", " Sends status response to ESP32 LCD display"),
]

for i, (step, desc) in enumerate(steps):
    y = 1.5 + i * 0.7
    txBox = slide.shapes.add_textbox(Inches(1.2), Inches(y), Inches(11), Inches(0.6))
    tf = txBox.text_frame
    p = tf.paragraphs[0]
    run1 = p.add_run()
    run1.text = step
    run1.font.size = Pt(19)
    run1.font.bold = True
    run1.font.color.rgb = ACCENT_BLUE
    run2 = p.add_run()
    run2.text = desc
    run2.font.size = Pt(18)
    run2.font.color.rgb = DARK_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 13: ROLE-BASED ACCESS CONTROL =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Role-Based Access Control")

roles_table_headers = ["Role", "Level", "Key Permissions"]
roles_table_rows = [
    ["Admin", "5", "Full system access, manage all departments/users/subjects"],
    ["HOD", "4", "Department-level management, routines, teacher assignments"],
    ["DHOD", "4", "Deputy HOD, same level as HOD within department"],
    ["Teacher", "3", "View/mark attendance, manage own subjects, request routine changes"],
    ["CR / VCR", "2", "Approve routine slot proposals, manage class-level requests"],
    ["Student", "1", "View personal attendance, class routine, enroll fingerprint"],
]

add_table(slide, 1.0, 1.5, 11.3, 3.5, roles_table_headers, roles_table_rows)

txBox = slide.shapes.add_textbox(Inches(1.0), Inches(5.5), Inches(11.3), Inches(1.5))
tf = txBox.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
p.text = "Hierarchical Middleware: Higher roles inherit all permissions of lower roles"
p.font.size = Pt(18)
p.font.bold = True
p.font.color.rgb = NAVY
p2 = tf.add_paragraph()
p2.text = "PASETO tokens carry user role → Middleware validates role level → Access granted or 403 Forbidden"
p2.font.size = Pt(16)
p2.font.color.rgb = DARK_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 14: DEPLOYMENT =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Deployment Architecture")

deploy_items = [
    ("Frontend — Vercel", "Next.js app with automatic CI/CD from GitHub, global CDN"),
    ("Backend — Railway", "Go binary deployed via Dockerfile, auto-deploy on push"),
    ("Database — Render", "Managed PostgreSQL with SSL connections"),
    ("Email — Brevo", "Transactional email for OTP verification and password reset"),
    ("Images — Cloudinary", "Cloud storage for profile images with CDN delivery"),
    ("Hardware — ESP32", "Connects to production backend via HTTPS with device API key"),
]

for i, (title, desc) in enumerate(deploy_items):
    y = 1.5 + i * 0.9
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1.0), Inches(y), Inches(11.3), Inches(0.75))
    shape.fill.solid()
    colors = [
        RGBColor(0xEB, 0xF5, 0xFB), RGBColor(0xFD, 0xED, 0xEC),
        RGBColor(0xEA, 0xFA, 0xEA), RGBColor(0xFE, 0xF9, 0xE7),
        RGBColor(0xF4, 0xEC, 0xF7), RGBColor(0xEB, 0xF5, 0xFB),
    ]
    shape.fill.fore_color.rgb = colors[i]
    shape.line.fill.background()
    tf = shape.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.2)
    p = tf.paragraphs[0]
    run1 = p.add_run()
    run1.text = f"{title}:  "
    run1.font.size = Pt(18)
    run1.font.bold = True
    run1.font.color.rgb = NAVY
    run2 = p.add_run()
    run2.text = desc
    run2.font.size = Pt(17)
    run2.font.color.rgb = DARK_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 15: TESTING - RFID & FINGERPRINT =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Testing & Results")

txBox = slide.shapes.add_textbox(Inches(1.0), Inches(1.5), Inches(5.5), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "RFID Attendance Testing"
p.font.size = Pt(22)
p.font.bold = True
p.font.color.rgb = NAVY

add_body_text(slide, 1.0, 2.2, 5.5, 2.5, [
    "•  Registered RFID cards successfully recorded attendance",
    "•  Unregistered cards were correctly blocked",
    "•  Attendance reflected instantly on dashboards",
    "•  Time validation correctly applied",
    "•  LCD displayed appropriate status messages",
], font_size=16)

txBox = slide.shapes.add_textbox(Inches(7.0), Inches(1.5), Inches(5.5), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Fingerprint Testing"
p.font.size = Pt(22)
p.font.bold = True
p.font.color.rgb = NAVY

add_body_text(slide, 7.0, 2.2, 5.5, 2.5, [
    "•  Fingerprint enrollment and authentication successful",
    "•  Prevented impersonation and proxy attendance",
    "•  Status and confirmation displayed on LCD",
    "•  Backend validated fingerprint ID correctly",
    "•  Works alongside RFID as dual-factor option",
], font_size=16)

txBox = slide.shapes.add_textbox(Inches(1.0), Inches(4.8), Inches(11.3), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Attendance Validation Analysis"
p.font.size = Pt(22)
p.font.bold = True
p.font.color.rgb = NAVY

add_body_text(slide, 1.0, 5.5, 11.3, 1.8, [
    "•  Validates against: class routine, semester/program matching, classroom, and time window",
    "•  Late arrivals correctly classified | Out-of-schedule attempts rejected",
    "•  Duplicate attendance attempts for same session prevented",
    "•  Eliminates proxy attendance through hardware-based authentication",
], font_size=16)

add_slide_number(slide, slide_num)

# ============= SLIDE 16: SYSTEM TEST RESULTS TABLE =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "System Testing Results")

test_headers = ["Test Case", "Expected Result", "Status"]
test_rows = [
    ["RFID Attendance Scan", "Attendance recorded successfully", "Passed"],
    ["Fingerprint Verification", "User authenticated correctly", "Passed"],
    ["Routine Validation", "Invalid attendance rejected", "Passed"],
    ["Late Attendance Detection", "Attendance marked as late", "Passed"],
    ["Role-Based Access Control", "Unauthorized access restricted", "Passed"],
    ["Dashboard Loading", "Correct information displayed", "Passed"],
    ["API Communication", "Successful data transmission", "Passed"],
    ["Database Storage", "Attendance data stored correctly", "Passed"],
]

add_table(slide, 1.5, 1.5, 10.3, 4.5, test_headers, test_rows)

# Summary box
shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(3.0), Inches(6.3), Inches(7.3), Inches(0.8))
shape.fill.solid()
shape.fill.fore_color.rgb = RGBColor(0xEA, 0xFA, 0xEA)
shape.line.color.rgb = GREEN
tf = shape.text_frame
p = tf.paragraphs[0]
p.text = "All 8 test cases PASSED — System fully functional and validated"
p.font.size = Pt(20)
p.font.bold = True
p.font.color.rgb = GREEN
p.alignment = PP_ALIGN.CENTER

add_slide_number(slide, slide_num)

# ============= SLIDE 17: DASHBOARD SCREENSHOTS =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Dashboard Interfaces")

dashboards = [
    ("Student Dashboard", "View attendance %, subjects, class routine, device setup (RFID/Fingerprint)"),
    ("Teacher Dashboard", "View assigned subjects, attendance sheets, mark/edit attendance, subject stats"),
    ("Administrator Dashboard", "Manage users/roles/subjects, assign teachers, view department overview"),
    ("HOD Dashboard", "Department-level stats, manage teachers/students, view subject attendance"),
    ("Routine Management", "Create/edit routines with approval workflow (Admin → Teacher → CR/VCR)"),
]

for i, (title, desc) in enumerate(dashboards):
    y = 1.5 + i * 1.1
    txBox = slide.shapes.add_textbox(Inches(1.2), Inches(y), Inches(11), Inches(1.0))
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    run1 = p.add_run()
    run1.text = f"•  {title}"
    run1.font.size = Pt(20)
    run1.font.bold = True
    run1.font.color.rgb = NAVY
    p2 = tf.add_paragraph()
    p2.text = f"     {desc}"
    p2.font.size = Pt(17)
    p2.font.color.rgb = DARK_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 18: COMMUNICATION FLOWS =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "System Communication Flows")

# Hardware to Backend
txBox = slide.shapes.add_textbox(Inches(0.8), Inches(1.5), Inches(11.5), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "1. Hardware → Backend Communication"
p.font.size = Pt(20)
p.font.bold = True
p.font.color.rgb = NAVY

add_body_text(slide, 1.2, 2.1, 11, 1.5, [
    "ESP32 captures RFID/fingerprint → HTTP POST with device API key → Backend validates → Stores in DB → Returns status → LCD displays",
], font_size=16)

# Frontend to Backend
txBox = slide.shapes.add_textbox(Inches(0.8), Inches(3.2), Inches(11.5), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "2. Frontend → Backend Communication"
p.font.size = Pt(20)
p.font.bold = True
p.font.color.rgb = NAVY

add_body_text(slide, 1.2, 3.8, 11, 1.5, [
    "User authenticates → PASETO token issued → API requests with Bearer token → Middleware validates role → Database query → JSON response",
], font_size=16)

# Backend to Database
txBox = slide.shapes.add_textbox(Inches(0.8), Inches(4.9), Inches(11.5), Inches(0.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "3. Backend → Database Communication"
p.font.size = Pt(20)
p.font.bold = True
p.font.color.rgb = NAVY

add_body_text(slide, 1.2, 5.5, 11, 1.5, [
    "Connection pooling via pgx/v5 → Execute type-safe sqlc queries → Transactional attendance writes → Commit/Rollback → Return connection to pool",
], font_size=16)

add_slide_number(slide, slide_num)

# ============= SLIDE 19: CHALLENGES FACED =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Challenges Faced")

challenges = [
    ("1. Hardware Integration", "Connecting multiple sensors (RFID + Fingerprint + LCD) to a single ESP32 with limited GPIO pins and ensuring stable WiFi communication required careful pin mapping and power management."),
    ("2. Real-Time Validation", "Implementing attendance validation that checks routine schedules, semester enrollment, time windows, and duplicate detection in a single API call while maintaining fast response times."),
    ("3. Role Hierarchy", "Designing a hierarchical role-based access system (Admin > HOD > Teacher > CR/VCR > Student) that works consistently across 80+ API endpoints with proper middleware chaining."),
    ("4. Clock Synchronization", "Ensuring the ESP32 device time stays in sync with the server for accurate attendance time-stamping using NTP, handling timezone differences between device and server."),
    ("5. Deployment", "Coordinating deployment across three platforms (Vercel, Railway, Render) with proper CORS, SSL, and environment configuration for seamless production operation."),
]

for i, (title, desc) in enumerate(challenges):
    y = 1.4 + i * 1.15
    txBox = slide.shapes.add_textbox(Inches(1.0), Inches(y), Inches(11.3), Inches(1.1))
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    run1 = p.add_run()
    run1.text = title + ": "
    run1.font.size = Pt(17)
    run1.font.bold = True
    run1.font.color.rgb = NAVY
    run2 = p.add_run()
    run2.text = desc
    run2.font.size = Pt(15)
    run2.font.color.rgb = DARK_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 20: CONCLUSION =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Conclusion")

add_body_text(slide, 1.2, 1.5, 11, 6, [
    "•  Successfully designed and developed TapTrack — a complete smart attendance",
    "   management system integrating RFID, fingerprint, IoT, and web technologies",
    "",
    "•  Dual authentication (RFID + Fingerprint) effectively prevents proxy attendance",
    "   and unauthorized marking",
    "",
    "•  Real-time attendance validation against class routines, semester enrollment,",
    "   and time windows ensures data accuracy and integrity",
    "",
    "•  Role-based dashboards serve all stakeholders: Students, Teachers, HODs,",
    "   CRs/VCRs, and Administrators with appropriate access levels",
    "",
    "•  Cloud deployment (Vercel + Railway + Render) provides reliable, scalable",
    "   production infrastructure with automated CI/CD",
    "",
    "•  All 8 system test cases passed, demonstrating full functionality across",
    "   hardware, software, authentication, and database components",
], font_size=19)

add_slide_number(slide, slide_num)

# ============= SLIDE 21: FUTURE SCOPE =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "Future Scope")

future_items = [
    ("Mobile Application", "Develop native mobile apps for attendance monitoring and academic management on the go"),
    ("Enhanced Device Security", "Implement secure hardware provisioning with encrypted device communication and OTA firmware updates"),
    ("Automated Testing", "Deploy automated testing and monitoring systems for improved reliability and CI/CD coverage"),
    ("Additional Biometrics", "Integrate face recognition or iris scanning for enhanced multi-factor authentication"),
    ("Analytics Dashboard", "Advanced analytics with attendance trends, predictions, and automated alerting for low attendance"),
    ("Multi-Campus Support", "Extend the system to support multiple campuses and institutions with centralized management"),
]

for i, (title, desc) in enumerate(future_items):
    y = 1.5 + i * 0.95
    txBox = slide.shapes.add_textbox(Inches(1.2), Inches(y), Inches(11), Inches(0.9))
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    run1 = p.add_run()
    run1.text = f"•  {title}:  "
    run1.font.size = Pt(19)
    run1.font.bold = True
    run1.font.color.rgb = NAVY
    run2 = p.add_run()
    run2.text = desc
    run2.font.size = Pt(17)
    run2.font.color.rgb = DARK_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 22: REFERENCES =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_header_bar(slide, "References")

refs = [
    "[1] Alnajjar et al., \"Attendance system based on biometrics and RFID,\" 2019.",
    "[2] Baskaran & Karthi, \"Attendance management system based on RFID and fingerprint reader,\" IRJCS, 2023.",
    "[3] Bhingarde et al., \"RFID based automatic student attendance and parent SMS notification,\" IJSRST, 2018.",
    "[4] Dhanush et al., \"Automated attendance system using RFID and IoT,\" J. of IoT in SMAC, 2025.",
    "[5] Goud et al., \"Cloud-based smart attendance system: Design, implementation, and architecture,\" IJLTEMAS, 2026.",
    "[6] Al-Naima et al., \"A proposed RFID based student attendance system,\" IJCNT, 2015.",
    "[7] Oloniyo et al., \"Multimodal attendance using RFID, face recognition, fingerprint,\" IJISRT, 2025.",
    "[8] Shukla et al., \"RFID based attendance management system,\" IJECE, 2013.",
    "[9] Srividhyasaradha et al., \"RFID and PIR sensor based automated attendance,\" IJRTE.",
]

for i, ref in enumerate(refs):
    y = 1.4 + i * 0.6
    txBox = slide.shapes.add_textbox(Inches(1.0), Inches(y), Inches(11.3), Inches(0.55))
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = ref
    p.font.size = Pt(14)
    p.font.color.rgb = DARK_GRAY

add_slide_number(slide, slide_num)

# ============= SLIDE 23: THANK YOU =============
slide_num += 1
slide = prs.slides.add_slide(prs.slide_layouts[6])
bg = slide.background
fill = bg.fill
fill.solid()
fill.fore_color.rgb = NAVY

txBox = slide.shapes.add_textbox(Inches(2), Inches(2.0), Inches(9.3), Inches(1.5))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Thank You!"
p.font.size = Pt(54)
p.font.bold = True
p.font.color.rgb = WHITE
p.alignment = PP_ALIGN.CENTER

txBox = slide.shapes.add_textbox(Inches(2), Inches(3.8), Inches(9.3), Inches(0.8))
tf = txBox.text_frame
p = tf.paragraphs[0]
p.text = "Questions & Discussion"
p.font.size = Pt(28)
p.font.color.rgb = HEADER_BLUE
p.alignment = PP_ALIGN.CENTER

txBox = slide.shapes.add_textbox(Inches(2), Inches(5.2), Inches(9.3), Inches(1.5))
tf = txBox.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
p.text = "TapTrack: A Smart Tracking System"
p.font.size = Pt(18)
p.font.color.rgb = RGBColor(0x99, 0xAA, 0xBB)
p.alignment = PP_ALIGN.CENTER
p2 = tf.add_paragraph()
p2.text = "Uma Nath Dhakal  |  Bishal Khanal  |  Mukesh Nath Timilsina  |  Puran Amgai"
p2.font.size = Pt(16)
p2.font.color.rgb = RGBColor(0x88, 0x99, 0xAA)
p2.alignment = PP_ALIGN.CENTER
p3 = tf.add_paragraph()
p3.text = "Department of Electronics and Computer Engineering, Pashchimanchal Campus"
p3.font.size = Pt(14)
p3.font.color.rgb = RGBColor(0x77, 0x88, 0x99)
p3.alignment = PP_ALIGN.CENTER

add_slide_number(slide, slide_num)

# Save
output_path = r"C:\Users\umana\OneDrive\Desktop\TapTrack_Final_Defence_Presentation.pptx"
prs.save(output_path)
print(f"Presentation saved to: {output_path}")
print(f"Total slides: {slide_num}")
