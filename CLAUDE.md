# Students Management System — project rules

Vue 3 + Element Plus + Pinia (frontend/) · Express + MySQL 8 + Socket.IO (backend/). Roles: admin, teacher, student.

## Conventions
- Backend layering: routes → (auth, authorize, validate) → controllers (thin) → services (logic + SQL).
- All responses: `{ success: true, data }` or `{ success: false, message }`. Throw `ApiError(status, msg)`.
- Wrap async handlers in `asyncHandler`. Multi-table writes use `pool.withTransaction`.
- Use `pool.query` with `?` placeholders only. Never build SQL from user input; LIKE terms go through `likeTerm()`.
- Dates are `YYYY-MM-DD` strings (pool uses `dateStrings: true`); "today" = `todayISO()` from utils/query.js.
- Frontend: API calls only through `src/services/*`; the Axios client unwraps `data`. Show errors with `useToast()`.

## SECURITY RULES
1. Passwords: bcrypt only; never log or return hashes. Temporary passwords are random, returned once.
2. Login: rate limiter + lock after 5 failures (15 min). Same error for unknown email and wrong password.
3. Uploads: 2 MB, JPEG/PNG/WEBP, verify magic bytes, random filenames, stored outside public dirs,
   served only via authenticated `/api/photos/:filename` with role checks.
4. Teacher actions must verify ownership through `class_subjects` (see `services/access.service.js`)
   and that every `student_id` belongs to the class. Return 403 otherwise.
5. Student endpoints (`/api/me/*`) take the student id from `req.user` only — never from the client.
6. Every route needs `auth` + `authorize(role)`; only `/auth/me` and `/auth/change-password` use
   `authAllowPasswordChange` (users with a temporary password can't do anything else).
   `/auth/refresh` and `/auth/logout` are authenticated by the httpOnly refresh cookie instead.
7. Validate every body/query/param with Joi (`validate()` strips unknown fields).
8. JWT contains a password-version fingerprint; changing/resetting a password invalidates old tokens.
   It also contains the session id (`sid`); `user_sessions` is checked on every request (`session.service.js`).
   Refresh tokens: httpOnly cookie only, stored hashed, rotated on use, reuse ends the session.
   The frontend keeps the access token in memory (`services/session.js`), never in localStorage.
9. Errors: 500s return a generic message; details only in server logs.
10. Secrets live in `.env` (git-ignored). The app DB user has only SELECT/INSERT/UPDATE/DELETE.
11. Socket.IO: authenticate the handshake with the same checks as HTTP; sockets join only `user:<id>`;
    disconnect when the token expires. Never let clients choose rooms.

12. Chat: contact rules live in `chat.service.js` (`contactRule`) and are re-checked on every send.
    Socket chat events validate payloads, rate-limit, and reload the user before writing.
    Render message bodies as text only (never v-html).
    Bodies are encrypted at rest: write with `encryptBody()`, read with `readBody()` (utils/messageCrypto.js).
    Leave reasons and review notes too (`encryptText`/`readText` with `leaveContext`); never copy them into notifications.
    Never store, log or search them as plain text; never change MESSAGE_ENCRYPTION_KEY without re-encrypting.
13. QR check-in (`qrAttendance.service.js`): codes are HMAC-derived and rotate every 30 s; the session secret
    is never sent to clients. Scans take the student from `req.user`, check class membership and that the
    session is today's and open, and never overwrite an existing attendance mark.

14. Production (`middleware/website.js`): Express serves frontend/dist, forces HTTPS when CLIENT_URL is https, and the
    CSP in app.js allows only our own scripts (no CDN or inline scripts). `TRUST_PROXY` = number of reverse proxies.
15. Rate limits count per user (valid token), otherwise per IP. Never show or seed demo accounts in production.

## Commands
- backend: `npm run dev`, `npm run seed:admin -- <email> <password>`, `npm run seed:demo`
- frontend: `npm run dev`, `npm run build`
