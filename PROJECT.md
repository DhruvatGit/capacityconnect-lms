# PROJECT.md — Product Requirements & Scope

## 1. Project Overview
**Capacity Connect** is a modern, lightweight, full-stack Learning Management System (LMS) designed for educational institutions (universities, colleges, training centers) and companies. It enables organizations to deliver structured courses, assess learners, track lesson completion, and view topic-level assessment performance within an organization-isolated environment.

This project is tailored as an **individual college semester capstone project** with a strict execution window of **2–4 weeks**.

---

## 2. Core Objectives
1. **Deliver a Complete Working MVP:** Prioritize core functionality, reliability, and security over peripheral features.
2. **Organization-Level Isolation:** Support multi-tenancy where educational institutions and companies manage their own distinct courses, learners, instructors, and analytics.
3. **Actionable Topic Analytics:** Pinpoint specific knowledge gaps by tracking assessment accuracy categorized by topic tags alongside lesson completion percentage.
4. **Assessment Security:** Perform all quiz grading on the backend; never expose correct answers or answer keys in learner-facing responses.
5. **Beginner-Friendly & Maintainable:** Adhere strictly to a conventional monolithic MERN stack (JavaScript throughout, REST API) with no unnecessary abstractions.

---

## 3. Organizations & Multi-Tenancy

Each educational institution or company is represented as an **Organization**. 
- Every user (Learner, Instructor, Organization Admin) belongs to exactly one `organizationId`.
- **Strict Data Partitioning:** Learners and instructors are strictly scoped to their organization. Learners cannot view, browse, enroll in, or access courses, assessments, or analytics belonging to other organizations.
- System queries enforce this boundary via `req.user.organizationId` at the controller and middleware level.

---

## 4. User Roles & Permission Matrix

| Role | Scope & Permissions |
| :--- | :--- |
| **Learner** | - Belongs to a specific Organization.<br>- Browse and enroll exclusively in published courses belonging to their organization.<br>- Navigate modules and consume lesson content.<br>- Mark lessons as completed to update course progress percentage.<br>- Take MCQ assessments (questions sent without answer keys; evaluated strictly on backend).<br>- View attempt history, scores, and topic-wise accuracy breakdown. |
| **Instructor** | - Belongs to a specific Organization.<br>- Create, edit, and publish courses within their organization.<br>- Organize modules and lessons (markdown notes, video embeds).<br>- Create MCQ assessments, author options, mark correct answers, and assign topic tags.<br>- Monitor cohort lesson completion rates and cohort-wide topic weaknesses within their organization. |
| **Admin** | - Oversees their Organization (Organization Admin).<br>- Manage users within the organization (view members, assign instructor/learner roles).<br>- Manage all courses and assessments created within their organization.<br>- View organization-level overview: active learners, average course completion, and topic accuracy. |

---

## 5. MVP Feature Specification

### 5.1 Authentication & Role-Based Authorization
- **Registration & Login:** Standard email, password, and `organizationId` credentials using `bcrypt` (10 salt rounds) and JSON Web Tokens (JWT).
- **Session Handling:** Stateless JWT token holding `{ userId, organizationId, role }`.
- **Route Protection & Isolation:** Express middleware:
  - `authMiddleware`: Verifies token signature and extracts `userId` and `organizationId`.
  - `roleMiddleware`: Enforces role-based permissions (`requireRole(['instructor', 'admin'])`).
  - `orgScopeMiddleware`: Asserts that target resources belong to `req.user.organizationId`.

### 5.2 Course, Module & Lesson Management
- **Organization-Scoped Hierarchy:** `Organization` ➔ `Course` ➔ `Modules` ➔ `Lessons`.
- **Course CRUD:** Instructors create and manage courses (title, description, category, thumbnail URL, published status).
- **Module Organization:** Group lessons into ordered modules.
- **Lesson Content:** Text/markdown notes and external video embeds (e.g., YouTube/Vimeo URLs).
- **Visibility:** Learners only see courses where `organizationId == req.user.organizationId` and `isPublished == true`.

### 5.3 Enrollment & Lesson Completion Tracking
- **One-Click Enrollment:** Learners enroll in available courses within their organization.
- **Lesson Checkoff:** Learners toggle lesson completion.
- **Course Progress Computation:** Real-time formula:
  $$\text{Progress \%} = \left(\frac{\text{Completed Lessons}}{\text{Total Lessons in Course}}\right) \times 100$$
- **Course Status:** Automatically flagged as completed when progress reaches 100%.

### 5.4 Secure MCQ Assessment Engine
- **Assessment Authoring:** Instructors author quizzes tied to a course:
  - Title, description, and passing percentage (e.g., 70%).
  - Questions containing 4 options, a designated `correctOptionIndex`, explanation, and a mandatory **topic tag** (e.g., "State Management", "Arrays").
- **Zero-Exposure Security:** Learner-facing API endpoints **never return** `correctOptionIndex` or `explanation` prior to submission.
- **Backend Evaluation:** When a learner submits `{ answers: [{ questionId, selectedOptionIndex }] }`, the backend evaluates each answer against the stored answer key, calculates the score, stores the attempt, and only then returns feedback.
- **Attempt History:** Persists attempt score, percentage, pass/fail status, and per-question correctness.

### 5.5 Learning Analytics (Strictly Scoped)
To prevent complexity and remain focused on actionable pedagogical insight, analytics are strictly limited to two metrics:
1. **Lesson Completion Percentage:** Tracking syllabus coverage for individuals and cohorts.
2. **Topic-Wise Assessment Accuracy:** Aggregating correct answers divided by total questions attempted per topic tag:
   $$\text{Topic Accuracy \%} = \left(\frac{\sum \text{Correct Answers in Topic}}{\sum \text{Total Questions in Topic}}\right) \times 100$$
- **Learner Dashboard:** Displays enrolled course progress bars and a breakdown of topic strengths and weaknesses.
- **Instructor Dashboard:** Displays course completion distribution and cohort topic accuracy to identify curriculum areas needing revision.

---

## 6. Scope Boundaries (What We Are NOT Building)

To guarantee high quality within the strict **2–4 week timeframe**, the following features are explicitly postponed:

| Postponed Feature | Reason for Deferral | MVP Approach |
| :--- | :--- | :--- |
| **Payment Gateways** (Stripe/PayPal) | Adds webhook complexity, PCI compliance, and setup overhead. | Free one-click enrollment within the organization. |
| **Microservices / Message Queues** | Unnecessary architectural overhead. | Single, clean, modular Express.js REST API monolith. |
| **Real-time Chat / WebSockets** | Complex socket state management. | Asynchronous course and assessment workflows. |
| **Native Video Transcoding / S3** | Costly and complex infrastructure. | Clean iframe embeds using YouTube / Vimeo URLs. |
| **Social / OAuth Logins** | Complex redirect setups in local and review environments. | Secure email/password with JWT and bcrypt. |
| **Complex State Management** (Redux) | Excessive boilerplate. | React Context (`AuthContext`) and local component state. |
| **Arbitrary / Vanishing Analytics** | Bloats dashboard scope without instructional value. | Strictly limited to Lesson Completion % and Topic Accuracy %. |
| **Proctoring / Anti-Cheating Plugins** | High complexity; out of scope for college MVP. | Standard server-side evaluated submissions. |

---

## 7. Non-Functional Requirements
- **Tenant Isolation:** Absolute data isolation between organizations. A learner or instructor from Org A cannot read or write data of Org B.
- **Security:** Passwords securely hashed with bcrypt; JWT expiration set appropriately; correct quiz options stripped on student reads.
- **Simplicity:** Clean directory structure, readable code, and minimal external dependencies.
- **Responsiveness:** Tailwind CSS styling for seamless desktop and mobile viewports.
