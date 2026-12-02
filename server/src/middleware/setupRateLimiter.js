/**
 * In-memory rate limiter for POST /api/setup
 *
 * Limits requests to 5 attempts per IP per 15-minute window.
 *
 * ARCHITECTURAL NOTE:
 * This in-memory implementation is suitable ONLY for single-instance
 * development or demonstration deployments. In a multi-process or distributed
 * production environment, request state is not shared across instances, so a
 * shared store (such as Redis or MongoDB) must be used instead.
 */

const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 5;

// Periodically clean up expired entries to prevent memory leaks
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of attempts.entries()) {
    if (now > data.resetTime) {
      attempts.delete(ip);
    }
  }
}, CLEANUP_INTERVAL_MS);

// Allow Node process to exit cleanly without waiting for this interval
if (cleanupTimer.unref) {
  cleanupTimer.unref();
}

export const setupRateLimiter = (req, res, next) => {
  const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  const now = Date.now();

  let clientData = attempts.get(ip);

  if (!clientData || now > clientData.resetTime) {
    clientData = {
      count: 1,
      resetTime: now + WINDOW_MS,
    };
    attempts.set(ip, clientData);
    return next();
  }

  if (clientData.count >= MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.ceil((clientData.resetTime - now) / 1000);
    res.setHeader('Retry-After', retryAfterSeconds);
    return res.status(429).json({
      success: false,
      message: 'Too many setup attempts from this IP. Please try again after 15 minutes.',
    });
  }

  clientData.count += 1;
  next();
};

/**
 * Utility function for test isolation: resets the in-memory rate limit table
 */
export const _resetRateLimiter = () => {
  attempts.clear();
};
