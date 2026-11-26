# API.md — REST API Specifications

## 1. API Overview & Conventions

- **Base URL:** `http://localhost:5000/api`
- **Format:** All request and response bodies use standard `application/json`.
- **Authentication & Multi-Tenancy:**
  - Protected routes require the header: `Authorization: Bearer <jwt-token>`
  - The JWT token contains `userId`, `organizationId`, and `role`.
  - **Organization Data Isolation:** All endpoints automatically scope queries to `req.user.organizationId`. Users can never read, modify, or query data outside their assigned organization.
- **Assessment Security:**
  - Learner requests for assessments will **never receive** `correctOptionIndex` or `explanation`.
  - All quiz grading happens exclusively on the backend upon submission.
- **Analytics Scope:**
  - Analytics are strictly confined to **lesson completion percentage** and **topic-wise assessment accuracy**.
- **Standard Response Envelope:**
  ```json
  // Success
  {
    "success": true,
    "data": {} // or []
  }

  // Error
  {
    "success": false,
    "message": "Descriptive error message"
  }
  ```

---

## 2. Organization Endpoints (`/api/organizations`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/organizations` | Public | List organizations (used for registration dropdown). |
| `POST` | `/api/organizations` | Admin | Create a new organization (`name`, `type`: `institution` or `company`). |
| `GET` | `/api/organizations/:id` | Authenticated | Retrieve organization metadata. |

---

## 3. Authentication Endpoints (`/api/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user (`name`, `email`, `password`, `role`, `organizationId`). |
| `POST` | `/api/auth/login` | Public | Authenticate user; returns JWT token (containing `userId`, `organizationId`, `role`). |
| `GET` | `/api/auth/me` | Authenticated | Fetch current authenticated user's profile and organization. |

#### Example: `POST /api/auth/register`
**Request Body:**
```json
{
  "name": "Alex Smith",
  "email": "alex@university.edu",
  "password": "Password123!",
  "role": "learner",
  "organizationId": "6543201..."
}
```
**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOi...",
    "user": {
      "id": "6543999...",
      "name": "Alex Smith",
      "email": "alex@university.edu",
      "role": "learner",
      "organizationId": "6543201..."
    }
  }
}
```

---

## 4. Course Management (`/api/courses`)
*All queries enforce `organizationId == req.user.organizationId`.*

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/courses` | Authenticated | List all published courses in the user's organization. |
| `GET` | `/api/courses/my-courses` | Instructor | List courses created by the logged-in instructor. |
| `GET` | `/api/courses/:id` | Authenticated | Fetch full course details, modules, and lessons within the user's organization. |
| `POST` | `/api/courses` | Instructor / Admin | Create a course within the user's organization. |
| `PUT` | `/api/courses/:id` | Instructor (Owner) / Admin | Update course metadata or publication status. |
| `DELETE` | `/api/courses/:id` | Instructor (Owner) / Admin | Delete course and cascade-delete its modules, lessons, and assessments. |

---

## 5. Module & Lesson Endpoints

### 5.1 Modules (`/api/courses/:courseId/modules`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/courses/:courseId/modules` | Authenticated | List modules for a course in sequence. |
| `POST` | `/api/courses/:courseId/modules` | Instructor (Owner) / Admin | Create a module (`title`, `order`). |
| `PUT` | `/api/modules/:moduleId` | Instructor (Owner) / Admin | Update module title or order. |
| `DELETE` | `/api/modules/:moduleId` | Instructor (Owner) / Admin | Delete module and child lessons. |

### 5.2 Lessons (`/api/modules/:moduleId/lessons` & `/api/lessons/:lessonId`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/modules/:moduleId/lessons` | Instructor (Owner) / Admin | Add a lesson (`title`, `content`, `videoUrl`, `topic`, `durationMinutes`, `order`). |
| `GET` | `/api/lessons/:lessonId` | Authenticated | Retrieve lesson content for consumption. |
| `PUT` | `/api/lessons/:lessonId` | Instructor (Owner) / Admin | Update lesson content or topic tag. |
| `DELETE` | `/api/lessons/:lessonId` | Instructor (Owner) / Admin | Delete lesson. |

---

## 6. Enrollment & Progress Endpoints (`/api/enrollments`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/enrollments/:courseId` | Learner | Enroll in an organization course. |
| `GET` | `/api/enrollments/my-courses` | Learner | List user's enrolled courses with current lesson completion %. |
| `GET` | `/api/enrollments/:courseId/status` | Learner | Get completion state (completed lesson IDs, progress percentage). |
| `POST` | `/api/enrollments/:courseId/lessons/:lessonId/toggle` | Learner | Toggle lesson checkoff; server updates and returns new completion %. |

#### Example: `POST /api/enrollments/:courseId/lessons/:lessonId/toggle`
**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "lessonId": "6543001...",
    "isCompleted": true,
    "completedLessonsCount": 6,
    "totalLessonsCount": 10,
    "progressPercentage": 60,
    "courseCompleted": false
  }
}
```

---

## 7. Secure Assessment & Attempt Endpoints

### 7.1 Assessments (`/api/assessments`)

| Method | Endpoint | Access | Security / Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/courses/:courseId/assessments` | Authenticated | List all assessments for a course. |
| `GET` | `/api/assessments/:assessmentId` | Authenticated | **Security Enforced:** If requested by a Learner, `correctOptionIndex` and `explanation` are completely omitted. If requested by Instructor/Admin, full details are returned. |
| `POST` | `/api/courses/:courseId/assessments` | Instructor / Admin | Create MCQ assessment (`title`, `passingScorePercentage`, `questions` with choices, correct index, and topic tags). |
| `PUT` | `/api/assessments/:assessmentId` | Instructor / Admin | Update assessment or its question pool. |
| `DELETE` | `/api/assessments/:assessmentId` | Instructor / Admin | Delete assessment and associated attempts. |

#### Example: Learner-Facing `GET /api/assessments/:assessmentId`
**Response (`200 OK`) — No Answer Keys Exposed:**
```json
{
  "success": true,
  "data": {
    "_id": "6543555...",
    "title": "Module 1 Review Quiz",
    "passingScorePercentage": 70,
    "questions": [
      {
        "_id": "6543991...",
        "questionText": "What does array.map() return in JavaScript?",
        "options": [
          "A mutated original array",
          "A new array with the results of the callback",
          "The first element matching the condition",
          "A boolean value"
        ],
        "topic": "Array Methods"
      }
    ]
  }
}
```

### 7.2 Attempts & Backend Evaluation (`/api/attempts`)

| Method | Endpoint | Access | Security / Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/assessments/:assessmentId/submit` | Learner | **Backend-Evaluated:** Submits learner answers. Server validates correctness against database, records attempt, and outputs score and topic breakdown. |
| `GET` | `/api/assessments/:assessmentId/my-attempts` | Learner | List past attempts for this quiz. |
| `GET` | `/api/attempts/:attemptId` | Authenticated | View a past attempt's score, questions, and explanations. |

#### Example: `POST /api/assessments/:assessmentId/submit`
**Request Body (Only Question IDs and Selected Choices):**
```json
{
  "answers": [
    { "questionId": "6543991...", "selectedOptionIndex": 1 },
    { "questionId": "6543992...", "selectedOptionIndex": 3 }
  ]
}
```
**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "attemptId": "6543888...",
    "score": 1,
    "totalQuestions": 2,
    "percentage": 50,
    "passed": false,
    "topicBreakdown": [
      { "topic": "Array Methods", "total": 1, "correct": 1, "accuracy": 100 },
      { "topic": "Closures", "total": 1, "correct": 0, "accuracy": 0 }
    ]
  }
}
```

---

## 8. Learning Analytics Endpoints (`/api/analytics`)
*Strictly focused on Lesson Completion % and Topic-Wise Assessment Accuracy.*

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/learner` | Learner | Learner's personal metrics: enrolled courses' lesson completion % and topic-wise assessment accuracy across all attempted quizzes. |
| `GET` | `/api/analytics/instructor/courses/:courseId` | Instructor / Admin | Cohort metrics for a specific course: average lesson completion % and cohort topic-wise assessment accuracy. |
| `GET` | `/api/analytics/admin/overview` | Admin | Organization-level metrics: total active learners, organization average lesson completion %, and organization-wide topic accuracy. |

#### Example: `GET /api/analytics/learner`
**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "coursesProgress": [
      {
        "courseId": "6543111...",
        "courseTitle": "Full-Stack Web Development",
        "progressPercentage": 75
      }
    ],
    "topicAccuracy": [
      { "topic": "Array Methods", "accuracy": 90, "totalAttempted": 10, "correctCount": 9 },
      { "topic": "Closures", "accuracy": 40, "totalAttempted": 5, "correctCount": 2 },
      { "topic": "Async/Await", "accuracy": 80, "totalAttempted": 10, "correctCount": 8 }
    ]
  }
}
```

---

## 9. Admin User Management (`/api/users`)
*Scoped exclusively to the Admin's Organization.*

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | Admin | List all registered users within the admin's organization. |
| `PATCH` | `/api/users/:userId/role` | Admin | Change role (`learner` / `instructor`) of a user in the organization. |
| `DELETE` | `/api/users/:userId` | Admin | Remove a user from the organization. |
