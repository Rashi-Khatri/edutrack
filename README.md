# EduTrack - Production-Ready Multi-Tenant Student Management System

A high-performance, white-labeled, multi-tenant Student Management System built with **FastAPI (Python 3.13)**, **PostgreSQL/Async SQLAlchemy 2.0**, and **React 18 + Vite + Tailwind CSS + Recharts**.

---

## 🎨 Visual Design & UI Layout (Matching SchoolHub Style)

The frontend is located in [/frontend](file:///D:/EduTrack/frontend) and features:
- **Top-Left Brand Slot (White-Label)**: Dynamically displays the authenticated institute's logo and name (e.g., *Apex Institute of Science & Technology*) fetched from `/auth/me` instead of a static brand name.
- **Top Row Pastel KPI Cards**: Exactly 3 pastel cards (the 4th 'Awards' card was removed as requested):
  - **Students**: Soft Pastel Purple (`#D9D6FE`) with positive growth pill badge (`+15%`)
  - **Teachers**: Soft Pastel Yellow (`#FDE68A`) with trend badge (`+3%`)
  - **Average Attendance**: Soft Pastel Sky Blue (`#BAE6FD`) with attendance percentage (`98.2%`)
- **Visual Analytics Grid**:
  - **Students Ratio**: Circular radial gauge displaying Boys (47%) vs Girls (53%) with center avatar.
  - **Weekly Attendance**: Double rounded bar chart with Yellow (`#FDE68A`) for Present and Sky Blue (`#BAE6FD`) for Absent across weekdays.
- **Sidebar Navigation**:
  - Kept: `Dashboard`, `Teachers`, `Students`, `Chapter Tests / Marks`, `Attendance`, `Notice`, and `Profile`.
  - Excluded: *Finance*, *Calendar*, *Library*, *Message* (omitted per user instructions).
- **Mobile-First Responsive PWA**:
  - Collapsible slide-over drawer on mobile devices.
  - Touch-friendly marks entry grid.
  - `manifest.json` and `sw.js` service worker for mobile installation.

---

## 🔑 Demo Logins (Subdomain: `apex`)

| Role | Email | Password | Allowed Capabilities & Views |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@apex.edu` | `Admin@123` | **Full access**: Top KPI cards, institute branding settings (`PATCH /tenants/current`), Add/Delete Teachers, Add/Delete Students, view/edit all marks & attendance. |
| **Teacher** | `teacher@apex.edu` | `Teacher@123` | **Academic access**: View all students, create chapter tests per subject, enter/batch-update marks in touch-friendly grid, record daily attendance. Settings and teacher management hidden (**HTTP 403**). |
| **Student 1** | `student1@apex.edu` | `Student@123` | **Alice Walker**: Read-only mobile-friendly personal dashboard showing only own marks, Chapter Test Improvement Line Chart (showing upward progression from 72% to 94%), attendance breakdown. Strictly blocked from viewing other students (**HTTP 403**). |
| **Student 2** | `student2@apex.edu` | `Student@123` | **Bob Miller**: Read-only dashboard with own marks and attendance; strictly restricted from Alice's records (**HTTP 403**). |

---

## 🚀 Running the Application

### 1. Start the Backend API (FastAPI)
Run using Python module mode (`python -m uvicorn`) or the startup script (avoids Windows Application Control `.exe` launcher blocks):
```powershell
cd D:\EduTrack
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Or simply:
```powershell
python run_backend.py
```
Interactive Swagger Documentation: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

### 2. Start the Frontend (Vite)
```powershell
cd D:\EduTrack\frontend
npm run dev
```
Open in Browser: [http://localhost:5173](http://localhost:5173)

---

## 🧪 Automated Backend Tests
Run the 22 comprehensive backend integration tests:
```powershell
cd D:\EduTrack
pytest tests -v
```
