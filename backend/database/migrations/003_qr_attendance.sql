-- QR check-in: a teacher opens a short-lived session for a class, students scan a QR code
-- whose code rotates every 30 seconds.
-- Run once on an existing database:  mysql -u root -p student_management < 003_qr_attendance.sql
USE student_management;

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
