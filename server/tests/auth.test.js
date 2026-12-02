/**
 * Automated Test Suite for Capacity Connect Authentication, Protected Routes, RBAC & Password Change
 *
 * ALL TESTS IN THIS FILE ARE ISOLATED / MOCKED (zero live database mutations).
 */

import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import Organization from '../src/models/Organization.js';
import { login, getMe, changePassword } from '../src/controllers/auth.controller.js';
import { authenticate, authorize } from '../src/middleware/auth.middleware.js';
import { generateToken, verifyToken } from '../src/utils/jwt.js';

function createMockReqRes({ body = {}, headers = {}, user = null } = {}) {
  const req = {
    body,
    headers: { ...headers },
    ...(user ? { user } : {}),
  };

  const res = {
    statusCode: 200,
    _json: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this._json = data;
      return this;
    },
  };

  return { req, res };
}

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✓ [MOCKED] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [MOCKED] ${name}`);
    console.error(`    Error: ${err.message}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n============================================================');
  console.log('Capacity Connect — Auth, RBAC & Password Change Suite (MOCKED)');
  console.log('============================================================\n');

  const prevJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test_jwt_secret_key_for_isolated_unit_tests_only_123456';

  const origUserFindOne = User.findOne;
  const origUserFindById = User.findById;
  const origOrgFindById = Organization.findById;

  const orgId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const initialPasswordHash = await User.hashPassword('InitialPass123!');

  let mockUserRecord = {
    _id: userId,
    name: 'BMSCE Admin',
    email: 'admin@bmsce.ac.in',
    role: 'admin',
    organizationId: orgId,
    passwordHash: initialPasswordHash,
    async comparePassword(candidate) {
      return User.schema.methods.comparePassword.call(this, candidate);
    },
    async save() {
      return this;
    },
  };

  Organization.findById = () => ({
    select: async () => ({
      _id: orgId,
      name: 'BMSCE',
      type: 'institution',
    }),
  });

  // 1. Login tests
  console.log('--- 1. Login & Invalid Credentials ---');

  await test('Login succeeds with valid email & password and returns JWT + safe user (no passwordHash)', async () => {
    User.findOne = () => ({
      select: async () => mockUserRecord,
    });

    const { req, res } = createMockReqRes({
      body: { email: '  ADMIN@BMSCE.AC.IN ', password: 'InitialPass123!' },
    });

    await login(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res._json.success, true);
    assert.ok(res._json.data.token);
    assert.equal(res._json.data.user.email, 'admin@bmsce.ac.in');
    assert.equal(res._json.data.user.role, 'admin');
    assert.equal(res._json.data.user.organizationName, 'BMSCE');
    assert.equal(res._json.data.user.passwordHash, undefined);

    const decoded = verifyToken(res._json.data.token);
    assert.equal(decoded.userId, userId.toString());
    assert.equal(decoded.organizationId, orgId.toString());
    assert.equal(decoded.role, 'admin');
  });

  await test('Login rejects invalid password with HTTP 401 and uniform message', async () => {
    User.findOne = () => ({
      select: async () => mockUserRecord,
    });

    const { req, res } = createMockReqRes({
      body: { email: 'admin@bmsce.ac.in', password: 'WrongPassword!' },
    });

    await login(req, res);
    assert.equal(res.statusCode, 401);
    assert.equal(res._json.success, false);
    assert.equal(res._json.message, 'Invalid email or password');
  });

  await test('Login rejects unknown email with HTTP 401 and identical message', async () => {
    User.findOne = () => ({
      select: async () => null,
    });

    const { req, res } = createMockReqRes({
      body: { email: 'nobody@bmsce.ac.in', password: 'InitialPass123!' },
    });

    await login(req, res);
    assert.equal(res.statusCode, 401);
    assert.equal(res._json.message, 'Invalid email or password');
  });

  await test('Login rejects missing or non-string credentials with HTTP 400', async () => {
    const { req, res } = createMockReqRes({
      body: { email: { $ne: '' }, password: '' },
    });

    await login(req, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res._json.success, false);
  });

  // 2. Protected routes & session restore (/api/auth/me)
  console.log('\n--- 2. Protected Routes, Session Restore & Token Validation ---');

  await test('authenticate rejects missing Authorization header with HTTP 401', async () => {
    const { req, res } = createMockReqRes({ headers: {} });
    let nextCalled = false;

    await authenticate(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  });

  await test('authenticate rejects expired JWT with HTTP 401', async () => {
    const expiredToken = jwt.sign(
      { userId: userId.toString(), organizationId: orgId.toString(), role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );

    const { req, res } = createMockReqRes({
      headers: { authorization: `Bearer ${expiredToken}` },
    });
    let nextCalled = false;

    await authenticate(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.match(res._json.message, /expired/i);
  });

  await test('authenticate rejects invalid/tampered JWT with HTTP 401', async () => {
    const { req, res } = createMockReqRes({
      headers: { authorization: 'Bearer invalid.jwt.token' },
    });
    let nextCalled = false;

    await authenticate(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  });

  await test('authenticate resolves live DB role (authoritative over stale JWT role claim)', async () => {
    // JWT says learner, DB says instructor
    const token = generateToken({
      _id: userId,
      organizationId: orgId,
      role: 'learner',
    });

    User.findById = () => ({
      select: async () => ({
        _id: userId,
        name: 'Updated Role User',
        email: 'user@bmsce.ac.in',
        role: 'instructor',
        organizationId: orgId,
      }),
    });

    const { req, res } = createMockReqRes({
      headers: { authorization: `Bearer ${token}` },
    });
    let nextCalled = false;

    await authenticate(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.user.role, 'instructor');
    assert.equal(req.user.organizationId, orgId.toString());
  });

  await test('GET /api/auth/me returns safe authenticated user + organization name', async () => {
    const { req, res } = createMockReqRes({
      user: {
        userId: userId.toString(),
        organizationId: orgId.toString(),
        role: 'admin',
        name: 'BMSCE Admin',
        email: 'admin@bmsce.ac.in',
      },
    });

    await getMe(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res._json.success, true);
    assert.equal(res._json.data.user.role, 'admin');
    assert.equal(res._json.data.user.organizationName, 'BMSCE');
    assert.equal(res._json.data.user.passwordHash, undefined);
  });

  // 3. Role-Based Authorization (RBAC)
  console.log('\n--- 3. Role-Based Access Control (admin / instructor / learner) ---');

  await test('authorize("admin", "instructor") denies learner with HTTP 403', () => {
    const middleware = authorize('admin', 'instructor');
    const { req, res } = createMockReqRes({
      user: { userId: userId.toString(), role: 'learner' },
    });
    let nextCalled = false;

    middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
  });

  await test('authorize("admin", "instructor") permits admin and instructor', () => {
    const middleware = authorize('admin', 'instructor');
    for (const role of ['admin', 'instructor']) {
      const { req, res } = createMockReqRes({ user: { userId: userId.toString(), role } });
      let nextCalled = false;
      middleware(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true);
    }
  });

  // 4. Password Change
  console.log('\n--- 4. Authenticated Password Change ---');

  await test('changePassword rejects incorrect current password with HTTP 401', async () => {
    User.findById = () => ({
      select: async () => mockUserRecord,
    });

    const { req, res } = createMockReqRes({
      user: { userId: userId.toString() },
      body: {
        currentPassword: 'WrongCurrentPassword!',
        newPassword: 'BrandNewPassword123!',
      },
    });

    await changePassword(req, res);
    assert.equal(res.statusCode, 401);
    assert.match(res._json.message, /Current password is incorrect/i);
  });

  await test('changePassword rejects new password shorter than 8 characters with HTTP 400', async () => {
    const { req, res } = createMockReqRes({
      user: { userId: userId.toString() },
      body: {
        currentPassword: 'InitialPass123!',
        newPassword: 'short',
      },
    });

    await changePassword(req, res);
    assert.equal(res.statusCode, 400);
    assert.match(res._json.message, /at least 8 characters/i);
  });

  await test('changePassword rejects reusing the same password with HTTP 400', async () => {
    const { req, res } = createMockReqRes({
      user: { userId: userId.toString() },
      body: {
        currentPassword: 'InitialPass123!',
        newPassword: 'InitialPass123!',
      },
    });

    await changePassword(req, res);
    assert.equal(res.statusCode, 400);
    assert.match(res._json.message, /different/i);
  });

  await test('changePassword verifies current password, hashes new password, and allows login with new password', async () => {
    User.findById = () => ({
      select: async () => mockUserRecord,
    });
    User.findOne = () => ({
      select: async () => mockUserRecord,
    });

    const { req, res } = createMockReqRes({
      user: { userId: userId.toString() },
      body: {
        currentPassword: 'InitialPass123!',
        newPassword: 'RotatedStrongPassword99!',
      },
    });

    await changePassword(req, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res._json.success, true);
    assert.notEqual(mockUserRecord.passwordHash, initialPasswordHash);
    assert.ok(mockUserRecord.passwordHash.startsWith('$2'));

    // Verify login fails with old password and succeeds with new password
    const oldAttempt = createMockReqRes({
      body: { email: 'admin@bmsce.ac.in', password: 'InitialPass123!' },
    });
    await login(oldAttempt.req, oldAttempt.res);
    assert.equal(oldAttempt.res.statusCode, 401);

    const newAttempt = createMockReqRes({
      body: { email: 'admin@bmsce.ac.in', password: 'RotatedStrongPassword99!' },
    });
    await login(newAttempt.req, newAttempt.res);
    assert.equal(newAttempt.res.statusCode, 200);
    assert.ok(newAttempt.res._json.data.token);
  });

  // Restore
  User.findOne = origUserFindOne;
  User.findById = origUserFindById;
  Organization.findById = origOrgFindById;
  if (prevJwtSecret !== undefined) {
    process.env.JWT_SECRET = prevJwtSecret;
  } else {
    delete process.env.JWT_SECRET;
  }

  console.log('\n============================================================');
  console.log(`Auth Test Results: ${passed} passed, ${failed} failed`);
  console.log('============================================================\n');

  if (failed > 0) process.exit(1);
}

runTests();
