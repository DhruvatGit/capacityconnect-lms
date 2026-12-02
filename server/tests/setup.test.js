/**
 * Automated Test Suite for Capacity Connect Initial Setup
 *
 * ALL TESTS IN THIS FILE ARE EXCLUSIVELY MOCKED.
 * No real network calls or live MongoDB Atlas mutations are performed.
 *
 * Test Categories:
 *   1. Setup Secret & Configuration (Fail-Closed & Constant-Time)
 *   2. Input Type & Schema Validation
 *   3. Missing Database Connection Handling
 *   4. Setup Status Route Diagnostic Safety
 *   5. Successful Initial Setup (Fresh State)
 *   6. Repeated Setup Prevention (Post-Completion)
 *   7. Concurrency & Duplicate Prevention (E11000 Race Handling)
 *   8. Crash Recovery Scenarios (Interrupted at Step 1, Step 2, Step 3)
 *   9. Password Protection (Never Silently Overwrite Admin Password)
 *  10. Conflicting Retry Rejection
 *  11. In-Memory IP Rate Limiting (5 requests / 15 mins per IP)
 *  12. User Model Password Minimum (8 chars) Alignment
 */

import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { initialSetup, setupStatus, InitState } from '../src/controllers/setup.controller.js';
import { setupRateLimiter, _resetRateLimiter } from '../src/middleware/setupRateLimiter.js';
import Organization from '../src/models/Organization.js';
import User from '../src/models/User.js';

// Helper to create mock Express req & res objects
function createMockReqRes({
  method = 'POST',
  body = {},
  headers = {},
  ip = '127.0.0.1',
} = {}) {
  const req = {
    method,
    body,
    headers: { ...headers },
    ip,
    socket: { remoteAddress: ip },
  };

  const res = {
    statusCode: 200,
    headersSent: false,
    _headers: {},
    _json: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(key, value) {
      this._headers[key.toLowerCase()] = value;
      return this;
    },
    getHeader(key) {
      return this._headers[key.toLowerCase()];
    },
    json(data) {
      this._json = data;
      this.headersSent = true;
      return this;
    },
  };

  return { req, res };
}

// Valid base payload for tests
const VALID_PAYLOAD = {
  orgName: 'Capacity Institute',
  orgType: 'institution',
  orgDescription: 'Empowering future leaders with scalable education.',
  adminName: 'Chief Administrator',
  adminEmail: 'admin@capacityconnect.org',
  adminPassword: 'SecureAdminPassword123!',
};

let passedCount = 0;
let failedCount = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✓ [MOCKED] ${name}`);
    passedCount++;
  } catch (err) {
    console.error(`  ✗ [MOCKED] ${name}`);
    console.error(`    Error: ${err.message}`);
    failedCount++;
  }
}

async function runAllTests() {
  console.log('\n============================================================');
  console.log('Capacity Connect — Initial Setup Test Suite (MOCKED)');
  console.log('Environment: Isolated / Zero Live Database Interactions');
  console.log('============================================================\n');

  // Save original methods for restoration
  const origFindOne = InitState.findOne;
  const origCreate = InitState.create;
  const origFindOneAndUpdate = InitState.findOneAndUpdate;
  const origUpdateOne = InitState.updateOne;
  const origOrgFindById = Organization.findById;
  const origOrgCreate = Organization.create;
  const origUserFindById = User.findById;
  const origUserFindOne = User.findOne;
  const origUserCreate = User.create;
  const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');

  const setMockReadyState = (state) => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: state,
      configurable: true,
      writable: true,
    });
  };

  // Default mock readyState to 1 (connected)
  setMockReadyState(1);

  // Group 1: Setup Secret & Configuration
  console.log('--- 1. Setup Secret & Header Validation ---');

  await test('Fails closed with HTTP 503 if SETUP_SECRET is not configured', async () => {
    const oldSecret = process.env.SETUP_SECRET;
    delete process.env.SETUP_SECRET;

    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': 'any-secret' },
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res._json.success, false);
    assert.match(res._json.message, /not configured/i);

    process.env.SETUP_SECRET = oldSecret;
  });

  process.env.SETUP_SECRET = 'CorrectSuperSecretKey456!';

  await test('Rejects request with HTTP 403 when X-Setup-Secret header is missing', async () => {
    const { req, res } = createMockReqRes({
      headers: {},
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);
    assert.equal(res.statusCode, 403);
    assert.equal(res._json.success, false);
  });

  await test('Rejects request with HTTP 403 when X-Setup-Secret header is incorrect', async () => {
    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': 'WrongSecretKey789!' },
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);
    assert.equal(res.statusCode, 403);
    assert.equal(res._json.success, false);
  });

  // Group 2: Input Validation
  console.log('\n--- 2. Input Type & Value Validation ---');

  await test('Rejects non-string orgName with HTTP 400', async () => {
    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: { ...VALID_PAYLOAD, orgName: { complex: 'object' } },
    });
    await initialSetup(req, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res._json.success, false);
  });

  await test('Rejects invalid orgType with HTTP 400', async () => {
    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: { ...VALID_PAYLOAD, orgType: 'government' },
    });
    await initialSetup(req, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res._json.success, false);
  });

  await test('Rejects invalid adminEmail with HTTP 400', async () => {
    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: { ...VALID_PAYLOAD, adminEmail: 'not-an-email' },
    });
    await initialSetup(req, res);
    assert.equal(res.statusCode, 400);
  });

  await test('Rejects password shorter than 8 characters with HTTP 400', async () => {
    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: { ...VALID_PAYLOAD, adminPassword: 'short' },
    });
    await initialSetup(req, res);
    assert.equal(res.statusCode, 400);
  });

  // Group 3: Database Readiness
  console.log('\n--- 3. Database Connection Readiness ---');

  await test('Returns HTTP 503 when database is not connected (readyState !== 1)', async () => {
    setMockReadyState(0); // disconnected
    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: VALID_PAYLOAD,
    });
    await initialSetup(req, res);
    assert.equal(res.statusCode, 503);
    assert.match(res._json.message, /Database service is currently unavailable/);
    setMockReadyState(1); // restore
  });

  // Group 4: Setup Status Route
  console.log('\n--- 4. GET /api/setup/status Diagnostic Safety ---');

  await test('Status returns state: not_started without exposing IDs or secrets', async () => {
    InitState.findOne = async () => null;

    const { req, res } = createMockReqRes({ method: 'GET' });
    await setupStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res._json.data, { initialized: false, state: 'not_started' });
  });

  await test('Status returns state: in_progress with recoverable flag (no IDs or names)', async () => {
    InitState.findOne = async () => ({
      key: 'init',
      state: 'in_progress',
      organizationId: new mongoose.Types.ObjectId(),
      adminId: new mongoose.Types.ObjectId(),
      orgName: 'Secret Org',
    });

    const { req, res } = createMockReqRes({ method: 'GET' });
    await setupStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res._json.data, {
      initialized: false,
      state: 'in_progress',
      recoverable: true,
    });
    assert.equal(res._json.data.organizationId, undefined);
    assert.equal(res._json.data.orgName, undefined);
  });

  await test('Status returns state: completed when locked', async () => {
    InitState.findOne = async () => ({
      key: 'init',
      state: 'completed',
    });

    const { req, res } = createMockReqRes({ method: 'GET' });
    await setupStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res._json.data, {
      initialized: true,
      state: 'completed',
    });
  });

  // Group 5: Successful Fresh Initial Setup
  console.log('\n--- 5. Fresh Setup Execution ---');

  await test('Successfully initializes organization and admin with role "admin"', async () => {
    let savedState = null;
    let savedOrg = null;
    let savedUser = null;

    InitState.findOne = async () => savedState;
    InitState.create = async (doc) => {
      savedState = { ...doc };
      return savedState;
    };
    InitState.findOneAndUpdate = async (filter, update) => {
      if (update.$set) {
        Object.assign(savedState, update.$set);
      }
      return savedState;
    };

    Organization.findById = async (id) => (savedOrg && savedOrg._id.equals(id) ? savedOrg : null);
    Organization.create = async (doc) => {
      savedOrg = {
        _id: doc._id,
        name: doc.name,
        type: doc.type,
        description: doc.description,
        createdAt: new Date(),
      };
      return savedOrg;
    };

    User.findById = () => ({
      select: async () => null,
    });
    User.findOne = () => ({
      select: async () => null,
    });
    User.create = async (doc) => {
      savedUser = {
        _id: doc._id,
        name: doc.name,
        email: doc.email,
        role: doc.role,
        organizationId: doc.organizationId,
        createdAt: new Date(),
        passwordHash: doc.passwordHash,
      };
      return savedUser;
    };

    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res._json.success, true);
    assert.equal(savedState.state, 'completed');
    assert.equal(res._json.data.admin.role, 'admin');
    assert.equal(res._json.data.admin.passwordHash, undefined);
    assert.equal(res._json.data.organization.name, VALID_PAYLOAD.orgName);
  });

  // Group 6: Repeated Setup Prevention
  console.log('\n--- 6. Repeated Setup Prevention ---');

  await test('Rejects setup with HTTP 409 when already completed', async () => {
    InitState.findOne = async () => ({
      key: 'init',
      state: 'completed',
    });

    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);
    assert.equal(res.statusCode, 409);
    assert.match(res._json.message, /already been initialized/);
  });

  // Group 7: Concurrency & Duplicate Prevention
  console.log('\n--- 7. Concurrency & Unique Key Race Handling ---');

  await test('Concurrent request losing InitState race falls back to in_progress document', async () => {
    const plannedOrgId = new mongoose.Types.ObjectId();
    const plannedAdminId = new mongoose.Types.ObjectId();

    let createdState = {
      key: 'init',
      state: 'in_progress',
      organizationId: plannedOrgId,
      adminId: plannedAdminId,
      orgName: VALID_PAYLOAD.orgName,
      orgType: VALID_PAYLOAD.orgType,
      adminEmail: VALID_PAYLOAD.adminEmail.toLowerCase(),
      adminName: VALID_PAYLOAD.adminName,
    };

    let firstRead = true;
    InitState.findOne = async () => {
      if (firstRead) {
        firstRead = false;
        return null; // Simulates concurrent window where document is not yet found
      }
      return createdState;
    };

    InitState.create = async () => {
      const err = new Error('E11000 duplicate key error collection');
      err.code = 11000;
      throw err;
    };

    InitState.findOneAndUpdate = async (filter, update) => {
      Object.assign(createdState, update.$set);
      return createdState;
    };

    const mockOrg = {
      _id: plannedOrgId,
      name: VALID_PAYLOAD.orgName,
      type: VALID_PAYLOAD.orgType,
      description: VALID_PAYLOAD.orgDescription,
    };
    Organization.findById = async () => mockOrg;

    const mockAdmin = {
      _id: plannedAdminId,
      name: VALID_PAYLOAD.adminName,
      email: VALID_PAYLOAD.adminEmail.toLowerCase(),
      role: 'admin',
      organizationId: plannedOrgId,
      comparePassword: async () => true,
    };
    User.findById = () => ({
      select: async () => mockAdmin,
    });

    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);
    assert.equal(res.statusCode, 201);
    assert.equal(createdState.state, 'completed');
  });

  // Group 8: Interrupted Setup and Crash Recovery
  console.log('\n--- 8. Crash Recovery Scenarios ---');

  await test('Recovery Scenario A: Interrupted before Org creation (creates Org and Admin)', async () => {
    const orgId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();

    const stateDoc = {
      key: 'init',
      state: 'in_progress',
      organizationId: orgId,
      adminId: adminId,
      orgName: VALID_PAYLOAD.orgName,
      orgType: VALID_PAYLOAD.orgType,
      adminEmail: VALID_PAYLOAD.adminEmail.toLowerCase(),
      adminName: VALID_PAYLOAD.adminName,
    };

    InitState.findOne = async () => stateDoc;
    InitState.findOneAndUpdate = async (filter, update) => {
      Object.assign(stateDoc, update.$set);
      return stateDoc;
    };

    let createdOrg = null;
    Organization.findById = async () => null; // Org doesn't exist yet
    Organization.create = async (doc) => {
      createdOrg = { ...doc };
      return createdOrg;
    };

    let createdUser = null;
    User.findById = () => ({
      select: async () => null,
    });
    User.findOne = () => ({
      select: async () => null,
    });
    User.create = async (doc) => {
      createdUser = { ...doc };
      return createdUser;
    };

    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(createdOrg._id, orgId);
    assert.equal(createdUser._id, adminId);
    assert.equal(stateDoc.state, 'completed');
  });

  await test('Recovery Scenario B: Interrupted after Org creation, before Admin creation (reuses Org)', async () => {
    const orgId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();

    const stateDoc = {
      key: 'init',
      state: 'in_progress',
      organizationId: orgId,
      adminId: adminId,
      orgName: VALID_PAYLOAD.orgName,
      orgType: VALID_PAYLOAD.orgType,
      adminEmail: VALID_PAYLOAD.adminEmail.toLowerCase(),
      adminName: VALID_PAYLOAD.adminName,
    };

    InitState.findOne = async () => stateDoc;
    InitState.findOneAndUpdate = async (filter, update) => {
      Object.assign(stateDoc, update.$set);
      return stateDoc;
    };

    let orgCreateCalled = false;
    Organization.findById = async () => ({
      _id: orgId,
      name: VALID_PAYLOAD.orgName,
      type: VALID_PAYLOAD.orgType,
    });
    Organization.create = async () => {
      orgCreateCalled = true;
    };

    let createdUser = null;
    User.findById = () => ({
      select: async () => null,
    });
    User.findOne = () => ({
      select: async () => null,
    });
    User.create = async (doc) => {
      createdUser = { ...doc };
      return createdUser;
    };

    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(orgCreateCalled, false, 'Should NOT create a second organization');
    assert.equal(createdUser._id, adminId);
    assert.equal(stateDoc.state, 'completed');
  });

  await test('Recovery Scenario C: Interrupted after Admin creation (reuses Org and Admin, checks password)', async () => {
    const orgId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();

    const stateDoc = {
      key: 'init',
      state: 'in_progress',
      organizationId: orgId,
      adminId: adminId,
      orgName: VALID_PAYLOAD.orgName,
      orgType: VALID_PAYLOAD.orgType,
      adminEmail: VALID_PAYLOAD.adminEmail.toLowerCase(),
      adminName: VALID_PAYLOAD.adminName,
    };

    InitState.findOne = async () => stateDoc;
    InitState.findOneAndUpdate = async (filter, update) => {
      Object.assign(stateDoc, update.$set);
      return stateDoc;
    };

    Organization.findById = async () => ({
      _id: orgId,
      name: VALID_PAYLOAD.orgName,
      type: VALID_PAYLOAD.orgType,
    });

    let userCreateCalled = false;
    User.findById = () => ({
      select: async () => ({
        _id: adminId,
        name: VALID_PAYLOAD.adminName,
        email: VALID_PAYLOAD.adminEmail.toLowerCase(),
        role: 'admin',
        organizationId: orgId,
        comparePassword: async (pwd) => pwd === VALID_PAYLOAD.adminPassword,
      }),
    });
    User.create = async () => {
      userCreateCalled = true;
    };

    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(userCreateCalled, false, 'Should NOT create duplicate admin');
    assert.equal(stateDoc.state, 'completed');
  });

  // Group 9: Password Protection
  console.log('\n--- 9. Admin Password Overwrite Protection ---');

  await test('Rejects retry with HTTP 409 if existing admin has a different password', async () => {
    const orgId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();

    const stateDoc = {
      key: 'init',
      state: 'in_progress',
      organizationId: orgId,
      adminId: adminId,
      orgName: VALID_PAYLOAD.orgName,
      orgType: VALID_PAYLOAD.orgType,
      adminEmail: VALID_PAYLOAD.adminEmail.toLowerCase(),
      adminName: VALID_PAYLOAD.adminName,
    };

    InitState.findOne = async () => stateDoc;
    Organization.findById = async () => ({
      _id: orgId,
      name: VALID_PAYLOAD.orgName,
      type: VALID_PAYLOAD.orgType,
    });

    User.findById = () => ({
      select: async () => ({
        _id: adminId,
        comparePassword: async () => false, // Password mismatch!
      }),
    });

    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: VALID_PAYLOAD,
    });

    await initialSetup(req, res);
    assert.equal(res.statusCode, 409);
    assert.match(res._json.message, /different password/);
  });

  // Group 10: Conflicting Retry Details
  console.log('\n--- 10. Conflicting Retry Rejection ---');

  await test('Rejects retry with HTTP 409 when orgName conflicts with in-progress state', async () => {
    const stateDoc = {
      key: 'init',
      state: 'in_progress',
      organizationId: new mongoose.Types.ObjectId(),
      adminId: new mongoose.Types.ObjectId(),
      orgName: 'Original Org Name',
      orgType: VALID_PAYLOAD.orgType,
      adminEmail: VALID_PAYLOAD.adminEmail.toLowerCase(),
      adminName: VALID_PAYLOAD.adminName,
    };

    InitState.findOne = async () => stateDoc;

    const { req, res } = createMockReqRes({
      headers: { 'x-setup-secret': process.env.SETUP_SECRET },
      body: { ...VALID_PAYLOAD, orgName: 'Different Org Name' },
    });

    await initialSetup(req, res);
    assert.equal(res.statusCode, 409);
    assert.match(res._json.message, /conflicting details/);
  });

  // Group 11: In-Memory Rate Limiting
  console.log('\n--- 11. In-Memory IP Rate Limiting ---');

  await test('Allows up to 5 attempts per IP and blocks 6th attempt with HTTP 429', () => {
    _resetRateLimiter();

    const ip = '192.168.1.100';
    for (let i = 1; i <= 5; i++) {
      const { req, res } = createMockReqRes({ ip });
      let nextCalled = false;
      setupRateLimiter(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true, `Attempt ${i} should succeed`);
    }

    // 6th attempt should be blocked
    const { req, res } = createMockReqRes({ ip });
    let nextCalled = false;
    setupRateLimiter(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false, '6th attempt must be blocked');
    assert.equal(res.statusCode, 429);
    assert.match(res._json.message, /Too many setup attempts/);
    assert.ok(res.getHeader('retry-after') > 0);

    // Another IP should still be allowed
    const otherIpReq = createMockReqRes({ ip: '192.168.1.101' });
    let otherNextCalled = false;
    setupRateLimiter(otherIpReq.req, otherIpReq.res, () => {
      otherNextCalled = true;
    });
    assert.equal(otherNextCalled, true, 'Different IP should not be blocked');

    _resetRateLimiter();
  });

  // Group 12: User Model Password Minimum (8 chars) Alignment
  console.log('\n--- 12. User Model Password Minimum (8 chars) Alignment ---');

  await test('User.hashPassword rejects password shorter than 8 characters', async () => {
    await assert.rejects(
      async () => {
        await User.hashPassword('1234567'); // 7 chars
      },
      /Password must be at least 8 characters long/
    );
  });

  await test('User.hashPassword succeeds for password with 8 characters', async () => {
    const hash = await User.hashPassword('12345678');
    assert.ok(hash.startsWith('$2'));
  });

  // Restore mocks
  InitState.findOne = origFindOne;
  InitState.create = origCreate;
  InitState.findOneAndUpdate = origFindOneAndUpdate;
  InitState.updateOne = origUpdateOne;
  Organization.findById = origOrgFindById;
  Organization.create = origOrgCreate;
  User.findById = origUserFindById;
  User.findOne = origUserFindOne;
  User.create = origUserCreate;
  if (origReadyState) {
    Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
  }

  console.log('\n============================================================');
  console.log(`Test Results: ${passedCount} passed, ${failedCount} failed`);
  console.log('============================================================\n');

  if (failedCount > 0) {
    process.exit(1);
  }
}

runAllTests();
