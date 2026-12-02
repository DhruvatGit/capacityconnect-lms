# PROGRESS.md — Audit & Completion Checklist

## 1. Repository Audit Summary

### Already Implemented & Working
- Express server + MongoDB Atlas connection (`server/src/config/db.js`, `server/src/server.js`)
- One-time setup state machine (`POST /api/setup`, `GET /api/setup/status`) with BMSCE initialized and locked
- JWT sign/verify utilities (`server/src/utils/jwt.js`) & `authenticate`/`authorize` middleware (`server/src/middleware/auth.middleware.js`)
- Auth endpoints (`POST /api/auth/login`, `GET /api/auth/me`, `POST|PUT /api/auth/change-password`)
- Frontend `AuthContext`, Axios JWT interceptors, `LoginPage`, `ProtectedRoute`, `ChangePasswordModal`
- Basic Course CRUD, Study Material CRUD, Quiz CRUD, and Learner Course Detail / Quiz Runner UI

### Gaps & Issues Resolved in Final Implementation
- [x] Standardize `organizationId` to `ObjectId` across `Course`, `StudyMaterial`, `Quiz`, `QuizAttempt`, `TopicProgress`, and `Enrollment` with non-destructive migration of legacy `'org-demo-default'` records to BMSCE
- [x] Add `isActive` soft-deactivation support on `User` and enforce it in login & `authenticate` middleware
- [x] Add Admin User Management endpoints (`GET/POST/PUT /api/users`) and UI
- [x] Add Instructor assignment to courses (`assignedInstructors`, `POST /api/courses/:id/assign-instructor`) and enforce instructor ownership/assignment checks on backend
- [x] Add `Enrollment` model & endpoints (`GET/POST/DELETE /api/enrollments`) and enforce learner course visibility by enrollment
- [x] Persist learner lesson completion per `(learnerId, courseId, lessonId)` in MongoDB (`POST /api/enrollments/:courseId/lessons/:lessonId/toggle`)
- [x] Fix `questionText` vs `prompt` field mismatch in `InstructorCourseDetailPage` inline topic quiz builder and add quiz publish/draft control
- [x] Support PDF/document file uploads & authenticated downloads on study materials (`POST /api/materials`, `GET /api/materials/:id/download`)
- [x] Replace mock/hardcoded analytics fallbacks with real DB-backed **Lesson Completion %** and **Topic-Wise Assessment Accuracy %** using the **Latest Attempt Rule**
- [x] Add AI-assisted quiz draft generation (`GET /api/quizzes/ai-status`, `POST /api/quizzes/ai-generate`) with graceful unavailable state when no API key is configured
- [x] Build complete 3-portal UI (Admin, Instructor, Learner) and verify full E2E workflow against real MongoDB records
