# ARCHITECTURE.md — System Architecture & Data Models

## 1. High-Level Architecture Overview
**Capacity Connect** is structured as an **Organization-Aware Client-Server Monolith** built on the MERN stack (MongoDB, Express.js, React, Node.js):

```
[ Web Browser (Learner / Instructor / Admin) ]
                      |
                      | HTTP / JSON (REST API + JWT Bearer Token)
                      v
      [ Express.js Application Server (Node.js) ]
         |            |                  |
         | Routing    | Auth & Tenant    | Business Logic &
         |            | Middleware       | Server-Side Evaluator
         \____________\__________________/
                      |
                      | Mongoose ODM (Organization-Scoped Queries)
                      v
            [ MongoDB Database ]
```

### Architectural Principles
- **Monolithic Simplicity:** Single backend codebase and single frontend SPA. Avoids microservices, RPCs, message queues, and distributed state.
- **Organization-Level Data Isolation (Multi-Tenancy):** Every domain entity carries an `organizationId`. Queries and updates are strictly partitioned so organizations (educational institutions or companies) never cross data boundaries.
- **Backend-Only Assessment Grading:** Correct answers are never sent to learners before or during an exam. The server evaluates all submissions securely.
- **Focused Analytics:** Analytics are restricted exclusively to **lesson completion percentage** and **topic-wise assessment accuracy**.
- **Stateless REST Communication:** Client requests authenticate via standard JWT in the `Authorization: Bearer <token>` header.

---

## 2. Workspace Project Structure

```
capacityconnect-lms/
├── client/                     # Frontend (React 18 + Vite + Tailwind CSS)
│   ├── public/                 # Static assets
│   ├── src/
│   │   ├── components/         # Reusable UI components
│   │   │   ├── common/         # Navbar, ProtectedRoute, Alert, Modal
│   │   │   ├── course/         # CourseCard, ModuleList, LessonViewer
│   │   │   ├── assessment/     # QuizRunner, QuestionCard, ScoreResult
│   │   │   └── analytics/      # TopicProgressBar, CompletionMeter
│   │   ├── context/            # React Context (AuthContext: user, org, token)
│   │   ├── pages/              # Routed view pages
│   │   │   ├── auth/           # Login, Register
│   │   │   ├── learner/        # Catalog, CourseView, QuizView, LearnerDashboard
│   │   │   ├── instructor/     # CourseEditor, QuizEditor, CohortMonitor
│   │   │   └── admin/          # UserManagement, OrgOverview
│   │   ├── services/           # API client services (Axios/Fetch)
│   │   ├── utils/              # Formatting and helper math
│   │   ├── App.jsx             # Route definitions & guards
│   │   └── main.jsx            # React root mount
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
│
├── server/                     # Backend (Node.js + Express.js + Mongoose)
│   ├── src/
│   │   ├── config/             # DB connection (`db.js`), environment config
│   │   ├── controllers/        # Request handling and response dispatching
│   │   │   ├── auth.controller.js
│   │   │   ├── organization.controller.js
│   │   │   ├── course.controller.js
│   │   │   ├── module.controller.js
│   │   │   ├── lesson.controller.js
│   │   │   ├── enrollment.controller.js
│   │   │   ├── assessment.controller.js
│   │   │   └── analytics.controller.js
│   │   ├── middleware/         # Security, tenant scoping & role guards
│   │   │   ├── auth.middleware.js        # Verifies JWT and loads user & org
│   │   │   ├── role.middleware.js        # Checks user role permissions
│   │   │   └── orgScope.middleware.js    # Enforces organization isolation
│   │   ├── models/             # Mongoose schemas
│   │   │   ├── Organization.js
│   │   │   ├── User.js
│   │   │   ├── Course.js
│   │   │   ├── Module.js
│   │   │   ├── Lesson.js
│   │   │   ├── Enrollment.js
│   │   │   ├── Assessment.js
│   │   │   └── AssessmentAttempt.js
│   │   ├── routes/             # Express API routes
│   │   │   ├── auth.routes.js
│   │   │   ├── organization.routes.js
│   │   │   ├── course.routes.js
│   │   │   ├── module.routes.js
│   │   │   ├── lesson.routes.js
│   │   │   ├── enrollment.routes.js
│   │   │   ├── assessment.routes.js
│   │   │   └── analytics.routes.js
│   │   └── server.js           # Server entry point
│   ├── .env.example
│   └── package.json
│
├── ARCHITECTURE.md
├── API.md
├── PROJECT.md
└── PROGRESS.md
```

---

## 3. Database Schema & Collections (Mongoose)

### 3.1 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    Organization ||--o{ User : "employs / enrolls"
    Organization ||--o{ Course : "owns"
    Organization ||--o{ Enrollment : "contains"
    Organization ||--o{ Assessment : "owns"
    Organization ||--o{ AssessmentAttempt : "contains"

    User ||--o{ Course : "instructs"
    User ||--o{ Enrollment : "enrolls"
    User ||--o{ AssessmentAttempt : "attempts"

    Course ||--o{ Module : "contains"
    Course ||--o{ Assessment : "has"
    Course ||--o{ Enrollment : "receives"
    Module ||--o{ Lesson : "contains"
    Assessment ||--o{ AssessmentAttempt : "evaluates"
    Enrollment }o--o{ Lesson : "tracks completion"

    Organization {
        ObjectId _id PK
        string name
        string type "institution | company"
        date createdAt
    }

    User {
        ObjectId _id PK
        ObjectId organizationId FK
        string name
        string email
        string passwordHash
        string role "learner | instructor | admin"
        date createdAt
    }

    Course {
        ObjectId _id PK
        ObjectId organizationId FK
        ObjectId instructorId FK
        string title
        string description
        string category
        string thumbnailUrl
        boolean isPublished
        date createdAt
    }

    Module {
        ObjectId _id PK
        ObjectId organizationId FK
        ObjectId courseId FK
        string title
        number order
    }

    Lesson {
        ObjectId _id PK
        ObjectId organizationId FK
        ObjectId courseId FK
        ObjectId moduleId FK
        string title
        string content
        string videoUrl
        string topic
        number order
        number durationMinutes
    }

    Enrollment {
        ObjectId _id PK
        ObjectId organizationId FK
        ObjectId userId FK
        ObjectId courseId FK
        ObjectId_array completedLessons FK
        number progressPercentage
        boolean isCompleted
        date enrolledAt
    }

    Assessment {
        ObjectId _id PK
        ObjectId organizationId FK
        ObjectId courseId FK
        string title
        string description
        number passingScorePercentage
        array questions
    }

    AssessmentAttempt {
        ObjectId _id PK
        ObjectId organizationId FK
        ObjectId assessmentId FK
        ObjectId userId FK
        ObjectId courseId FK
        array answers
        number score
        number totalQuestions
        number percentage
        boolean passed
        date attemptedAt
    }
```

---

### 3.2 Collection Schemas in Detail

#### `organizations` Collection
Represents an educational institution (e.g., college, university) or company.
```javascript
{
  name: { type: String, required: true, trim: true },
  type: { 
    type: String, 
    enum: ['institution', 'company'], 
    default: 'institution' 
  },
  createdAt: { type: Date, default: Date.now }
}
```

#### `users` Collection
Stores user profiles and credentials, strictly bound to an organization.
```javascript
{
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['learner', 'instructor', 'admin'], 
    default: 'learner' 
  },
  createdAt: { type: Date, default: Date.now }
}
// Unique email within an organization
// userSchema.index({ organizationId: 1, email: 1 }, { unique: true });
```

#### `courses` Collection
Courses belong to an organization and an instructor.
```javascript
{
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  instructorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  category: { type: String, default: 'General' },
  thumbnailUrl: { type: String, default: '' },
  isPublished: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}
// Index for fast tenant course listing
// courseSchema.index({ organizationId: 1, isPublished: 1 });
```

#### `modules` Collection
Modules group lessons inside a course.
```javascript
{
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  title: { type: String, required: true, trim: true },
  order: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
}
```

#### `lessons` Collection
Individual lessons containing markdown or embedded videos.
```javascript
{
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  moduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Module', required: true, index: true },
  title: { type: String, required: true, trim: true },
  content: { type: String, default: '' }, // Markdown notes
  videoUrl: { type: String, default: '' }, // YouTube/Vimeo embed URL
  topic: { type: String, required: true, trim: true }, // Topic tag (e.g. "Recursion")
  durationMinutes: { type: Number, default: 10 },
  order: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
}
```

#### `enrollments` Collection
Tracks which learner has enrolled and their lesson checkoffs.
```javascript
{
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  completedLessons: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Lesson' }],
  progressPercentage: { type: Number, default: 0 }, // 0 to 100
  isCompleted: { type: Boolean, default: false },
  enrolledAt: { type: Date, default: Date.now },
  completedAt: { type: Date }
}
// Unique compound index prevents double enrollment
// enrollmentSchema.index({ userId: 1, courseId: 1 }, { unique: true });
```

#### `assessments` Collection
MCQ assessments authored by instructors.
```javascript
{
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  passingScorePercentage: { type: Number, default: 70 },
  questions: [
    {
      questionText: { type: String, required: true },
      options: [{ type: String, required: true }], // 4 choices
      correctOptionIndex: { type: Number, required: true }, // 0-3 index
      topic: { type: String, required: true, trim: true }, // Topic tag
      explanation: { type: String, default: '' } // Post-grading explanation
    }
  ],
  createdAt: { type: Date, default: Date.now }
}
```

#### `assessment_attempts` Collection
Stores student submissions and server-evaluated scores.
```javascript
{
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  answers: [
    {
      questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
      selectedOptionIndex: { type: Number, required: true },
      isCorrect: { type: Boolean, required: true },
      topic: { type: String, required: true }
    }
  ],
  score: { type: Number, required: true },
  totalQuestions: { type: Number, required: true },
  percentage: { type: Number, required: true },
  passed: { type: Boolean, required: true },
  attemptedAt: { type: Date, default: Date.now }
}
```

---

## 4. Tenant Isolation & Middleware Architecture

Every incoming request passes through a multi-tier middleware pipeline:

```
[ Request with Bearer Token ]
              │
              ▼
    [ authMiddleware ]
    - Decodes JWT: extracts `userId`, `organizationId`, and `role`
    - Attaches payload to `req.user`
              │
              ▼
    [ roleMiddleware(allowedRoles) ]
    - Validates whether `req.user.role` has clearance for the route
              │
              ▼
    [ Database Controller Query ]
    - Enforces: { organizationId: req.user.organizationId, ...filter }
    - Ensures learners cannot view or modify data outside their organization
```

---

## 5. Assessment Security & Server-Side Evaluation Flow

To preserve assessment integrity, **correct answers and explanations are never exposed to learners**:

```
[ Learner requests Quiz ]
        │
        ▼
GET /api/assessments/:id
- Mongoose executes: Assessment.findOne({ _id: id, organizationId: req.user.organizationId })
                    .select('-questions.correctOptionIndex -questions.explanation')
- Learner receives ONLY: { questionText, options, topic } (No answers or clues!)
        │
        ▼
[ Learner submits answers in UI ]
        │
        ▼
POST /api/assessments/:id/submit
- Body: { answers: [{ questionId, selectedOptionIndex }] }
- Backend retrieves full Assessment (including secret correctOptionIndex)
- Backend loops through questions, tests correctness, and calculates:
    score, percentage, and passed boolean
- Backend saves AssessmentAttempt with per-topic correctness
- Backend returns evaluation summary to the learner
```

---

## 6. Learning Analytics Architecture

To maintain clarity and speed within the 2–4 week project window, learning analytics are restricted to two essential metrics:

1. **Lesson Completion Percentage:**
   $$\text{Lesson Completion \%} = \left(\frac{\text{Count of Completed Lessons}}{\text{Total Lessons in Course}}\right) \times 100$$
   - **Learner View:** Progress bar on enrolled course cards and Course Player.
   - **Instructor View:** Average completion rate across enrolled cohort.

2. **Topic-Wise Assessment Accuracy:**
   $$\text{Topic Accuracy \%} = \left(\frac{\sum \text{Correct Answers for Topic}}{\sum \text{Total Questions for Topic}}\right) \times 100$$
   - **Learner View:** Highlights personal mastery vs. knowledge gaps across topics (e.g., `Async/Await: 80%`, `Closures: 40%`).
   - **Instructor View:** Identifies aggregate cohort weakness topics to guide review sessions.
