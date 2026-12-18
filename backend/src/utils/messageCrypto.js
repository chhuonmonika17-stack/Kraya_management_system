// Chat messages and leave reasons are encrypted before they are stored, so reading the database (or a backup of it)
// does not reveal them. The key lives only in .env (MESSAGE_ENCRYPTION_KEY).
// AES-256-GCM also detects tampering: the conversation and sender ids are authenticated with the
// text, so a stored message can't be edited or copied into another conversation unnoticed.

const crypto = require('crypto');
const { messageKey } = require('../config/env');

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const PREFIX = 'enc:v1:'; // followed by base64(iv + tag + ciphertext)
const UNREADABLE = '[This message could not be decrypted]';

const contextOf = (message) => `${message.conversation_id}:${message.sender_id}`;

const isEncrypted = (stored) => stored.startsWith(PREFIX);

/** context: where the text belongs. The same value is needed to decrypt it. */
function encryptText(text, context) {
  const iv = crypto.randomBytes(IV_BYTES); // must be new for every message
  const cipher = crypto.createCipheriv(ALGORITHM, messageKey, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(context));
  const ciphertext = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}

/** Throws if the key is wrong or the stored value was changed. */
function decryptText(stored, context) {
  const data = Buffer.from(stored.slice(PREFIX.length), 'base64');
  const decipher = crypto.createDecipheriv(ALGORITHM, messageKey, data.subarray(0, IV_BYTES), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([decipher.update(data.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8');
}

/** For display: one unreadable text must not break the whole page. */
function readText(stored, context) {
  if (stored === null || !isEncrypted(stored)) return stored; // saved before encryption; see npm run encrypt:messages
  try {
    return decryptText(stored, context);
  } catch (error) {
    console.error(`Could not decrypt a text (${context}):`, error.message);
    return UNREADABLE;
  }
}

// Chat messages
const encryptBody = (message) => encryptText(message.body, contextOf(message));
const readBody = (message) => readText(message.body, contextOf(message));

// Leave requests: field is 'reason' or 'review_note', userId is the person who asked
const leaveContext = (userId, field) => `leave:${userId}:${field}`;

module.exports = { encryptText, decryptText, readText, isEncrypted, encryptBody, readBody, contextOf, leaveContext };
