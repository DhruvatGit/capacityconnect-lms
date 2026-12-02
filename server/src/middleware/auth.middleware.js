import mongoose from 'mongoose';
import { verifyToken } from '../utils/jwt.js';
import User from '../models/User.js';

// ─────────────────────────────────────────────────────────────────────────────
// Helper: send a consistent 401 Unauthorized response without leaking details
// ─────────────────────────────────────────────────────────────────────────────
function unauthorized(res, message = 'Authentication required') {
  return res.status(401).json({ success: false, message });
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: send a consistent 403 Forbidden response
// ─────────────────────────────────────────────────────────────────────────────
function forbidden(res, message = 'You do not have permission to perform this action') {
  return res.status(403).json({ success: false, message });
}

// ─────────────────────────────────────────────────────────────────────────────
// authenticate
// ─────────────────────────────────────────────────────────────────────────────
/**
 * authenticate — Express middleware
 * ----------------------------------
 * What it does (plain-language summary):
 *
 *   Every protected route needs to know "who is making this request?" before
 *   doing any work.  authenticate reads the signed JWT the client attached to
 *   the request, checks that it is genuine and unexpired, then looks the
 *   user up in the database to get their current role and organisation.
 *
 *   If anything looks wrong (missing token, bad signature, deleted account,
 *   etc.) it immediately replies with 401 Unauthorised and the request stops
 *   there.  If everything checks out it attaches a small, safe object at
 *   req.user and calls next() so the actual route handler can run.
 *
 * Security decisions explained:
 *
 *   • We do NOT trust the role or organizationId stored inside the JWT token
 *     itself.  Tokens can live for 7 days; a user's role or organisation could
 *     change before the token expires.  We always fetch the live database
 *     record to get the current, authoritative values.
 *
 *   • User.findById() omits passwordHash by default because the schema sets
 *     select: false on that field.  We therefore never accidentally expose it.
 *
 *   • Database errors are caught and logged server-side, but clients only
 *     receive a generic message so we do not leak internal details.
 *
 * Usage:
 *   router.get('/protected', authenticate, (req, res) => {
 *     // req.user = { userId, organizationId, role, name, email }
 *   });
 */
export const authenticate = async (req, res, next) => {
  try {
    // ── 1. Extract the token from the Authorization header ─────────────────
    // Expected format: "Authorization: Bearer <token>"
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return unauthorized(res, 'No authentication token provided');
    }

    const token = authHeader.split(' ')[1]; // the part after "Bearer "

    if (!token) {
      return unauthorized(res, 'Malformed Authorization header');
    }

    // ── 2. Verify the JWT signature and expiry ─────────────────────────────
    // verifyToken throws JsonWebTokenError (bad signature) or
    // TokenExpiredError (past exp). We translate both to 401.
    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (jwtErr) {
      // Distinguish expired vs invalid for a slightly more helpful client message,
      // without exposing any internal token structure.
      if (jwtErr.name === 'TokenExpiredError') {
        return unauthorized(res, 'Session has expired. Please log in again.');
      }
      return unauthorized(res, 'Invalid authentication token');
    }

    // ── 3. Validate the userId extracted from the token ───────────────────
    // The JWT payload stores userId as a string; we need a valid ObjectId to
    // query MongoDB safely.
    if (!decoded.userId || !mongoose.Types.ObjectId.isValid(decoded.userId)) {
      return unauthorized(res, 'Invalid authentication token');
    }

    // ── 4. Look up the user in the database ───────────────────────────────
    // This is the critical step that makes roles and organizationId
    // authoritative: we use fresh DB values, not stale JWT claims.
    // passwordHash is NOT selected because the schema has select: false.
    const user = await User.findById(decoded.userId).select(
      '_id name email role isActive organizationId'
    );

    if (!user) {
      // The account was deleted after the token was issued.
      return unauthorized(res, 'Account no longer exists');
    }

    if (user.isActive === false) {
      return unauthorized(res, 'Your account has been deactivated. Contact your organization administrator.');
    }

    // ── 5. Attach a safe, minimal user object to req ───────────────────────
    // Only expose fields that route controllers legitimately need.
    // Serialise ObjectIds to strings for consistent downstream usage.
    req.user = {
      userId:         user._id.toString(),
      organizationId: user.organizationId.toString(),
      role:           user.role,
      name:           user.name,
      email:          user.email,
      isActive:       user.isActive !== false,
    };

    next();
  } catch (err) {
    // Unexpected server-side error (e.g. DB timeout).
    // Log the full error internally, return nothing useful to the client.
    console.error('[authenticate] Unexpected error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'An unexpected error occurred during authentication',
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// authorize(...roles)
// ─────────────────────────────────────────────────────────────────────────────
/**
 * authorize — Express middleware factory
 * ----------------------------------------
 * What it does (plain-language summary):
 *
 *   Once authenticate has confirmed WHO the user is, authorize decides WHETHER
 *   that user is allowed to perform this specific action.  It is a "bouncer"
 *   that checks the user's database-backed role against the list of roles that
 *   are permitted for a given route.
 *
 *   Because it is a factory (a function that returns a middleware), you can
 *   specify the allowed roles inline when you wire up the route:
 *
 *     router.post('/courses', authenticate, authorize('admin', 'instructor'), createCourse);
 *     router.delete('/users/:id', authenticate, authorize('admin'), deleteUser);
 *
 *   If the user's role is not in the allowed list, the request stops here with
 *   403 Forbidden.  The route handler never runs.
 *
 * Security decisions explained:
 *
 *   • We read the role from req.user, which was set by authenticate using the
 *     live database record — not from the JWT claim.  This prevents a user
 *     whose role was recently downgraded from exploiting a still-valid token.
 *
 *   • authorize MUST come after authenticate in the middleware chain.  If
 *     authenticate did not run first, req.user will be undefined and authorize
 *     will respond with 401, not 403.
 *
 * @param {...string} roles - One or more of 'admin', 'instructor', 'learner'
 * @returns Express middleware function
 *
 * Usage:
 *   router.delete('/courses/:id', authenticate, authorize('admin', 'instructor'), deleteCourse);
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    // Guard: authenticate must have populated req.user first.
    if (!req.user) {
      return unauthorized(res, 'Authentication required');
    }

    // Check the live database-backed role (from req.user set by authenticate).
    if (!roles.includes(req.user.role)) {
      return forbidden(
        res,
        `Access denied. Required role: ${roles.join(' or ')}.`
      );
    }

    next();
  };
};
