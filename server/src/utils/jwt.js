import jwt from 'jsonwebtoken';

/**
 * Reads the JWT secret from the environment and throws clearly if it is missing.
 * This is intentionally called at usage time (not at module load time) so that
 * test files that import this module without a full dotenv setup still parse
 * without crashing the Node.js process during import.
 */
function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      '[jwt.js] JWT_SECRET environment variable is not set. ' +
        'Add JWT_SECRET to your server/.env file before starting the server.'
    );
  }
  return secret;
}

/**
 * generateToken(user)
 * -------------------
 * What it does:
 *   Creates a signed JSON Web Token (JWT) that proves a user is authenticated.
 *   Think of it like a secure hall pass: the server stamps it, hands it to the
 *   client, and trusts any future request that presents it — without having to
 *   look up the database again on every request.
 *
 * What goes inside the token (the "payload"):
 *   - userId        — the MongoDB _id of the authenticated user
 *   - organizationId — which organization this user belongs to (used to scope data)
 *   - role          — 'admin', 'instructor', or 'learner'
 *
 * The token is SIGNED (using the JWT_SECRET) so it cannot be tampered with.
 * It is NOT encrypted — the payload is base64-encoded and readable, so never
 * put sensitive data (passwords, PII) inside a JWT.
 *
 * @param {Object} user - A Mongoose User document or plain object
 * @param {string|mongoose.Types.ObjectId} user._id
 * @param {string|mongoose.Types.ObjectId} user.organizationId
 * @param {string} user.role
 * @returns {string} Signed JWT string
 */
export function generateToken(user) {
  const secret = getSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  const payload = {
    userId: user._id.toString(),
    organizationId: user.organizationId.toString(),
    role: user.role,
  };

  return jwt.sign(payload, secret, { expiresIn });
}

/**
 * verifyToken(token)
 * ------------------
 * What it does:
 *   Checks that a JWT was genuinely signed by this server (using JWT_SECRET)
 *   and that it has not expired. If both are true, returns the decoded payload
 *   so the calling middleware can know who the user is without hitting the
 *   database for simple identity checks.
 *
 * When it throws:
 *   - JsonWebTokenError  — if the token is malformed or the signature is invalid
 *   - TokenExpiredError  — if the token's expiry time (exp) has passed
 *   Let the calling auth middleware catch these and return a 401 response.
 *
 * @param {string} token - The raw JWT string extracted from the Authorization header
 * @returns {{ userId: string, organizationId: string, role: string, iat: number, exp: number }}
 */
export function verifyToken(token) {
  const secret = getSecret();
  // jwt.verify() throws on invalid/expired tokens — callers must handle this
  return jwt.verify(token, secret);
}
