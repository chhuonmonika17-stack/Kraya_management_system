const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const requiredVariables = [
  'PORT',
  'DB_HOST',
  'DB_PORT',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
  'CLIENT_URL',
  'MESSAGE_ENCRYPTION_KEY',
];

const missingVariables = requiredVariables.filter((name) => {
  return !process.env[name] || process.env[name].trim() === '';
});

if (missingVariables.length > 0) {
  throw new Error(
    `Missing required environment variable(s): ${missingVariables.join(', ')}. ` +
      'Set them in backend/.env (see backend/.env.example).',
  );
}

const port = Number(process.env.PORT);
const databasePort = Number(process.env.DB_PORT);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

if (!Number.isInteger(databasePort) || databasePort < 1 || databasePort > 65535) {
  throw new Error('DB_PORT must be an integer between 1 and 65535.');
}

// AES-256 needs exactly 32 bytes = 64 hex characters.
if (!/^[0-9a-f]{64}$/i.test(process.env.MESSAGE_ENCRYPTION_KEY.trim())) {
  throw new Error(
    'MESSAGE_ENCRYPTION_KEY must be 64 hex characters. Generate one with: ' +
      "node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
  );
}

if (process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace_')) {
  throw new Error('JWT_SECRET must be a random string of at least 32 characters (see backend/.env.example).');
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const clientUrl = process.env.CLIENT_URL.trim();
const forceHttps = isProduction && clientUrl.startsWith('https://');
if (isProduction && !forceHttps) {
  console.warn('WARNING: CLIENT_URL is not https://, so logins and messages can be read on the network.');
}

// How many reverse proxies (nginx, Render, Cloudflare...) are in front of this server. Needed to see the
// visitor's real IP address and whether they use HTTPS. Wrong values let visitors fake their IP.
const trustProxy = Number(process.env.TRUST_PROXY || 0);
if (!Number.isInteger(trustProxy) || trustProxy < 0 || trustProxy > 5) {
  throw new Error('TRUST_PROXY must be a number from 0 to 5.');
}

const refreshTokenDays = Number(process.env.REFRESH_TOKEN_DAYS || 7);
if (!Number.isInteger(refreshTokenDays) || refreshTokenDays < 1 || refreshTokenDays > 30) {
  throw new Error('REFRESH_TOKEN_DAYS must be an integer between 1 and 30.');
}

module.exports = {
  port,
  nodeEnv,
  isProduction,
  forceHttps,
  trustProxy,
  database: {
    host: process.env.DB_HOST,
    port: databasePort,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  },
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN,
  refreshTokenDays,
  clientUrl,
  messageKey: Buffer.from(process.env.MESSAGE_ENCRYPTION_KEY.trim(), 'hex'),
};