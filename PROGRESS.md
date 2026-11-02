# PROGRESS.md — Milestones & Task Checklist

## 1. Development Timeline Overview (2–4 Week Plan)

```
[ Week 1 ] Foundation, Organizations, Authentication & Tenant Isolation
    │
[ Week 2 ] Course Management, Modules, Lessons & Organization Catalog
    │
[ Week 3 ] Enrollment, Lesson Completion, Secure Assessment & Backend Grading
    │
[ Week 4 ] Focused Dashboards (Completion % & Topic Accuracy), Polish & Viva Prep
```

---

## 2. Milestone Checklist

### Milestone 1: Foundation, Organizations & Authentication (Week 1)
- [x] Initialize repository structure (`/client` with Vite + React + Tailwind, `/server` with Node + Express).
- [x] Configure MongoDB connection via Mongoose.
- [x] Create `Organization` Mongoose model (supporting `institution` and `company` types).
- [x] Create `User` Mongoose model with `organizationId` reference and bcrypt password hashing hook.
- [ ] Implement `GET /api/organizations` and `POST /api/organizations`.
- [ ] Implement `POST /api/auth/register` (requiring `organizationId`) and `POST /api/auth/login`.
- [ ] Build JWT verification middleware (`authMiddleware`) packing `userId`, `organizationId`, and `role`.
- [ ] Build role-checking middleware (`roleMiddleware`) and organization scoping helper (`orgScopeMiddleware`).
- [ ] Build React frontend shell with React Router v6 and Tailwind CSS.
- [ ] Build `AuthContext` to persist user, role, organization, and token state.
- [ ] Implement Registration & Login pages (including organization selector for easy onboarding).
- [ ] Implement Protected Route wrappers (`RequireAuth`, `RequireRole`).

*Acceptance Criteria:* A user can register under an educational institution or company as a Learner or Instructor, log in, receive a scoped JWT, and be routed to their role-specific dashboard.

---

### Milestone 2: Course & Content Hierarchy with Tenant Scoping (Week 2)
- [ ] Create Mongoose models: `Course`, `Module`, and `Lesson` (each referencing `organizationId`).
- [ ] Implement Course CRUD endpoints with strict organization filtering (`organizationId == req.user.organizationId`).
- [ ] Implement Module and Lesson CRUD endpoints.
- [ ] Build Instructor Course Management page (create courses, thumbnail URL, category, publish toggle).
- [ ] Build Course Builder UI (manage chapters/modules, reorder lessons, embed video URLs and markdown notes).
- [ ] Build Learner Course Catalog page (browse published courses scoped strictly to the learner's organization).
- [ ] Build Course Detail / Syllabus view.

*Acceptance Criteria:* Instructors can create full courses within their organization. Learners can only see and access published courses belonging to their own organization.

---

### Milestone 3: Enrollment, Completion Tracking & Secure MCQ Engine (Week 3)
- [ ] Create Mongoose models: `Enrollment`, `Assessment`, and `AssessmentAttempt` (each referencing `organizationId`).
- [ ] Implement Enrollment endpoints (`POST /api/enrollments/:courseId`, `GET /api/enrollments/my-courses`).
- [ ] Implement lesson completion toggle (`POST /api/enrollments/:courseId/lessons/:lessonId/toggle`) with instant progress % calculation:
  $$\text{Progress \%} = \left(\frac{\text{Completed Lessons}}{\text{Total Lessons}}\right) \times 100$$
- [ ] Build Learner Course Player view (collapsible module sidebar, markdown/video viewer, "Mark as Complete" button, progress bar).
- [ ] Implement Instructor Assessment creation (`POST /api/courses/:courseId/assessments`) with options, correct answer index, and topic tags.
- [ ] Implement Learner Assessment retrieval (`GET /api/assessments/:assessmentId`) with **zero answer exposure** (stripping `correctOptionIndex` and `explanation`).
- [ ] Implement Assessment Submission endpoint (`POST /api/assessments/:assessmentId/submit`) performing **backend-only evaluation** and recording per-topic correctness.
- [ ] Build Learner Assessment Runner UI (radio selections, submission button, score modal with topic feedback).

*Acceptance Criteria:* Learners can enroll in organization courses, mark lessons complete with live percentage updates, take assessments without seeing answers in API responses, and receive server-evaluated scores.

---

### Milestone 4: Focused Dashboards, Topic Analytics & Polish (Week 4)
- [ ] Implement Learner Analytics endpoint (`GET /api/analytics/learner`) restricted to:
  - Enrolled courses' lesson completion %.
  - Topic-wise assessment accuracy % across attempted quizzes.
- [ ] Implement Instructor Cohort Analytics endpoint (`GET /api/analytics/instructor/courses/:courseId`) restricted to:
  - Course cohort average lesson completion %.
  - Cohort topic-wise assessment accuracy % (identifying weak topics).
- [ ] Implement Admin Organization Analytics endpoint (`GET /api/analytics/admin/overview`).
- [ ] Build Learner Dashboard:
  - Active course progress cards.
  - Topic Mastery Breakdown cards (visual accuracy meters for each topic).
- [ ] Build Instructor Dashboard:
  - Enrolled learner count and average course completion meter.
  - Cohort Topic Accuracy cards highlighting topics requiring student support.
- [ ] Build Admin Panel (manage organization members and roles).
- [ ] Create realistic database seed script (`npm run seed`) with:
  - Two sample organizations (e.g., "Apex University" and "TechCorp").
  - Sample courses, lessons, and topic-tagged quizzes.
- [ ] End-to-end integration testing and responsive UI polish.
- [ ] Deployment setup (Render / Railway / Vercel).

*Acceptance Criteria:* Complete end-to-end demo proving organization isolation, course progression, secure quiz taking, and topic-level analytics in under 5 minutes.

---

## 3. Risk Management & Fallback Strategies

| Potential Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **Accidental Data Leak Across Orgs** | Critical | Centralized query helper or middleware that automatically appends `{ organizationId: req.user.organizationId }` to every Mongoose query. |
| **Cheating via API Inspection** | High | Schema projections explicitly exclude `correctOptionIndex` and `explanation` from learner responses (`.select('-questions.correctOptionIndex -questions.explanation')`). |
| **Analytics Over-Engineering** | High | Strictly constrain analytics to only two metrics: Lesson Completion % and Topic Accuracy %. Avoid complex graphing libraries; use clean Tailwind progress meters. |
| **Video Storage / Streaming Costs** | Medium | Use standard iframe embeds (YouTube / Vimeo). Zero cloud bucket costs. |
| **Scope Creep** | Critical | Enforce out-of-scope boundaries defined in `PROJECT.md`. |
