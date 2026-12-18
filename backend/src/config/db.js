const mysql = require('mysql2/promise');
const { database } = require('./env');

const pool = mysql.createPool({
  ...database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // Return DATE/DATETIME as plain strings ('2026-11-27') so dates never shift with time zones.
  dateStrings: true,
  // Return DECIMAL columns (scores, averages) as numbers instead of strings.
  decimalNumbers: true,
});

/**
 * Run `work(connection)` inside a transaction. Commits on success, rolls back on any error.
 */
async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

pool.withTransaction = withTransaction;

module.exports = pool;
