// Creates the first admin account.
// Usage: npm run seed:admin -- <email> <password>

const pool = require('../../src/config/db');
const { hashPassword } = require('../../src/utils/password');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

async function main() {
  const [email, password] = process.argv.slice(2);

  if (!email || !password) {
    throw new Error('Usage: npm run seed:admin -- <email> <password>');
  }

  if (!EMAIL_PATTERN.test(email)) {
    throw new Error(`"${email}" is not a valid email address.`);
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  const passwordHash = await hashPassword(password);

  try {
    const [result] = await pool.execute(
      `INSERT INTO users (email, password_hash, role, must_change_password)
       VALUES (?, ?, 'admin', FALSE)`,
      [email.toLowerCase(), passwordHash],
    );
    console.log(`Admin created: ${email.toLowerCase()} (user id ${result.insertId})`);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new Error(`A user with email ${email.toLowerCase()} already exists.`);
    }
    throw error;
  }
}

main()
  .catch((error) => {
    console.error(`Failed to create admin: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
