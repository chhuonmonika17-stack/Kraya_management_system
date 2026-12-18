-- Login sessions for refresh tokens: one row per device/browser that is logged in.
-- Run once on an existing database:  mysql -u root -p student_management < 006_user_sessions.sql
USE student_management;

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
