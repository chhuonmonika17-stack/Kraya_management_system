-- Chat: one-to-one conversations between users (Socket.IO real-time).
-- Run once on an existing database:  mysql -u root -p student_management < 002_chat.sql
USE student_management;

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
  body             VARCHAR(2000) NOT NULL,
  read_at          DATETIME NULL,                      -- when the other person read it
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id)       REFERENCES users(id)         ON DELETE CASCADE,
  INDEX idx_messages_conversation (conversation_id, id),
  INDEX idx_messages_unread (conversation_id, sender_id, read_at)
);
