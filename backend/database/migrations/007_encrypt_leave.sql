-- Permission/leave reasons can be private (illness, family), so they are stored encrypted like chat.
-- Run once on an existing database:  mysql -u root -p student_management < 007_encrypt_leave.sql
-- Then encrypt what is already there:  npm run encrypt:messages
USE student_management;

ALTER TABLE leave_requests
  MODIFY reason TEXT NOT NULL,      -- 'enc:v1:...' written by src/utils/messageCrypto.js
  MODIFY review_note TEXT NULL;     -- 'enc:v1:...'
