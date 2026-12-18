// The refresh token travels only in this cookie. httpOnly: page scripts can't read it.
// SameSite=Strict: other websites can't make the browser send it. Path: only auth routes receive it.
const { clientUrl, refreshTokenDays } = require('../config/env');

const NAME = 'sms_refresh';
const options = {
  httpOnly: true,
  sameSite: 'strict',
  secure: clientUrl.startsWith('https://'), // browsers drop Secure cookies on plain http (local development)
  path: '/api/auth',
};

function readRefreshCookie(req) {
  const pair = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${NAME}=`));
  return pair ? pair.slice(NAME.length + 1) : null;
}

function setRefreshCookie(res, token) {
  res.cookie(NAME, token, { ...options, maxAge: refreshTokenDays * 24 * 60 * 60 * 1000 });
}

function clearRefreshCookie(res) {
  res.clearCookie(NAME, options);
}

module.exports = { readRefreshCookie, setRefreshCookie, clearRefreshCookie };
