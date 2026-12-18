-- Chat messages are stored encrypted (AES-256-GCM), which is longer than the text itself.
-- Run once on an existing database:  mysql -u root -p student_management < 005_encrypt_messages.sql
-- Then encrypt the messages that are already there:  npm run encrypt:messages
USE student_management;

ALTER TABLE messages
  MODIFY body TEXT NOT NULL;  -- 'enc:v1:...' written by src/utils/messageCrypto.js
