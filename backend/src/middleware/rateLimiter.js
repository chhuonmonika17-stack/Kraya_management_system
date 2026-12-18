const rateLimit = require('express-rate-limit');
const { verifyToken } = require('../utils/jwt');

function limiter(windowMs, limit, message, extra = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message },
    ...extra,
  });
}

// Max 10 FAILED logins per IP per 15 minutes (successful logins don't count).
// This works together with the per-account lockout in auth.service.
const loginLimiter = limiter(15 * 60 * 1000, 10, 'Too many login attempts. Try again in 15 minutes.', {
  skipSuccessfulRequests: true,
});

/** Logged-in users are counted one by one: a whole school can share one IP address (same Wi-Fi). */
function userOrIp(req) {
  try {
    return `user:${verifyToken((req.headers.authorization || '').replace(/^Bearer /, '')).sub}`;
  } catch {
    return `ip:${req.ip}`;
  }
}

// General safety net for the whole API: 300 requests a minute per user. Requests without a valid
// token (opening the site, renewing a login) are counted per IP, with room for a whole school.
const apiLimiter = limiter(60 * 1000, (req) => (userOrIp(req).startsWith('user:') ? 300 : 1000), 'Too many requests. Please slow down.', {
  keyGenerator: userOrIp,
});

// Someone at an unlocked computer must not be able to guess the current password.
const passwordLimiter = limiter(15 * 60 * 1000, 10, 'Too many failed attempts. Try again in 15 minutes.', {
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `password:${req.user.id}`,
});

// QR check-in: 10 scans per student per minute (keyed by user, applied after auth).
const scanLimiter = limiter(60 * 1000, 10, 'Too many scan attempts. Wait a minute and try again.', {
  keyGenerator: (req) => `scan:${req.user.id}`,
});

module.exports = { loginLimiter, passwordLimiter, apiLimiter, scanLimiter };
