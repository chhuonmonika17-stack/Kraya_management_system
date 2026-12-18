-- Leave requests ("permission"): students ask their class teachers, teachers ask the admin.
-- Run once on an existing database:  mysql -u root -p student_management < 004_leave_requests.sql
USE student_management;

CREATE TABLE IF NOT EXISTS leave_requests (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED NOT NULL,                 -- who asked (users.id)
  requester_role  ENUM('student','teacher') NOT NULL,
  class_id        INT UNSIGNED NULL,                     -- student's class when the request was sent
  type            ENUM('sick','family','personal','other') NOT NULL,
  start_date      DATE NOT NULL,
  end_date        DATE NOT NULL,
  reason          VARCHAR(1000) NOT NULL,
  status          ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
  reviewed_by     INT UNSIGNED NULL,                     -- users.id of the teacher/admin who answered
  review_note     VARCHAR(500) NULL,
  reviewed_at     DATETIME NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)     REFERENCES users(id)   ON DELETE CASCADE,
  FOREIGN KEY (class_id)    REFERENCES classes(id) ON DELETE SET NULL,
  FOREIGN KEY (reviewed_by) REFERENCES users(id)   ON DELETE SET NULL,
  INDEX idx_leave_user (user_id, created_at),
  INDEX idx_leave_class_status (class_id, status),
  INDEX idx_leave_role_status (requester_role, status, created_at)
);

-- New notification type for leave requests and their answers.
ALTER TABLE notifications
  MODIFY type ENUM('grade','attendance','announcement','system','leave') NOT NULL;
