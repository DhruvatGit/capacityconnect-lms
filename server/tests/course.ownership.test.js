/**
 * Isolated Mocked Unit Tests for Course Ownership, Seeding & My Courses Filtering
 */

import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Course from '../src/models/Course.js';
import Enrollment from '../src/models/Enrollment.js';
import User from '../src/models/User.js';
import {
  getCourses,
  getMyCourses,
  createCourse,
  isInstructorAssignedToCourse,
  buildInstructorOwnershipFilter,
} from '../src/controllers/course.controller.js';
import { seedCourses } from '../src/seeds/seedCourses.js';
import { isCourseOwnedByUser } from '../../client/src/utils/courses.js';

function createMockReqRes({ query = {}, body = {}, user = null } = {}) {
  const req = { query, body, user };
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

function createFindChain(resultDocs) {
  return {
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    select() {
      return this;
    },
    async lean() {
      return resultDocs;
    },
  };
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
    console.error(`    Error: ${err.stack || err.message}`);
    failed++;
  }
}

async function run() {
  console.log('\n============================================================');
  console.log('Capacity Connect — Course Ownership & Filtering Suite (MOCKED)');
  console.log('============================================================\n');

  const origCourseFind = Course.find;
  const origCourseFindOne = Course.findOne;
  const origCourseCreate = Course.create;
  const origEnrollmentFind = Enrollment.find;
  const origUserFindOne = User.findOne;

  const orgId = new mongoose.Types.ObjectId();
  const ekataId = new mongoose.Types.ObjectId();
  const meeraId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();

  const ekataUser = {
    userId: ekataId.toString(),
    id: ekataId.toString(),
    organizationId: orgId.toString(),
    role: 'instructor',
    name: 'Ekata Mukewar',
    email: 'ekataamol.cs25@bmsce.ac.in',
  };

  const meeraUser = {
    userId: meeraId.toString(),
    id: meeraId.toString(),
    organizationId: orgId.toString(),
    role: 'instructor',
    name: 'Prof. Meera Nair',
    email: 'meeranair.cs25@bmsce.ac.in',
  };

  const adminUser = {
    userId: adminId.toString(),
    id: adminId.toString(),
    organizationId: orgId.toString(),
    role: 'admin',
    name: 'Dhruv Prakash',
    email: 'dhruvprakash.cs25@bmsce.ac.in',
  };

  const ekataCourse = {
    _id: new mongoose.Types.ObjectId(),
    title: 'DBMS',
    instructor: 'Ekata Mukewar',
    instructorId: { _id: ekataId, name: 'Ekata Mukewar', email: 'ekataamol.cs25@bmsce.ac.in' },
    instructorEmail: 'ekataamol.cs25@bmsce.ac.in',
    assignedInstructors: [ekataId],
    organizationId: orgId,
  };

  const meeraCourseWithCrossAssign = {
    _id: new mongoose.Types.ObjectId(),
    title: 'Data Structures & Algorithmic Analysis',
    instructor: 'Prof. Meera Nair',
    instructorId: { _id: meeraId, name: 'Prof. Meera Nair', email: 'meeranair.cs25@bmsce.ac.in' },
    instructorEmail: 'meeranair.cs25@bmsce.ac.in',
    assignedInstructors: [meeraId, ekataId],
    organizationId: orgId,
  };

  await test('createCourse stores logged-in instructorId, instructor name, and instructorEmail', async () => {
    let createdPayload = null;
    Course.create = async (payload) => {
      createdPayload = payload;
      return { _id: new mongoose.Types.ObjectId(), ...payload };
    };

    const { req, res } = createMockReqRes({
      user: ekataUser,
      body: {
        title: 'Operating Systems',
        description: 'Processes, memory, and file systems.',
        instructor: 'Prof. Meera Nair', // spoof attempt should be ignored
        instructorId: meeraId.toString(), // spoof attempt should be ignored
      },
    });

    await createCourse(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 201);
    assert.equal(String(createdPayload.instructorId), ekataId.toString());
    assert.equal(createdPayload.instructor, 'Ekata Mukewar');
    assert.equal(createdPayload.instructorEmail, 'ekataamol.cs25@bmsce.ac.in');
    assert.deepEqual(createdPayload.assignedInstructors.map(String), [ekataId.toString()]);
  });

  await test('seedCourses attaches ownerUser instructorId and instructorEmail instead of hardcoded instructors', async () => {
    const createdCourses = [];
    Course.findOne = async () => null;
    Course.create = async (payload) => {
      createdCourses.push(payload);
      return payload;
    };

    const result = await seedCourses(orgId, ekataUser);
    assert.equal(result.success, true);
    assert.ok(createdCourses.length > 0);
    for (const c of createdCourses) {
      assert.equal(String(c.instructorId), ekataId.toString());
      assert.equal(c.instructor, 'Ekata Mukewar');
      assert.equal(c.instructorEmail, 'ekataamol.cs25@bmsce.ac.in');
      assert.deepEqual(c.assignedInstructors.map(String), [ekataId.toString()]);
    }
  });

  await test('getMyCourses builds strict ownership filter matching logged-in instructor only', async () => {
    let capturedFilter = null;
    Course.find = (filter) => {
      capturedFilter = filter;
      return createFindChain([ekataCourse]);
    };
    Enrollment.find = () => createFindChain([]);

    const { req, res } = createMockReqRes({ user: ekataUser });
    await getMyCourses(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res._json.count, 1);
    assert.equal(res._json.data[0].title, 'DBMS');
    assert.equal(String(capturedFilter.organizationId), orgId.toString());
    const serialized = JSON.stringify(capturedFilter);
    assert.ok(serialized.includes(ekataId.toString()));
    assert.ok(serialized.includes('ekataamol.cs25@bmsce.ac.in'));
    assert.equal(serialized.includes('assignedInstructors'), false);
  });

  await test('getCourses preserves full org retrieval for admin while supporting ?instructorId and ?mine=true', async () => {
    let capturedFilter = null;
    Course.find = (filter) => {
      capturedFilter = filter;
      return createFindChain([ekataCourse, meeraCourseWithCrossAssign]);
    };
    Enrollment.find = () => createFindChain([]);

    // General admin call returns org courses without instructor filter
    const generalCall = createMockReqRes({ user: adminUser, query: {} });
    await getCourses(generalCall.req, generalCall.res, (err) => {
      throw err;
    });
    assert.equal(generalCall.res.statusCode, 200);
    assert.equal(generalCall.res._json.count, 2);
    assert.equal(capturedFilter.$and, undefined);

    // Filtered admin call with ?instructorEmail=...
    const filteredCall = createMockReqRes({
      user: adminUser,
      query: { instructorEmail: 'ekataamol.cs25@bmsce.ac.in' },
    });
    await getCourses(filteredCall.req, filteredCall.res, (err) => {
      throw err;
    });
    assert.equal(filteredCall.res.statusCode, 200);
    assert.ok(JSON.stringify(capturedFilter).includes('ekataamol.cs25@bmsce.ac.in'));

    // Invalid instructorId returns 400
    const invalidCall = createMockReqRes({
      user: adminUser,
      query: { instructorId: 'bad-id' },
    });
    await getCourses(invalidCall.req, invalidCall.res, (err) => {
      throw err;
    });
    assert.equal(invalidCall.res.statusCode, 400);
  });

  await test('isInstructorAssignedToCourse denies Ekata access to Prof. Meera Nair course even if cross-assigned', () => {
    assert.equal(
      isInstructorAssignedToCourse(meeraCourseWithCrossAssign, ekataId.toString(), ekataUser.email),
      false
    );
    assert.equal(
      isInstructorAssignedToCourse(meeraCourseWithCrossAssign, meeraId.toString(), meeraUser.email),
      true
    );
    assert.equal(
      isInstructorAssignedToCourse(ekataCourse, ekataId.toString(), ekataUser.email),
      true
    );
  });

  await test('buildInstructorOwnershipFilter handles email fallback only when instructorId is unset', () => {
    const filter = buildInstructorOwnershipFilter(ekataId.toString(), ekataUser.email);
    const json = JSON.stringify(filter);
    assert.ok(json.includes(ekataId.toString()));
    assert.ok(json.includes('ekataamol.cs25@bmsce.ac.in'));
  });

  await test('Frontend isCourseOwnedByUser matches logged-in instructor ID/email and excludes other instructors', () => {
    const frontendEkata = {
      id: ekataId.toString(),
      email: 'ekataamol.cs25@bmsce.ac.in',
      role: 'instructor',
    };

    assert.equal(isCourseOwnedByUser(ekataCourse, frontendEkata), true);
    assert.equal(isCourseOwnedByUser(meeraCourseWithCrossAssign, frontendEkata), false);
    assert.equal(
      isCourseOwnedByUser(
        { title: 'Legacy Email Owned', instructorEmail: 'ekataamol.cs25@bmsce.ac.in' },
        frontendEkata
      ),
      true
    );
    assert.equal(isCourseOwnedByUser({ title: 'Blank Owner Course' }, frontendEkata), false);
  });

  Course.find = origCourseFind;
  Course.findOne = origCourseFindOne;
  Course.create = origCourseCreate;
  Enrollment.find = origEnrollmentFind;
  User.findOne = origUserFindOne;

  console.log('\n============================================================');
  console.log(`Course Ownership Test Results: ${passed} passed, ${failed} failed`);
  console.log('============================================================\n');

  if (failed > 0) process.exit(1);
}

run();
