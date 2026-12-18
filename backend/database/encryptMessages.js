// Encrypts chat messages and leave reasons/notes that were saved as plain text.
// Safe to run more than once: texts that are already encrypted are skipped.
//   npm run encrypt:messages
const pool = require('../src/config/db');
const { encryptText, decryptText, isEncrypted, contextOf, leaveContext } = require('../src/utils/messageCrypto');

const BATCH = 500;

// Fixed table and column names (never user input).
const TARGETS = [
  { table: 'messages', column: 'body', select: 'id, conversation_id, sender_id, body', context: contextOf },
  { table: 'leave_requests', column: 'reason', select: 'id, user_id, reason', context: (r) => leaveContext(r.user_id, 'reason') },
  { table: 'leave_requests', column: 'review_note', select: 'id, user_id, review_note', context: (r) => leaveContext(r.user_id, 'review_note') },
];

async function encryptColumn({ table, column, select, context }) {
  let lastId = 0;
  let encrypted = 0;
  for (;;) {
    const count = await pool.withTransaction(async (conn) => {
      const [rows] = await conn.query(`SELECT ${select} FROM ${table} WHERE id > ? ORDER BY id LIMIT ? FOR UPDATE`, [
        lastId,
        BATCH,
      ]);
      for (const row of rows) {
        const text = row[column];
        if (text !== null && !isEncrypted(text)) {
          const stored = encryptText(text, context(row));
          // Make sure it can be read back before replacing the only copy.
          if (decryptText(stored, context(row)) !== text) throw new Error(`Check failed for ${table} ${row.id}`);
          await conn.query(`UPDATE ${table} SET ${column} = ? WHERE id = ?`, [stored, row.id]);
          encrypted += 1;
        }
        lastId = row.id;
      }
      return rows.length;
    });
    if (count < BATCH) break;
  }
  console.log(`${table}.${column}: encrypted ${encrypted}`);
}

async function main() {
  for (const target of TARGETS) await encryptColumn(target);
}

main()
  .catch((error) => {
    console.error('Failed to encrypt:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
