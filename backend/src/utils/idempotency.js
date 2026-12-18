// Idempotency keys: a client sends the same random key when it repeats a request (double click,
// retry after a dropped connection). The first result is replayed instead of doing the work twice.
// Stored in memory for a short time, so this protects one server process (enough for this app).

const crypto = require('crypto');
const ApiError = require('./ApiError');

const TTL_MS = 10 * 60 * 1000; // results can include a one-time temporary password, so keep them briefly
const MAX_ENTRIES = 20000;
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
const store = new Map(); // scope:key -> { expires, fingerprint, promise }

function prune() {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.expires > now && store.size <= MAX_ENTRIES) break; // Map keeps insertion order
    store.delete(key);
  }
}

const fingerprintOf = (payload) => crypto.createHash('sha256').update(JSON.stringify(payload ?? null)).digest('hex');

/**
 * Runs work() once per (scope, key). A repeat with the same key gets the same result (or waits
 * for the first attempt to finish). Failed attempts are forgotten so they can be retried.
 * Reusing a key for a different payload is an error.
 */
async function once(scope, key, payload, work) {
  if (key === undefined || key === null || key === '') return work();
  if (!KEY_PATTERN.test(key)) throw new ApiError(400, 'Invalid idempotency key');
  prune();

  const id = `${scope}:${key}`;
  const fingerprint = fingerprintOf(payload);
  const existing = store.get(id);
  if (existing) {
    if (existing.fingerprint !== fingerprint) throw new ApiError(422, 'This request key was already used for a different request');
    return existing.promise;
  }

  const promise = Promise.resolve().then(work);
  store.set(id, { expires: Date.now() + TTL_MS, fingerprint, promise });
  promise.catch(() => store.delete(id));
  return promise;
}

/**
 * Express middleware for create-style routes: honours an optional `Idempotency-Key` header.
 * Must come after auth (keys are scoped per user) and validate. Successful responses are replayed.
 */
function idempotent(req, res, next) {
  const key = req.get('Idempotency-Key');
  if (!key) return next();

  const scope = `${req.user.id}:${req.method}:${req.baseUrl}${req.path}`;
  once(scope, key, req.body, () => new Promise((resolve, reject) => {
    const json = res.json.bind(res);
    res.json = (body) => {
      const result = { status: res.statusCode, body };
      if (res.statusCode < 300) resolve(result);
      else reject(Object.assign(new Error('not cached'), { result }));
      res.json = json;
      return json(body);
    };
    next();
  }))
    .then((result) => {
      if (!res.headersSent) res.status(result.status).set('Idempotent-Replay', 'true').json(result.body);
    })
    .catch((error) => {
      if (res.headersSent) return;
      if (error.result) res.status(error.result.status).json(error.result.body); // a waiting duplicate of a failed request
      else next(error);
    });
}

module.exports = { once, idempotent };
