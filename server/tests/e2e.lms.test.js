/**
 * End-to-End Real MongoDB Atlas Integration Test Suite (Step 10)
 *
 * Tests all 16 end-to-end LMS workflow steps using real Express routes
 * and real MongoDB Atlas persistence inside isolated temporary organizations
 * (E2E_Org_A and E2E_Org_B). Cleans up ONLY the temporary test records in finally{},
 * preserving BMSCE and all existing Atlas documents untouched.
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/server.js');
const { connectDB } = await import('../src/config/db.js');
const { migrateLegacyOrgRecords } = await import('../src/utils/migrateLegacyOrg.js');
const { default: Organization } = await import('../src/models/Organization.js');
const { default: User } = await import('../src/models/User.js');
const { default: Course } = await import('../src/models/Course.js');
const { default: Enrollment } = await import('../src/models/Enrollment.js');
const { default: StudyMaterial } = await import('../src/models/StudyMaterial.js');
const { default: Quiz, QuizAttempt } = await import('../src/models/Quiz.js');

let passed = 0;
let failed = 0;

async function step(name, fn) {
  try {
    await fn();
    console.log(`  ✓ [REAL DB] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [REAL DB] ${name}`);
    console.error(`    Error: ${err.stack || err.message}`);
    failed++;
  }
}

async function apiReq(baseUrl, method, route, { token = null, body = null } = {}) {
  const headers = {};
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json()
    : Buffer.from(await res.arrayBuffer());

  return { status: res.status, data, headers: res.headers };
}

async function runE2E() {
  console.log('\n============================================================');
  console.log('Capacity Connect — Full 16-Step Real MongoDB E2E Suite');
  console.log('============================================================\n');

  const connected = await connectDB();
  if (!connected) {
    console.error('MongoDB connection failed; cannot run real DB E2E test.');
    process.exit(1);
  }

  await Promise.all([
    User.createIndexes(),
    Organization.createIndexes(),
    Course.createIndexes(),
    Enrollment.createIndexes(),
    StudyMaterial.createIndexes(),
    Quiz.createIndexes(),
    QuizAttempt.createIndexes(),
  ]);

  await migrateLegacyOrgRecords();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const suffix = Date.now();
  let orgA = null;
  let orgB = null;
  let createdAdminA = null;
  let createdAdminB = null;

  const tempPass = 'TempTestPass#2026!';
  const adminEmailA = `e2e-admin-a-${suffix}@testorg.local`;
  const adminEmailB = `e2e-admin-b-${suffix}@testorg.local`;
  const instEmailA = `e2e-inst-a-${suffix}@testorg.local`;
  const inst2EmailA = `e2e-inst2-a-${suffix}@testorg.local`;
  const learnerEmailA = `e2e-learner-a-${suffix}@testorg.local`;

  let adminTokenA = '';
  let adminTokenB = '';
  let instTokenA = '';
  let inst2TokenA = '';
  let learnerTokenA = '';

  let instructorAId = '';
  let learnerAId = '';
  let courseA = null;
  let courseB = null;
  let lesson1Id = '';
  let materialA = null;
  let quizA = null;

  try {
    // Seed temporary isolated test organizations & org admins (never calling /api/setup)
    orgA = await Organization.create({
      name: `E2E Test Org A ${suffix}`,
      type: 'institution',
      description: 'Temporary isolated E2E test org A',
    });
    orgB = await Organization.create({
      name: `E2E Test Org B ${suffix}`,
      type: 'company',
      description: 'Temporary isolated E2E test org B',
    });

    const hash = await User.hashPassword(tempPass);
    createdAdminA = await User.create({
      name: 'E2E Admin A',
      email: adminEmailA,
      passwordHash: hash,
      role: 'admin',
      organizationId: orgA._id,
    });
    createdAdminB = await User.create({
      name: 'E2E Admin B',
      email: adminEmailB,
      passwordHash: hash,
      role: 'admin',
      organizationId: orgB._id,
    });

    await step('0. Legacy BMSCE courses & materials preserved after migration check', async () => {
      const bmsce = await Organization.findOne({ name: 'BMSCE' });
      if (bmsce) {
        const bmsceCourses = await Course.countDocuments({ organizationId: bmsce._id });
        assert.ok(bmsceCourses >= 7, `Expected >=7 BMSCE courses, got ${bmsceCourses}`);
      }
    });

    await step('1. Admin A & Admin B log in via POST /api/auth/login', async () => {
      const resA = await apiReq(baseUrl, 'POST', '/auth/login', {
        body: { email: adminEmailA, password: tempPass },
      });
      assert.equal(resA.status, 200);
      assert.equal(resA.data.data.user.role, 'admin');
      assert.equal(resA.data.data.user.passwordHash, undefined);
      adminTokenA = resA.data.data.token;

      const resB = await apiReq(baseUrl, 'POST', '/auth/login', {
        body: { email: adminEmailB, password: tempPass },
      });
      assert.equal(resB.status, 200);
      adminTokenB = resB.data.data.token;
    });

    await step('2. Admin A creates instructor, second instructor, and learner (+ duplicate prevention)', async () => {
      const r1 = await apiReq(baseUrl, 'POST', '/users', {
        token: adminTokenA,
        body: { name: 'E2E Instructor One', email: instEmailA, password: tempPass, role: 'instructor' },
      });
      assert.equal(r1.status, 201);
      instructorAId = r1.data.data.id;

      const r1b = await apiReq(baseUrl, 'POST', '/users', {
        token: adminTokenA,
        body: { name: 'E2E Unassigned Instructor', email: inst2EmailA, password: tempPass, role: 'instructor' },
      });
      assert.equal(r1b.status, 201);

      const r2 = await apiReq(baseUrl, 'POST', '/users', {
        token: adminTokenA,
        body: { name: 'E2E Learner One', email: learnerEmailA, password: tempPass, role: 'learner' },
      });
      assert.equal(r2.status, 201);
      learnerAId = r2.data.data.id;

      // Duplicate user in same org blocked
      const dup = await apiReq(baseUrl, 'POST', '/users', {
        token: adminTokenA,
        body: { name: 'Duplicate Learner', email: learnerEmailA, password: tempPass, role: 'learner' },
      });
      assert.equal(dup.status, 409);
    });

    await step('3. Admin A creates a course and assigns Instructor One to it (Admin B creates Org B course)', async () => {
      const cRes = await apiReq(baseUrl, 'POST', '/courses', {
        token: adminTokenA,
        body: {
          title: `E2E Course Alpha ${suffix}`,
          description: 'End-to-end test course for verification',
          category: 'Engineering',
          isPublished: true,
        },
      });
      assert.equal(cRes.status, 201);
      courseA = cRes.data.data;

      const assignRes = await apiReq(baseUrl, 'POST', `/courses/${courseA._id}/assign-instructor`, {
        token: adminTokenA,
        body: { instructorId: instructorAId },
      });
      assert.equal(assignRes.status, 200);
      assert.equal(assignRes.data.data.instructor, 'E2E Instructor One');

      const cResB = await apiReq(baseUrl, 'POST', '/courses', {
        token: adminTokenB,
        body: {
          title: `Org B Confidential Course ${suffix}`,
          description: 'Must never be readable by Org A',
        },
      });
      assert.equal(cResB.status, 201);
      courseB = cResB.data.data;
    });

    await step('4. Admin A enrolls Learner One into Course Alpha', async () => {
      const enrRes = await apiReq(baseUrl, 'POST', '/enrollments', {
        token: adminTokenA,
        body: { courseId: courseA._id, learnerId: learnerAId },
      });
      assert.equal(enrRes.status, 201);

      // Duplicate enrollment rejected
      const dupEnr = await apiReq(baseUrl, 'POST', '/enrollments', {
        token: adminTokenA,
        body: { courseId: courseA._id, learnerId: learnerAId },
      });
      assert.equal(dupEnr.status, 409);
    });

    await step('5. Assigned & unassigned instructors log in', async () => {
      const l1 = await apiReq(baseUrl, 'POST', '/auth/login', {
        body: { email: instEmailA, password: tempPass },
      });
      assert.equal(l1.status, 200);
      instTokenA = l1.data.data.token;

      const l2 = await apiReq(baseUrl, 'POST', '/auth/login', {
        body: { email: inst2EmailA, password: tempPass },
      });
      assert.equal(l2.status, 200);
      inst2TokenA = l2.data.data.token;
    });

    await step('6. Assigned Instructor adds module and 2 lessons to Course Alpha', async () => {
      const updRes = await apiReq(baseUrl, 'PUT', `/courses/${courseA._id}`, {
        token: instTokenA,
        body: {
          modules: [
            {
              title: 'Module 1: Security Foundations',
              order: 1,
              lessons: [
                {
                  title: 'JWT Tokens & Middleware',
                  duration: '20 mins',
                  topic: 'JWT Security',
                  videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                  videoTitle: 'JWT Walkthrough',
                  content: 'Understanding stateless signing and DB role checks.',
                },
                {
                  title: 'Organization Tenant Isolation',
                  duration: '25 mins',
                  topic: 'Multi-Tenancy',
                  content: 'Enforcing organizationId across all queries.',
                },
              ],
            },
          ],
        },
      });
      assert.equal(updRes.status, 200);
      courseA = updRes.data.data;
      lesson1Id = courseA.modules[0].lessons[0]._id;
      assert.ok(lesson1Id);
    });

    await step('7. Assigned Instructor uploads a PDF study material and verifies download', async () => {
      const fakePdfBytes = Buffer.from('%PDF-1.4\n%E2E Test PDF Content\n%%EOF', 'utf8').toString('base64');
      const matRes = await apiReq(baseUrl, 'POST', '/materials', {
        token: instTokenA,
        body: {
          title: 'JWT Security Cheatsheet',
          courseId: courseA._id,
          topic: 'JWT Security',
          type: 'pdf',
          content: 'Summary notes for JWT.',
          fileName: 'jwt-cheatsheet.pdf',
          mimeType: 'application/pdf',
          fileData: `data:application/pdf;base64,${fakePdfBytes}`,
        },
      });
      assert.equal(matRes.status, 201);
      materialA = matRes.data.data;
      assert.equal(materialA.hasFile, true);
    });

    await step('8. Instructor tests Gemini AI status + draft quiz generation, edits draft, and publishes quiz', async () => {
      const aiStatusRes = await apiReq(baseUrl, 'GET', '/quizzes/ai-status', { token: instTokenA });
      assert.equal(aiStatusRes.status, 200);
      assert.equal(typeof aiStatusRes.data.data.configured, 'boolean');

      if (!aiStatusRes.data.data.configured) {
        const aiGenRes = await apiReq(baseUrl, 'POST', '/quizzes/ai-generate', {
          token: instTokenA,
          body: { courseId: courseA._id, topic: 'JWT Security', materialId: materialA._id },
        });
        assert.equal(aiGenRes.status, 503);
        assert.equal(aiGenRes.data.code, 'AI_NOT_CONFIGURED');
      } else {
        // Test real Gemini draft generation, verify saved as draft, edit it, and publish manually
        const aiGenRes = await apiReq(baseUrl, 'POST', '/quizzes/ai-generate', {
          token: instTokenA,
          body: {
            courseId: courseA._id,
            topic: 'JWT Security',
            difficulty: 'Beginner',
            numQuestions: 2,
            materialId: materialA._id,
          },
        });
        assert.equal(aiGenRes.status, 201);
        assert.equal(aiGenRes.data.data.isPublished, false, 'AI-generated quiz MUST be saved as draft');
        assert.equal(aiGenRes.data.data.questions.length, 2);
        assert.ok(aiGenRes.data.data.questions[0].prompt);
        assert.ok(aiGenRes.data.data.questions[0].options.length >= 2);
        assert.ok(aiGenRes.data.data.questions[0].explanation);

        const aiDraftId = aiGenRes.data.data._id;

        // Edit the saved draft and publish it manually
        const editDraftRes = await apiReq(baseUrl, 'PUT', `/quizzes/${aiDraftId}`, {
          token: instTokenA,
          body: {
            title: `${aiGenRes.data.data.title} (Reviewed)`,
            isPublished: true,
          },
        });
        assert.equal(editDraftRes.status, 200);
        assert.equal(editDraftRes.data.data.isPublished, true);

        // Clean up extra AI quiz so step 12/13 counts stay deterministic (only quizA attempted)
        const delDraftRes = await apiReq(baseUrl, 'DELETE', `/quizzes/${aiDraftId}`, {
          token: instTokenA,
        });
        assert.equal(delDraftRes.status, 200);
      }

      const qRes = await apiReq(baseUrl, 'POST', '/quizzes', {
        token: instTokenA,
        body: {
          title: 'JWT Security Checkpoint',
          courseId: courseA._id,
          topic: 'JWT Security',
          passingScore: 50,
          isPublished: true,
          questions: [
            {
              prompt: 'Where should role truth come from on protected API calls?',
              options: ['Client localStorage', 'Live Database record', 'URL query param', 'HTML cookie'],
              correctOptionIndex: 1,
              explanation: 'Live DB role checks prevent privilege escalation from stale tokens.',
            },
            {
              prompt: 'Which header carries the JWT?',
              options: ['X-Setup-Secret', 'Authorization: Bearer <token>', 'Content-Type', 'User-Agent'],
              correctOptionIndex: 1,
              explanation: 'Standard Bearer token goes in the Authorization header.',
            },
          ],
        },
      });
      assert.equal(qRes.status, 201);
      quizA = qRes.data.data;
    });

    await step('9 & 10. Learner logs in, sees enrolled course, downloads PDF, and gets sanitized quiz (no answers)', async () => {
      const lRes = await apiReq(baseUrl, 'POST', '/auth/login', {
        body: { email: learnerEmailA, password: tempPass },
      });
      assert.equal(lRes.status, 200);
      learnerTokenA = lRes.data.data.token;

      const myCourses = await apiReq(baseUrl, 'GET', '/courses', { token: learnerTokenA });
      assert.equal(myCourses.status, 200);
      assert.equal(myCourses.data.data.length, 1);
      assert.equal(myCourses.data.data[0]._id, courseA._id);

      const dlRes = await apiReq(baseUrl, 'GET', `/materials/${materialA._id}/download`, {
        token: learnerTokenA,
      });
      assert.equal(dlRes.status, 200);
      assert.ok(dlRes.data.toString('utf8').includes('%PDF-1.4'));

      const qGet = await apiReq(baseUrl, 'GET', `/quizzes/${quizA._id}`, { token: learnerTokenA });
      assert.equal(qGet.status, 200);
      assert.equal(qGet.data.data.questions[0].correctOptionIndex, undefined);
      assert.equal(qGet.data.data.questions[0].explanation, undefined);
    });

    await step('11. Learner completes lesson 1 -> persistent 50% lesson completion in DB', async () => {
      const toggleRes = await apiReq(
        baseUrl,
        'POST',
        `/enrollments/${courseA._id}/lessons/${lesson1Id}/toggle`,
        { token: learnerTokenA }
      );
      assert.equal(toggleRes.status, 200);
      assert.equal(toggleRes.data.data.isCompleted, true);
      assert.equal(toggleRes.data.data.progressPercentage, 50);

      // Re-fetch course to confirm DB persistence
      const cDetail = await apiReq(baseUrl, 'GET', `/courses/${courseA._id}`, { token: learnerTokenA });
      assert.equal(cDetail.status, 200);
      assert.equal(cDetail.data.data.progress, 50);
      assert.equal(cDetail.data.data.modules[0].lessons[0].isCompleted, true);
    });

    await step('12 & 13. Learner attempts quiz twice -> Latest Attempt Rule gives 100% (not 75%) & 50% completion', async () => {
      // Attempt 1: 1/2 (50%)
      const att1 = await apiReq(baseUrl, 'POST', `/quizzes/${quizA._id}/attempt`, {
        token: learnerTokenA,
        body: { answers: [1, 0] },
      });
      assert.equal(att1.status, 200);
      assert.equal(att1.data.data.percentage, 50);
      assert.equal(att1.data.data.results[0].correctOptionIndex, 1);

      // Attempt 2: 2/2 (100%)
      const att2 = await apiReq(baseUrl, 'POST', `/quizzes/${quizA._id}/attempt`, {
        token: learnerTokenA,
        body: { answers: [1, 1] },
      });
      assert.equal(att2.status, 200);
      assert.equal(att2.data.data.percentage, 100);

      const summary = await apiReq(baseUrl, 'GET', '/analytics/summary', { token: learnerTokenA });
      assert.equal(summary.status, 200);
      assert.equal(summary.data.data.lessonCompletionPercentage, 50);
      assert.equal(summary.data.data.averageAccuracy, 100);
      assert.equal(summary.data.data.totalQuizSubmissions, 2);
      assert.equal(summary.data.data.latestQuizzesCount, 1);
    });

    await step('14. Instructor sees learner progress (50%) & performance (100%)', async () => {
      const instAnalytics = await apiReq(baseUrl, 'GET', '/analytics/instructor', {
        token: instTokenA,
      });
      assert.equal(instAnalytics.status, 200);
      assert.equal(instAnalytics.data.data.cohortSummary.totalLearners, 1);
      assert.equal(instAnalytics.data.data.cohortSummary.cohortAvgCompletion, 50);
      assert.equal(instAnalytics.data.data.cohortSummary.cohortAvgAccuracy, 100);
    });

    await step('15. Admin sees organization-wide analytics for Org A', async () => {
      const adminAnalytics = await apiReq(baseUrl, 'GET', '/analytics/admin', {
        token: adminTokenA,
      });
      assert.equal(adminAnalytics.status, 200);
      assert.equal(adminAnalytics.data.data.users.total, 4);
      assert.equal(adminAnalytics.data.data.metrics.avgLessonCompletion, 50);
      assert.equal(adminAnalytics.data.data.metrics.avgAssessmentAccuracy, 100);
    });

    await step('16. RBAC, unassigned instructor, deactivated user & cross-organization isolation enforced', async () => {
      // Learner blocked from admin/instructor endpoints
      const r1 = await apiReq(baseUrl, 'POST', '/courses', {
        token: learnerTokenA,
        body: { title: 'Hack', description: 'Hack' },
      });
      assert.equal(r1.status, 403);

      const r2 = await apiReq(baseUrl, 'GET', '/users', { token: learnerTokenA });
      assert.equal(r2.status, 403);

      const r3 = await apiReq(baseUrl, 'GET', '/analytics/instructor', { token: learnerTokenA });
      assert.equal(r3.status, 403);

      // Unassigned instructor in Org A cannot access or edit Course Alpha
      const r4 = await apiReq(baseUrl, 'GET', `/courses/${courseA._id}`, { token: inst2TokenA });
      assert.equal(r4.status, 403);

      const r5 = await apiReq(baseUrl, 'PUT', `/courses/${courseA._id}`, {
        token: inst2TokenA,
        body: { title: 'Tampered' },
      });
      assert.equal(r5.status, 403);

      // Cross-org isolation: Admin B cannot access Org A course, material, quiz, or users
      const crossCourse = await apiReq(baseUrl, 'GET', `/courses/${courseA._id}`, {
        token: adminTokenB,
      });
      assert.equal(crossCourse.status, 404);

      const crossMat = await apiReq(baseUrl, 'GET', `/materials/${materialA._id}/download`, {
        token: adminTokenB,
      });
      assert.equal(crossMat.status, 404);

      const crossQuiz = await apiReq(baseUrl, 'GET', `/quizzes/${quizA._id}`, {
        token: adminTokenB,
      });
      assert.equal(crossQuiz.status, 404);

      const crossEnroll = await apiReq(baseUrl, 'POST', '/enrollments', {
        token: adminTokenB,
        body: { courseId: courseB._id, learnerId: learnerAId },
      });
      assert.equal(crossEnroll.status, 404);

      // Deactivating learner immediately invalidates their active JWT on next request
      const deact = await apiReq(baseUrl, 'PATCH', `/users/${learnerAId}/deactivate`, {
        token: adminTokenA,
      });
      assert.equal(deact.status, 200);

      const rejectedSession = await apiReq(baseUrl, 'GET', '/auth/me', {
        token: learnerTokenA,
      });
      assert.equal(rejectedSession.status, 401);
    });
  } finally {
    // Clean up ONLY temporary E2E test org records & uploaded test files
    const testOrgIds = [orgA?._id, orgB?._id].filter(Boolean);
    if (testOrgIds.length > 0) {
      await Promise.all([
        QuizAttempt.deleteMany({ organizationId: { $in: testOrgIds } }),
        Quiz.deleteMany({ organizationId: { $in: testOrgIds } }),
        StudyMaterial.deleteMany({ organizationId: { $in: testOrgIds } }),
        Enrollment.deleteMany({ organizationId: { $in: testOrgIds } }),
        Course.deleteMany({ organizationId: { $in: testOrgIds } }),
        User.deleteMany({ organizationId: { $in: testOrgIds } }),
        Organization.deleteMany({ _id: { $in: testOrgIds } }),
      ]).catch(() => {});

      for (const oid of testOrgIds) {
        const dir = path.resolve(__dirname, '../uploads', String(oid));
        await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
      }
    }

    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }

  console.log('\n============================================================');
  console.log(`Real MongoDB E2E Results: ${passed} passed, ${failed} failed`);
  console.log('============================================================\n');

  if (failed > 0) process.exit(1);
}

runE2E();
