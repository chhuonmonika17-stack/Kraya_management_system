# EduManage — Students Management System

A full-stack school management app with three roles — **admin**, **teacher** and **student** — covering
students, teachers, classes, subjects, attendance, grades, reports, real-time notifications, **live chat** and PDF report cards.

**Stack:** Vue 3 · Element Plus · Pinia · Chart.js · Express · MySQL 8 · Socket.IO · JWT

> 📸 _Screenshots:_ `docs/screenshots/` (add yours here)
> 🌐 _Live demo:_ _coming soon_

---

## Features

### Admin
- Dashboard with school-wide stats, 14-day attendance trend and grade averages per subject
- Manage **students** (search, class filter, pagination, photo upload, auto student codes `STU-0001`)
- Manage **teachers**, **classes** and **subjects**
- **Assign teachers** to a subject in a class
- New accounts get a random **temporary password** (shown once); users must change it on first login
- **Reset any user's password**, enable/disable accounts
- **Announcements** to everyone, one role, or one class — delivered instantly
- **Reports**: attendance rate per class and grade statistics per subject, filterable by class and date range,
  with **Excel / PDF export** of every student's attendance and grades
- **Leave requests**: approve or decline teachers' leave (and students' permission requests, if needed)

### Teacher
- Dashboard showing which classes still need today's attendance
- **My classes** with student lists, each student's average and attendance rate
- **Attendance**: pick class and date, Present / Late / Absent per student, "mark all present"
  (only today's attendance can be edited; past days are read-only)
- **QR check-in**: show a QR code (full screen for a projector); students scan it and are marked present
  (or late after a chosen number of minutes). The list fills in live as students scan
- **Grades**: spreadsheet-style score entry per class subject and exam type (quiz, assignment, midterm, final)
- Reports for their own classes, with **Excel / PDF export** of attendance and grades
- **Leave & permission**: approve or decline permission requests from students in their classes; ask the
  admin for leave, optionally telling all their students at the same time ("I can't come to school")
- **Announcements** to the students of one of their classes or all of them
- Students with approved permission are tagged "On leave" on the attendance sheet and start as Absent
  with a note ("mark all present" skips them)

### Student
- Dashboard with overall average, attendance %, charts and recent attendance
- Read-only **profile, grades (with averages), attendance history, subjects**
- **Download a PDF report card**
- **Scan attendance QR** with the phone camera app or the in-app scanner
- **Ask for permission** (sick / family / personal / other, date range, reason); their class teachers get
  a notification, and the student is notified when it is approved or declined. Pending requests can be cancelled
- Real-time notifications when a grade is posted or they are marked absent

### Messages (all roles) — real-time chat over Socket.IO
- One-to-one conversations with history ("load older"), unread badges, pop-up alerts, typing indicator,
  read receipts (✓ sent / ✓✓ read) and online status
- Safe contact rules: **admin ↔ anyone · teacher ↔ staff + students in their classes · student ↔ admins + their own teachers**
  (no student-to-student chat). Rules are re-checked on every message, so removing a teacher from a class stops new messages immediately
- Works on mobile (list and conversation shown one at a time)

### QR check-in — how it is protected
- The QR holds a link with a session id and a **code that changes every 30 seconds** (HMAC of a per-session secret
  that never leaves the server). A screenshot forwarded to a friend stops working within a minute
- The student is identified **from their login only**; the server checks they belong to that class,
  and that the session is today's and still open
- A scan never overwrites a mark the teacher already made; scans are rate-limited per student
- Sessions close automatically after the chosen time, or when the teacher closes the QR window

---

## Security features

| Area | What the app does |
|---|---|
| Passwords | bcrypt (12 rounds); temporary passwords are random and never stored in plain text |
| Login | Rate limit (10 failed attempts / 15 min per IP) **and** account lockout after 5 wrong passwords (15 min) |
| Timing | Unknown emails still run a bcrypt compare, so response time doesn't reveal which emails exist |
| Sessions | Short-lived JWT access token (HS256, 15 min) kept **only in browser memory**, renewed silently with a **refresh token** in an `httpOnly`, `SameSite=Strict` cookie (7 days without use, 30 days at most). Refresh tokens are stored hashed and **rotated on use; reusing an old one ends the session**. Logout ends the session on the server immediately. The access token also carries a fingerprint of the password hash, so **changing or resetting a password instantly logs out old sessions**. The user is reloaded on every request, so disabled accounts lose access immediately |
| First login | Users with a temporary password can only call `/auth/me` and `/auth/change-password` |
| Authorization | Every route has `auth` + `authorize(role)`. Teachers are checked against `class_subjects` on **every** action (no IDOR), and every submitted `student_id` must belong to that class. Students' data always comes from the token, never from request parameters |
| Validation | Joi schemas on every body/query/param; unknown fields stripped; parameterized SQL everywhere |
| Uploads | 2 MB max, JPEG/PNG/WEBP only, **checked by file signature (magic bytes)**, random UUID filenames, stored outside the web root and served only through an authenticated route with per-role access rules |
| Real-time | Socket.IO handshake requires a valid token; each socket joins only its private `user:<id>` room and is disconnected when the token expires (the client renews it and reconnects) or the user logs out |
| Chat | Every socket event is validated (Joi), rate-limited (10 messages / 10 s), and re-checks the account is still active before saving. Non-participants get 404 for a conversation. Messages are rendered as plain text (no HTML), so they can't inject scripts |
| Message encryption | Chat messages and the reasons in permission/leave requests are stored **encrypted (AES-256-GCM)**; the key is only in `.env`, so a stolen database or backup does not reveal them. Each message is tied to its conversation and sender, so edited or moved rows are rejected. This is encryption at rest, not end-to-end: the server can decrypt messages |
| HTTP | Helmet headers incl. Content-Security-Policy, HTTPS forced in production, API answers never cached, 300 requests/min per user, CORS locked to the frontend origin, JSON body size limit, global rate limit, generic 500 errors (no stack traces) |
| Database | The app connects as a limited MySQL user (`SELECT/INSERT/UPDATE/DELETE` only), never root |

---

## Database

```mermaid
erDiagram
    users ||--o| teachers : "has profile"
    users ||--o| students : "has profile"
    classes ||--o{ students : contains
    classes ||--o{ class_subjects : offers
    subjects ||--o{ class_subjects : "taught in"
    teachers ||--o{ class_subjects : teaches
    students ||--o{ attendance : has
    classes ||--o{ attendance : records
    students ||--o{ grades : receives
    class_subjects ||--o{ grades : "graded in"
    users ||--o{ notifications : receives
    users ||--o{ announcements : creates
    users ||--o{ conversations : "takes part in"
    conversations ||--o{ messages : contains
    users ||--o{ messages : sends
    classes ||--o{ announcements : "targeted at"

    users { int id PK
            string email UK
            string password_hash
            enum role
            bool is_active
            bool must_change_password
            int failed_login_attempts
            datetime locked_until }
    teachers { int id PK
               int user_id FK
               string first_name
               string last_name
               string photo }
    students { int id PK
               int user_id FK
               string student_code UK
               string first_name
               string last_name
               int class_id FK }
    classes { int id PK
              string name
              string academic_year }
    subjects { int id PK
               string code UK
               string name }
    class_subjects { int id PK
                     int class_id FK
                     int subject_id FK
                     int teacher_id FK }
    attendance { int id PK
                 int student_id FK
                 int class_id FK
                 date date
                 enum status }
    grades { int id PK
             int student_id FK
             int class_subject_id FK
             enum exam_type
             decimal score }
    announcements { int id PK
                    string title
                    enum target_role
                    int target_class_id FK }
    notifications { int id PK
                    int user_id FK
                    enum type
                    bool is_read }
```

---

## Getting started

### Requirements
- Node.js 20+
- MySQL 8.0.16+

### 1. Database
```bash
mysql -u root -p < backend/database/schema.sql
```
Already have the database from before chat was added? Run the migration once:
`mysql -u root -p student_management < backend/database/migrations/002_chat.sql`
and, for QR check-in, `003_qr_attendance.sql` the same way, and `004_leave_requests.sql` for leave requests.
For encrypted chat messages, run `005_encrypt_messages.sql`, set `MESSAGE_ENCRYPTION_KEY` in `backend/.env`,
then run `npm run encrypt:messages` once to encrypt the messages that are already saved.
`007_encrypt_leave.sql` (also before `encrypt:messages`) does the same for leave reasons.
For refresh tokens, run `006_user_sessions.sql` and set `JWT_EXPIRES_IN=15m` in `backend/.env`.
Then create the app's database user (replace the password):
```sql
CREATE USER 'sms_app'@'localhost' IDENTIFIED BY 'a-strong-password';
GRANT SELECT, INSERT, UPDATE, DELETE ON student_management.* TO 'sms_app'@'localhost';
```

### 2. Backend
```bash
cd backend
cp .env.example .env        # fill in DB_PASSWORD, a long random JWT_SECRET and MESSAGE_ENCRYPTION_KEY
npm install
npm run seed:demo           # optional: demo school with 30 students
npm run seed:admin -- you@school.com YourPassword123   # or create your own admin
npm run dev                 # http://localhost:5000/api/health
```
Generate a JWT secret with:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
and the message encryption key (64 hex characters) with:
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

> Keep a safe copy of `MESSAGE_ENCRYPTION_KEY`, separate from database backups. If it is lost or changed, existing
> chat messages can never be read again.

### 3. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
npm run dev:lan             # same, but reachable from phones on your Wi-Fi (for QR check-in)
```
The Vite dev server forwards `/api` and `/socket.io` to the backend, so the browser (and phones) only
talk to one address. To try QR check-in on real phones, run `npm run dev:lan`, open the **Network** address it
prints (e.g. `http://192.168.1.20:5173`) as the teacher, and scan with a phone on the same Wi-Fi.
The in-app camera scanner needs https; over plain http on the network, students use the phone's camera app.

## Going online (production)
The backend serves the built website itself, so you need one server and one `https://` address.
1. `cd frontend && npm ci && npm run build`
2. In `backend/.env`: `NODE_ENV=production`, `CLIENT_URL=https://your-domain`, `TRUST_PROXY=1` (behind nginx, Render,
   Cloudflare…), and **new** values for `DB_PASSWORD`, `JWT_SECRET` and `MESSAGE_ENCRYPTION_KEY`
3. Use an empty database with only your own admin (`npm run seed:admin`). Never put the demo accounts online: their
   password is public. The built login page hides them unless you build with `VITE_DEMO_LOGIN=true`
4. `cd backend && npm ci --omit=dev && npm start`, and read the startup log: it warns about demo accounts or missing HTTPS
5. Back up the database every day, and keep `MESSAGE_ENCRYPTION_KEY` in a different place
6. Run `npm audit` in both folders now and then

## Demo logins

After `npm run seed:demo` (password for all: **`Demo@1234`**):

| Role | Email |
|---|---|
| Admin | `admin@demo.com` |
| Teacher | `teacher@demo.com` |
| Student | `student@demo.com` |

The login page also has one-click demo buttons.

---

## Project structure

```
backend/
  database/          schema.sql, seeds (createAdmin, demoData)
  src/
    config/          env checks, MySQL pool (+ transaction helper)
    middleware/      auth, authorize, validate, rate limits, uploads, error handler
    validators/      Joi schemas
    routes/          /auth, /admin, /teacher, /me (student), /notifications, /photos
    controllers/     thin HTTP layer
    services/        business logic + SQL (access.service = teacher ownership checks)
    sockets/         Socket.IO auth and private rooms
frontend/
  src/
    services/        Axios API client per resource, socket client
    stores/          Pinia: auth, notifications
    router/          routes + role / password-change guards
    layouts/         Auth, Admin, Teacher, Student (shared AppShell)
    components/      BaseTable, BaseModal, charts, NotificationBell, UserAvatar...
    views/           admin/, teacher/, student/, auth/
```

## API overview

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/login` · `/api/auth/change-password` | anyone / logged in |
| POST | `/api/auth/refresh` · `/api/auth/logout` | refresh cookie |
| GET | `/api/auth/me` | logged in |
| CRUD | `/api/admin/{classes,subjects,teachers,students}` | admin |
| POST | `/api/admin/{teachers,students}/:id/photo` | admin |
| GET/POST/PATCH/DELETE | `/api/admin/class-subjects` | admin |
| POST | `/api/admin/users/:id/reset-password` | admin |
| GET/POST/DELETE | `/api/admin/announcements` | admin |
| GET | `/api/admin/dashboard` · `/api/admin/reports` | admin |
| GET | `/api/teacher/{dashboard,classes,classes/:id/students,reports}` | teacher |
| GET/PUT | `/api/teacher/attendance` · `/api/teacher/grades` | teacher |
| GET | `/api/{admin,teacher}/exports/{attendance,grades}?format=xlsx|pdf&class_id&from&to` | admin / teacher (own classes and subjects) |
| POST · GET · POST | `/api/teacher/attendance/qr` · `/qr/:id` · `/qr/:id/close` | teacher |
| POST | `/api/me/attendance/scan` | student |
| GET/POST · POST | `/api/me/leave` · `/api/me/leave/:id/cancel` | student (own requests) |
| GET/POST · POST | `/api/teacher/leave` · `/api/teacher/leave/:id/cancel` | teacher (own requests to admin) |
| GET · POST | `/api/teacher/leave/students` · `/api/teacher/leave/:id/review` | teacher (students of own classes) |
| GET · POST | `/api/admin/leave` · `/api/admin/leave/:id/review` | admin |
| GET/POST/DELETE | `/api/teacher/announcements` | teacher (own classes, own announcements) |
| GET | `/api/me/{dashboard,profile,grades,attendance,subjects,report-card}` | student |
| GET/PATCH | `/api/notifications` · `/unread-count` · `/:id/read` · `/read-all` | logged in |
| GET | `/api/photos/:filename` | logged in (role-checked) |
| GET/POST | `/api/chat/contacts` · `/conversations` · `/conversations/:id/messages` · `/unread-count` | logged in |
| socket | `chat:send` · `chat:read` · `chat:typing` → server emits `chat:message` · `chat:read` · `chat:typing` · `chat:presence` | logged in |

## Known limitations / next ideas
- One score per exam type per subject (e.g. one quiz). A separate `assessments` table would allow several.
- A student's class is a single column, so class history across years isn't kept (an `enrollments` table would fix this).
- No automated test suite in the repo yet.
