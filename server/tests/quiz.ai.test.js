/**
 * Isolated Mocked Unit Tests for AI Quiz Generation & Validation
 */

import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { getAiStatus, generateAiQuizDraft } from '../src/controllers/quiz.controller.js';
import Course from '../src/models/Course.js';

function createMockReqRes({ body = {}, user = null } = {}) {
  const req = { body, user };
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

async function run() {
  console.log('\n============================================================');
  console.log('Capacity Connect — AI Quiz Validation & Guards (MOCKED)');
  console.log('============================================================\n');

  const origGemini = process.env.GEMINI_API_KEY;
  const origOpenAI = process.env.OPENAI_API_KEY;
  const origCourseFindOne = Course.findOne;

  const orgId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const otherInstructorId = new mongoose.Types.ObjectId();
  const courseId = new mongoose.Types.ObjectId();

  await test('getAiStatus reports configured: false when no API key is set', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    const { req, res } = createMockReqRes();
    await getAiStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res._json.data.configured, false);
    assert.equal(res._json.data.provider, null);
  });

  await test('getAiStatus reports configured: true and provider: gemini without exposing API key', async () => {
    process.env.GEMINI_API_KEY = 'dummy_secret_key_never_expose';

    const { req, res } = createMockReqRes();
    await getAiStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res._json.data.configured, true);
    assert.equal(res._json.data.provider, 'gemini');
    assert.equal(JSON.stringify(res._json).includes('dummy_secret_key_never_expose'), false);
  });

  await test('generateAiQuizDraft fails gracefully with 503 AI_NOT_CONFIGURED when key is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    const { req, res } = createMockReqRes({
      user: { userId: userId.toString(), organizationId: orgId.toString(), role: 'admin' },
      body: { courseId: courseId.toString(), topic: 'HTTP' },
    });

    await generateAiQuizDraft(req, res, (e) => { throw e; });
    assert.equal(res.statusCode, 503);
    assert.equal(res._json.code, 'AI_NOT_CONFIGURED');
  });

  await test('generateAiQuizDraft rejects invalid courseId with HTTP 400', async () => {
    process.env.GEMINI_API_KEY = 'dummy_secret_key';

    const { req, res } = createMockReqRes({
      user: { userId: userId.toString(), organizationId: orgId.toString(), role: 'admin' },
      body: { courseId: 'not-an-object-id', topic: 'HTTP' },
    });

    await generateAiQuizDraft(req, res, (e) => { throw e; });
    assert.equal(res.statusCode, 400);
  });

  await test('generateAiQuizDraft rejects unassigned instructor with HTTP 403', async () => {
    process.env.GEMINI_API_KEY = 'dummy_secret_key';
    Course.findOne = async () => ({
      _id: courseId,
      title: 'Web Architecture',
      organizationId: orgId,
      instructorId: otherInstructorId,
      assignedInstructors: [otherInstructorId],
    });

    const { req, res } = createMockReqRes({
      user: { userId: userId.toString(), organizationId: orgId.toString(), role: 'instructor' },
      body: { courseId: courseId.toString(), topic: 'HTTP' },
    });

    await generateAiQuizDraft(req, res, (e) => { throw e; });
    assert.equal(res.statusCode, 403);
  });

  await test('generateAiQuizDraft rejects missing topic when no materialId is supplied', async () => {
    process.env.GEMINI_API_KEY = 'dummy_secret_key';
    Course.findOne = async () => ({
      _id: courseId,
      title: 'Web Architecture',
      organizationId: orgId,
      instructorId: userId,
      assignedInstructors: [userId],
    });

    const { req, res } = createMockReqRes({
      user: { userId: userId.toString(), organizationId: orgId.toString(), role: 'instructor' },
      body: { courseId: courseId.toString(), topic: '   ' },
    });

    await generateAiQuizDraft(req, res, (e) => { throw e; });
    assert.equal(res.statusCode, 400);
  });

  Course.findOne = origCourseFindOne;
  if (origGemini !== undefined) process.env.GEMINI_API_KEY = origGemini;
  else delete process.env.GEMINI_API_KEY;
  if (origOpenAI !== undefined) process.env.OPENAI_API_KEY = origOpenAI;
  else delete process.env.OPENAI_API_KEY;

  console.log('\n============================================================');
  console.log(`AI Quiz Test Results: ${passed} passed, ${failed} failed`);
  console.log('============================================================\n');
  if (failed > 0) process.exit(1);
}

run();
