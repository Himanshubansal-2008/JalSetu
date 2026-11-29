/**
 * server/src/middleware/idempotencyMiddleware.js
 * In-memory idempotency handling with a 10-minute TTL.
 * Key format: `${gpId}:${idempotencyKey}`
 *
 * Behavior:
 * - If request has no Idempotency-Key header, pass through to next handler.
 * - If key has already succeeded (completed), immediately return cached status and JSON body.
 * - If key is currently in-flight, return 409 Conflict.
 * - If key is new, track as in-flight and cache the response when completed.
 */

const idempotencyStore = new Map();
const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Cleanup expired entries to prevent unbounded memory growth.
 */
function cleanupExpiredEntries() {
  const now = Date.now();
  for (const [key, entry] of idempotencyStore.entries()) {
    if (now > entry.expiresAt) {
      idempotencyStore.delete(key);
    }
  }
}

function idempotencyMiddleware(req, res, next) {
  const rawKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];
  if (!rawKey || typeof rawKey !== 'string') {
    return next();
  }

  const idempotencyKey = rawKey.trim();
  if (!idempotencyKey) {
    return next();
  }

  // Periodic lazy cleanup
  cleanupExpiredEntries();

  const gpId = req.user?.gpId || 'global';
  const compositeKey = `${gpId}:${idempotencyKey}`;
  const now = Date.now();

  const cached = idempotencyStore.get(compositeKey);
  if (cached) {
    if (now > cached.expiresAt) {
      idempotencyStore.delete(compositeKey);
    } else if (cached.status === 'in_progress') {
      return res.status(409).json({
        error: 'A request with this Idempotency-Key is currently in progress. Please wait.',
      });
    } else if (cached.status === 'completed') {
      // Return cached status and response body without re-executing operation
      return res.status(cached.statusCode).json(cached.body);
    }
  }

  // Mark key as in-flight
  idempotencyStore.set(compositeKey, {
    status: 'in_progress',
    createdAt: now,
    expiresAt: now + DEFAULT_TTL_MS,
  });

  // Intercept json response
  const originalJson = res.json.bind(res);
  let finished = false;

  res.json = function (body) {
    if (!finished) {
      finished = true;
      idempotencyStore.set(compositeKey, {
        status: 'completed',
        statusCode: res.statusCode || 200,
        body,
        createdAt: Date.now(),
        expiresAt: Date.now() + DEFAULT_TTL_MS,
      });
    }
    return originalJson(body);
  };

  res.on('finish', () => {
    // If the response completed without invoking res.json (e.g. streaming or error),
    // remove in-flight status if not completed
    const current = idempotencyStore.get(compositeKey);
    if (current && current.status === 'in_progress') {
      idempotencyStore.delete(compositeKey);
    }
  });

  next();
}

/**
 * Utility helper to inspect or reset the store in unit tests.
 */
function clearIdempotencyStore() {
  idempotencyStore.clear();
}

function getIdempotencyStore() {
  return idempotencyStore;
}

module.exports = {
  idempotencyMiddleware,
  clearIdempotencyStore,
  getIdempotencyStore,
};
