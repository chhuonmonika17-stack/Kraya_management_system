-- =========================================================
-- Students Management System — MySQL schema (MySQL 8.0.16+)
-- Roles: admin, teacher, student
-- =========================================================

CREATE DATABASE IF NOT EXISTS student_management
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE student_management;

-- ---------------------------------------------------------
-- 1. users — one login account per person (all 3 roles)
-- ---------------------------------------------------------
CREATE TABLE users (
  id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email                 VARCHAR(255) NOT NULL UNIQUE,
  password_hash         VARCHAR(255) NOT NULL,          -- bcrypt hash, never the plain password
  role                  ENUM('admin','teacher','student') NOT NULL,
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password  BOOLEAN NOT NULL DEFAULT TRUE,  -- forces a new password on first login
  failed_login_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until          DATETIME NULL,                  -- lock after 5 failed tries
  last_login_at         DATETIME NULL,
  created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 2. teachers — profile linked to a user account
-- ---------------------------------------------------------
CREATE TABLE teachers (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL UNIQUE,
  first_name  VARCHAR(100) NOT NULL,
  last_name   VARCHAR(100) NOT NULL,
  gender      ENUM('male','female','other') NULL,
  phone       VARCHAR(30) NULL,
  photo       VARCHAR(255) NULL,                        -- random filename, served behind auth
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ---------------------------------------------------------
-- 3. classes — e.g. "Year 2 - A", 2026-2027
-- ---------------------------------------------------------
CREATE TABLE classes (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  academic_year  VARCHAR(20)  NOT NULL,                 -- e.g. '2026-2027'
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_class_name_year (name, academic_year)
);

-- ---------------------------------------------------------
-- 4. students — profile linked to a user account + a class
-- ---------------------------------------------------------
CREATE TABLE students (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       INT UNSIGNED NOT NULL UNIQUE,
  student_code  VARCHAR(20)  NOT NULL UNIQUE,           -- e.g. 'STU-0001'
  first_name    VARCHAR(100) NOT NULL,
  last_name     VARCHAR(100) NOT NULL,
  gender        ENUM('male','female','other') NULL,
  date_of_birth DATE NULL,
  phone         VARCHAR(30)  NULL,
  address       VARCHAR(255) NULL,
  photo         VARCHAR(255) NULL,
  class_id      INT UNSIGNED NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)  REFERENCES users(id)   ON DELETE CASCADE,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL,
  INDEX idx_students_class (class_id)
);

-- ---------------------------------------------------------
-- 5. subjects
-- ---------------------------------------------------------
CREATE TABLE subjects (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(20)  NOT NULL UNIQUE,             -- e.g. 'MATH101'
  name        VARCHAR(100) NOT NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 6. class_subjects — which teacher teaches which subject in which class
--    (this is what "teacher can only touch their own classes" checks against)
-- ---------------------------------------------------------
CREATE TABLE class_subjects (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_id    INT UNSIGNED NOT NULL,
  subject_id  INT UNSIGNED NOT NULL,
  teacher_id  INT UNSIGNED NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_class_subject (class_id, subject_id),
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL,
  INDEX idx_cs_teacher (teacher_id)
);

-- ---------------------------------------------------------
-- 7. attendance — one row per student per class per day
-- ---------------------------------------------------------
CREATE TABLE attendance (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id  INT UNSIGNED NOT NULL,
  class_id    INT UNSIGNED NOT NULL,
  date        DATE NOT NULL,
  status      ENUM('present','absent','late') NOT NULL,
  note        VARCHAR(255) NULL,
  marked_by   INT UNSIGNED NULL,                        -- users.id of the teacher/admin
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attendance (student_id, class_id, date),
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE,
  FOREIGN KEY (marked_by)  REFERENCES users(id)    ON DELETE SET NULL,
  INDEX idx_attendance_class_date (class_id, date)
);

-- ---------------------------------------------------------
-- 8. grades — score per student per subject per exam
-- ---------------------------------------------------------
CREATE TABLE grades (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id        INT UNSIGNED NOT NULL,
  class_subject_id  INT UNSIGNED NOT NULL,
  exam_type         ENUM('midterm','final','assignment','quiz') NOT NULL,
  score             DECIMAL(5,2) NOT NULL,
  graded_by         INT UNSIGNED NULL,                  -- users.id
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_score_range CHECK (score BETWEEN 0 AND 100),
  UNIQUE KEY uq_grade (student_id, class_subject_id, exam_type),
  FOREIGN KEY (student_id)       REFERENCES students(id)       ON DELETE CASCADE,
  FOREIGN KEY (class_subject_id) REFERENCES class_subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (graded_by)        REFERENCES users(id)          ON DELETE SET NULL
);

-- ---------------------------------------------------------
-- 9. announcements — admin → everyone / one role / one class (Socket.IO)
-- ---------------------------------------------------------
CREATE TABLE announcements (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  created_by       INT UNSIGNED NULL,                   -- users.id (admin)
  title            VARCHAR(150) NOT NULL,
  message          TEXT NOT NULL,
  target_role      ENUM('all','teacher','student') NOT NULL DEFAULT 'all',
  target_class_id  INT UNSIGNED NULL,                   -- NULL = not limited to one class
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by)      REFERENCES users(id)   ON DELETE SET NULL,
  FOREIGN KEY (target_class_id) REFERENCES classes(id) ON DELETE CASCADE
);

-- ---------------------------------------------------------
-- 10. notifications — per-user, saved so offline users still see them
-- ---------------------------------------------------------
CREATE TABLE notifications (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  type        ENUM('grade','attendance','announcement','system','leave') NOT NULL,
  title       VARCHAR(150) NOT NULL,
  message     VARCHAR(500) NOT NULL,
  link        VARCHAR(255) NULL,                        -- e.g. '/student/grades'
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notifications_user_read (user_id, is_read)
);

-- ---------------------------------------------------------
-- 11-12. chat (also in migrations/002_chat.sql)
-- ---------------------------------------------------------
-- A conversation between exactly two users. user_a_id is always the smaller id,
-- so each pair of users has only one conversation.
CREATE TABLE IF NOT EXISTS conversations (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_a_id        INT UNSIGNED NOT NULL,
  user_b_id        INT UNSIGNED NOT NULL,
  last_message_at  TIMESTAMP NULL,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_conversation_order CHECK (user_a_id < user_b_id),
  UNIQUE KEY uq_conversation_pair (user_a_id, user_b_id),
  FOREIGN KEY (user_a_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (user_b_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_conversation_b (user_b_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id  INT UNSIGNED NOT NULL,
  sender_id        INT UNSIGNED NOT NULL,
  body             TEXT NOT NULL,                      -- encrypted ('enc:v1:...'), see src/utils/messageCrypto.js
  read_at          DATETIME NULL,                      -- when the other person read it
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id)       REFERENCES users(id)         ON DELETE CASCADE,
  INDEX idx_messages_conversation (conversation_id, id),
  INDEX idx_messages_unread (conversation_id, sender_id, read_at)
);

-- ---------------------------------------------------------
-- App database user (don't let Express connect as root)
-- Replace the password before running, and put it ONLY in backend/.env
-- ---------------------------------------------------------
-- CREATE USER 'sms_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON student_management.* TO 'sms_app'@'localhost';
-- FLUSH PRIVILEGES;

-- NOTE: The first admin account is created by a Node seed script
-- (so the password is hashed with bcrypt), not inserted here by hand.

-- ---------------------------------------------------------
-- 13. attendance_sessions — QR check-in (see migrations/003_qr_attendance.sql)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance_sessions (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_id            INT UNSIGNED NOT NULL,
  created_by          INT UNSIGNED NOT NULL,             -- users.id of the teacher
  date                DATE NOT NULL,
  secret              CHAR(64) NOT NULL,                 -- HMAC key for the rotating codes; never sent to clients
  late_after_minutes  SMALLINT UNSIGNED NULL,            -- scans after this many minutes count as 'late'
  started_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at          DATETIME NOT NULL,
  closed_at           DATETIME NULL,
  FOREIGN KEY (class_id)   REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)   ON DELETE CASCADE,
  INDEX idx_session_class_date (class_id, date)
);

-- Which attendance rows were recorded by a QR scan (and in which session).
ALTER TABLE attendance
  ADD COLUMN qr_session_id INT UNSIGNED NULL AFTER marked_by,
  ADD CONSTRAINT fk_attendance_qr_session FOREIGN KEY (qr_session_id) REFERENCES attendance_sessions(id) ON DELETE SET NULL;

-- =========================================================
-- 14. Leave requests (students -> class teachers, teachers -> admin)
-- =========================================================
CREATE TABLE IF NOT EXISTS leave_requests (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED NOT NULL,                 -- who asked (users.id)
  requester_role  ENUM('student','teacher') NOT NULL,
  class_id        INT UNSIGNED NULL,                     -- student's class when the request was sent
  type            ENUM('sick','family','personal','other') NOT NULL,
  start_date      DATE NOT NULL,
  end_date        DATE NOT NULL,
  reason          TEXT NOT NULL,                         -- encrypted ('enc:v1:...')
  status          ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
  reviewed_by     INT UNSIGNED NULL,                     -- users.id of the teacher/admin who answered
  review_note     TEXT NULL,                             -- encrypted ('enc:v1:...')
  reviewed_at     DATETIME NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)     REFERENCES users(id)   ON DELETE CASCADE,
  FOREIGN KEY (class_id)    REFERENCES classes(id) ON DELETE SET NULL,
  FOREIGN KEY (reviewed_by) REFERENCES users(id)   ON DELETE SET NULL,
  INDEX idx_leave_user (user_id, created_at),
  INDEX idx_leave_class_status (class_id, status),
  INDEX idx_leave_role_status (requester_role, status, created_at)
);

-- =========================================================
-- 15. Login sessions (refresh tokens)
-- =========================================================
CREATE TABLE IF NOT EXISTS user_sessions (
  id             CHAR(32) PRIMARY KEY,                 -- random, also inside the access token ("sid")
  user_id        INT UNSIGNED NOT NULL,
  token_hash     CHAR(64) NOT NULL,                    -- SHA-256 of the current refresh token, never the token
  previous_hash  CHAR(64) NULL,                        -- the token before the last rotation
  rotated_at     DATETIME NULL,
  expires_at     DATETIME NOT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_user (user_id, expires_at)
);
