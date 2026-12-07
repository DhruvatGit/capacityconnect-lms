import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import StudyMaterial from '../models/StudyMaterial.js';
import Quiz, { QuizAttempt } from '../models/Quiz.js';
import { computeCourseLessonStats } from '../controllers/enrollment.controller.js';
import { attachDbmsPdfMaterials } from './attachDbmsPdfs.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(__dirname, '../../..');

// Load env vars matching server/src/server.js lookup order
dotenv.config({ path: path.resolve(repoRoot, '.env') });
dotenv.config({ path: path.resolve(serverRoot, '.env') });
dotenv.config();

const DEMO_USER_PASSWORD = 'Demo@1234';

// ─────────────────────────────────────────────────────────────────────────────
// 1. BMSCE Demo Faculty & Learners (never modifies existing users/passwords)
// ─────────────────────────────────────────────────────────────────────────────
const DEMO_INSTRUCTORS = [
  { name: 'Ekata Mukewar', email: 'ekataamol.cs25@bmsce.ac.in' },
  { name: 'Prof. Ananya Sharma', email: 'ananyasharma.cs25@bmsce.ac.in' },
  { name: 'Prof. Rohan Deshmukh', email: 'rohandeshmukh.cs25@bmsce.ac.in' },
  { name: 'Prof. Meera Nair', email: 'meeranair.cs25@bmsce.ac.in' },
];

const DEMO_LEARNERS = [
  { name: 'Dharya Goyal', email: 'dharyagoyal.cs25@bmsce.ac.in' },
  { name: 'Aarav Kulkarni', email: 'aaravkulkarni.cs25@bmsce.ac.in' },
  { name: 'Ishita Verma', email: 'ishitaverma.cs25@bmsce.ac.in' },
  { name: 'Karthik Rao', email: 'karthikrao.cs25@bmsce.ac.in' },
  { name: 'Sneha Patel', email: 'snehapatel.cs25@bmsce.ac.in' },
  { name: 'Vikramaditya Joshi', email: 'vikramjoshi.cs25@bmsce.ac.in' },
  { name: 'Nandini Iyer', email: 'nandiniiyer.cs25@bmsce.ac.in' },
  { name: 'Pranav Hegde', email: 'pranavhegde.cs25@bmsce.ac.in' },
  { name: 'Riya Deshpande', email: 'riyadeshpande.cs25@bmsce.ac.in' },
  { name: 'Siddharth Menon', email: 'siddharthmenon.cs25@bmsce.ac.in' },
];

// ─────────────────────────────────────────────────────────────────────────────
// 2. Course Instructor Assignments & Curriculum Enrichment
//    Preserves existing courses & existing lesson _ids; fills empty metadata &
//    appends missing modules safely.
// ─────────────────────────────────────────────────────────────────────────────
const COURSE_ENRICHMENTS = {
  DBMS: {
    description:
      'Relational database design, ER modeling, SQL querying, normalization (1NF–BCNF), indexing, and ACID transaction control.',
    primaryInstructorEmail: 'ekataamol.cs25@bmsce.ac.in',
    assignedInstructorEmails: ['ekataamol.cs25@bmsce.ac.in'],
    lessonFillByTitle: {
      'Welcome & Overview': {
        topic: 'DBMS Foundations',
        videoUrl: 'https://www.youtube.com/watch?v=HXV3zeQKqGY',
        videoTitle: 'Video Lecture: Introduction to Relational Databases & DBMS',
        content:
          'Overview of database management systems vs flat files, three-schema architecture (external, conceptual, internal), data independence, and ER modeling fundamentals.',
        resourceUrl: 'https://www.postgresql.org/docs/current/tutorial.html',
        materialType: 'lecture_notes',
      },
      'Foundational Principles': {
        topic: 'Normalization',
        videoUrl: 'https://www.youtube.com/watch?v=GFQaEYEc8_8',
        videoTitle: 'Video Lecture: Database Normalization — 1NF, 2NF, 3NF & BCNF',
        content:
          'Eliminating insertion, update, and deletion anomalies using functional dependencies, candidate keys, partial/transitive dependency removal, and lossless decomposition.',
        resourceUrl: 'https://en.wikipedia.org/wiki/Database_normalization',
        materialType: 'lecture_notes',
      },
    },
    extraModules: [
      {
        title: 'Module 2: Relational Algebra & SQL Queries',
        order: 2,
        lessons: [
          {
            title: 'SELECT, Joins, Subqueries & Aggregations in SQL',
            duration: '28 mins',
            topic: 'SQL Queries',
            videoUrl: 'https://www.youtube.com/watch?v=7S_tz1z_5bA',
            videoTitle: 'Video Lecture: SQL Queries, Joins & GROUP BY Aggregations',
            content:
              'Writing expressive SQL queries with INNER/LEFT/RIGHT JOINs, correlated subqueries, HAVING clauses, and set operations.',
            resourceUrl: 'https://www.postgresql.org/docs/current/queries.html',
            materialType: 'lecture_notes',
          },
          {
            title: 'B+ Tree Indexing & Query Execution Plans',
            duration: '24 mins',
            topic: 'SQL Queries',
            videoUrl: 'https://www.youtube.com/watch?v=aZjYr87r1b8',
            videoTitle: 'Video Lecture: B-Tree & B+ Tree Database Indexing',
            content:
              'How B+ trees accelerate range scans and equality lookups, clustered vs non-clustered indexes, and reading EXPLAIN query plans.',
            resourceUrl: 'https://use-the-index-luke.com/',
            materialType: 'slides',
          },
        ],
      },
      {
        title: 'Module 3: Transactions & Concurrency Control',
        order: 3,
        lessons: [
          {
            title: 'ACID Properties, Schedules & Serializability',
            duration: '26 mins',
            topic: 'Transactions & Concurrency',
            videoUrl: 'https://www.youtube.com/watch?v=pomxJOFVcQs',
            videoTitle: 'Video Lecture: ACID Transactions & Conflict Serializability',
            content:
              'Ensuring Atomicity, Consistency, Isolation, and Durability with write-ahead logging (WAL), precedence graphs, and serializable schedules.',
            resourceUrl: 'https://en.wikipedia.org/wiki/ACID',
            materialType: 'lecture_notes',
          },
          {
            title: 'Two-Phase Locking (2PL) & MVCC Isolation Levels',
            duration: '22 mins',
            topic: 'Transactions & Concurrency',
            videoUrl: 'https://www.youtube.com/watch?v=4Eajbq66654',
            videoTitle: 'Video Lecture: Locking, Deadlocks & Isolation Levels',
            content:
              'Understanding dirty reads, non-repeatable reads, phantom reads, strict 2PL, deadlock prevention, and Multi-Version Concurrency Control (MVCC).',
            resourceUrl: 'https://www.postgresql.org/docs/current/transaction-iso.html',
            materialType: 'reading',
          },
        ],
      },
    ],
  },

  'Full-Stack Web Architecture': {
    primaryInstructorEmail: 'ekataamol.cs25@bmsce.ac.in',
    assignedInstructorEmails: ['ekataamol.cs25@bmsce.ac.in'],
    lessonFillByTitle: {
      'The Anatomy of an HTTP Request/Response': {
        topic: 'Client-Server Architecture & HTTP',
        videoUrl: 'https://www.youtube.com/watch?v=iYM2zFP3Zn0',
        videoTitle: 'Video Lecture: Anatomy of an HTTP Request & Response',
        content:
          'HTTP protocol architecture, request methods (GET, POST, PUT, DELETE), header inspection, status code families (2xx, 3xx, 4xx, 5xx), and connection persistence.',
        resourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
        materialType: 'lecture_notes',
      },
      'Stateful vs. Stateless RESTful API Principles': {
        topic: 'RESTful Architecture',
        videoUrl: 'https://www.youtube.com/watch?v=-mN3VyJuCjM',
        videoTitle: 'Video Lecture: RESTful API Principles & Constraints',
        content:
          'Stateless client-server interactions, cacheability headers, uniform resource identifiers (URIs), and idempotency guarantees.',
        resourceUrl: 'https://restfulapi.net/',
        materialType: 'slides',
      },
      'Modern Browser Rendering & DOM Lifecycle': {
        topic: 'Frontend Lifecycle',
        videoUrl: 'https://www.youtube.com/watch?v=SmE4OwHztCc',
        videoTitle: 'Video Lecture: Critical Rendering Path & DOM Paint',
        content:
          'Critical Rendering Path walkthrough: converting HTML to DOM tree, CSSOM parsing, render tree construction, layout reflow, and paint pipeline.',
        resourceUrl: 'https://web.dev/critical-rendering-path/',
        materialType: 'lecture_notes',
      },
      'Express Routing & Middleware Execution Pipelines': {
        topic: 'RESTful Architecture',
        videoUrl: 'https://www.youtube.com/watch?v=lY6icfhap2o',
        videoTitle: 'Video Lecture: Express.js Routing & Middleware Queues',
        content:
          'Modular Express routers, route parameter validation, asynchronous middleware error propagation with next(), and pipeline sequencing.',
        resourceUrl: 'https://expressjs.com/en/guide/routing.html',
        materialType: 'lecture_notes',
      },
      'Centralized Error Handling and HTTP Status Codes': {
        topic: 'Error Handling',
        videoUrl: 'https://www.youtube.com/watch?v=DyqVqaf7lC8',
        videoTitle: 'Video Lecture: Express Global Error Boundaries',
        content:
          'Designing deterministic error response payloads, operational vs programming exceptions, and centralized error middleware.',
        resourceUrl: 'https://expressjs.com/en/guide/error-handling.html',
        materialType: 'lecture_notes',
      },
      'Request Validation and Sanitization Patterns': {
        topic: 'Web Security',
        videoUrl: 'https://www.youtube.com/watch?v=f2EqECiTBL8',
        videoTitle: 'Video Lecture: Input Validation & JWT Auth Patterns',
        content:
          'Preventing injection and malformed inputs with schema validation, strict body parsing, JWT authentication middleware, and sanitization.',
        resourceUrl: 'https://owasp.org/www-project-top-ten/',
        materialType: 'slides',
      },
      'Document vs Relational Storage Design': {
        topic: 'Database Design',
        videoUrl: 'https://www.youtube.com/watch?v=W-b9KGwVECs',
        videoTitle: 'Video Lecture: Document Modeling vs Relational Tables',
        content:
          'Embedding sub-documents vs referencing across collections, query access pattern analysis, atomicity boundaries, and denormalization trade-offs.',
        resourceUrl: 'https://www.mongodb.com/docs/manual/core/data-modeling-introduction/',
        materialType: 'lecture_notes',
      },
      'Mongoose Schemas, Indexing & Aggregation Pipelines': {
        topic: 'Database Design',
        videoUrl: 'https://www.youtube.com/watch?v=DZBGEExL2eE',
        videoTitle: 'Video Lecture: Mongoose Schemas & Aggregation Pipelines',
        content:
          'Building robust Mongoose schemas, compound indexes for query selectivity, and constructing high-performance aggregation pipelines.',
        resourceUrl: 'https://mongoosejs.com/docs/guide.html',
        materialType: 'lecture_notes',
      },
    },
    extraModules: [],
  },

  'Distributed Systems & Cloud Infrastructure': {
    primaryInstructorEmail: 'ananyasharma.cs25@bmsce.ac.in',
    assignedInstructorEmails: ['ananyasharma.cs25@bmsce.ac.in'],
    lessonFillByTitle: {
      'Understanding the CAP Theorem in Practice': {
        topic: 'Distributed Consensus & CAP',
        videoUrl: 'https://www.youtube.com/watch?v=k-Yaq8AHlFA',
        videoTitle: 'Video Lecture: CAP Theorem & Consistency Bounds',
        content:
          'Analysis of Consistency vs Availability tradeoffs during network partitions, split-brain mitigation, and quorum reads/writes.',
        resourceUrl: 'https://en.wikipedia.org/wiki/CAP_theorem',
        materialType: 'lecture_notes',
      },
      'Consensus Protocols: Raft and Paxos Explained': {
        topic: 'Distributed Consensus & CAP',
        videoUrl: 'https://www.youtube.com/watch?v=IujMVGmxxhg',
        videoTitle: 'Video Lecture: Raft Consensus Protocol Mechanics',
        content:
          'Leader election state machines, randomized election timeouts, replicated append-only logs, and commit invariants.',
        resourceUrl: 'https://raft.github.io/',
        materialType: 'slides',
      },
      'Linux Namespaces, cgroups and Container Runtimes': {
        topic: 'DevOps',
        videoUrl: 'https://www.youtube.com/watch?v=0qotVM7mJ_o',
        videoTitle: 'Video Lecture: Linux Namespaces & cgroup Isolation',
        content:
          'How container runtimes leverage Linux kernel namespaces (PID, NET, MNT) and cgroups for process isolation and CPU/memory boundaries.',
        resourceUrl: 'https://docs.docker.com/get-started/overview/',
        materialType: 'lecture_notes',
      },
      'Multi-stage Dockerfile Optimization': {
        topic: 'DevOps',
        videoUrl: 'https://www.youtube.com/watch?v=3c-iBn73dDE',
        videoTitle: 'Video Lecture: Docker Containers & Multi-stage Builds',
        content:
          'Minimizing production image footprints, stripping build-time tooling, layer caching strategies, and non-root security contexts.',
        resourceUrl: 'https://docs.docker.com/build/building/multi-stage/',
        materialType: 'slides',
      },
    },
    extraModules: [],
  },

  'Data Structures & Algorithmic Analysis': {
    primaryInstructorEmail: 'meeranair.cs25@bmsce.ac.in',
    assignedInstructorEmails: ['meeranair.cs25@bmsce.ac.in'],
    lessonFillByTitle: {
      'Big-O, Big-Omega and Big-Theta Bounds': {
        topic: 'Complexity',
        videoUrl: 'https://www.youtube.com/watch?v=__vX2sjlpXU',
        videoTitle: 'Video Lecture: Asymptotic Growth Rates & Big-O Notation',
        content:
          'Mathematical definitions of upper and lower asymptotic bounds, analyzing nested loops, and amortized aggregate analysis.',
        resourceUrl: 'https://en.wikipedia.org/wiki/Big_O_notation',
        materialType: 'lecture_notes',
      },
      'Dynamic Array Doubling & Memory Locality': {
        topic: 'Data Structures',
        videoUrl: 'https://www.youtube.com/watch?v=RBSGKlAvoiM',
        videoTitle: 'Video Lecture: Contiguous Arrays & Dynamic Resizing',
        content:
          'Amortized O(1) push operations via geometric capacity scaling, cache-line prefetching, and contiguous vs linked memory trade-offs.',
        resourceUrl: 'https://en.wikipedia.org/wiki/Dynamic_array',
        materialType: 'slides',
      },
      'Binary Search Trees & Balancing Rotations': {
        topic: 'Trees',
        videoUrl: 'https://www.youtube.com/watch?v=9Jry5-82I68',
        videoTitle: 'Video Lecture: Binary Search Trees & AVL Rotations',
        content:
          'Binary Search Tree invariants, worst-case degeneration into linear lists, AVL balance factors, and LL/RR/LR/RL rotation mechanics.',
        resourceUrl: 'https://en.wikipedia.org/wiki/Binary_search_tree',
        materialType: 'lecture_notes',
      },
      'Breadth-First and Depth-First Traversals': {
        topic: 'Graphs',
        videoUrl: 'https://www.youtube.com/watch?v=pcKY4hjDrxk',
        videoTitle: 'Video Lecture: BFS and DFS Graph Search',
        content:
          'Queue-based level-order traversals (BFS) vs recursive/stack-based depth traversals (DFS), topological ordering, and cycle detection.',
        resourceUrl: 'https://en.wikipedia.org/wiki/Tree_traversal',
        materialType: 'slides',
      },
    },
    extraModules: [],
  },

  'Product Management for Technical Systems': {
    primaryInstructorEmail: 'meeranair.cs25@bmsce.ac.in',
    assignedInstructorEmails: ['meeranair.cs25@bmsce.ac.in'],
    lessonFillByTitle: {
      'Conducting Actionable User Stakeholder Interviews': {
        topic: 'Product Strategy',
        videoUrl: 'https://www.youtube.com/watch?v=Qq3OiHQ-HCU',
        videoTitle: 'Video Lecture: Customer Discovery & Stakeholder Interviews',
        content:
          'Structuring unbiased user interviews, uncovering root workflows vs feature requests, and synthesizing qualitative findings into opportunity trees.',
        resourceUrl: 'https://www.svpg.com/articles/',
        materialType: 'lecture_notes',
      },
      'Translating Ambiguity into Structured Technical Specs': {
        topic: 'Product Strategy',
        videoUrl: 'https://www.youtube.com/watch?v=7f_p4xF6J0s',
        videoTitle: 'Video Lecture: Writing Clear Technical PRDs & Acceptance Criteria',
        content:
          'Authoring Product Requirements Documents (PRDs), defining API contracts with engineering, edge-case matrices, and non-functional SLAs.',
        resourceUrl: 'https://www.atlassian.com/agile/product-management/requirements',
        materialType: 'slides',
      },
    },
    extraModules: [
      {
        title: 'Module 2: Prioritization Frameworks & Product Metrics',
        order: 2,
        lessons: [
          {
            title: 'RICE Scoring, MVP Scoping & Release Roadmaps',
            duration: '24 mins',
            topic: 'Product Strategy',
            videoUrl: 'https://www.youtube.com/watch?v=1Q2X5xK5H-k',
            videoTitle: 'Video Lecture: RICE Prioritization & Technical MVP Scoping',
            content:
              'Balancing Reach, Impact, Confidence, and Effort when ranking backlog items, slicing vertical MVPs, and sequencing phased rollouts.',
            resourceUrl: 'https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/',
            materialType: 'lecture_notes',
          },
          {
            title: 'North Star Metrics, Funnels & Experimentation',
            duration: '20 mins',
            topic: 'Product Metrics',
            videoUrl: 'https://www.youtube.com/watch?v=1x5S5N0Z3dU',
            videoTitle: 'Video Lecture: Defining North Star & Cohort Retention Metrics',
            content:
              'Instrumenting activation funnels, avoiding vanity metrics, running controlled A/B rollouts, and tracking post-launch telemetry.',
            resourceUrl: 'https://amplitude.com/blog/product-north-star-metric',
            materialType: 'reading',
          },
        ],
      },
    ],
  },

  'Cloud Security & Identity Governance': {
    primaryInstructorEmail: 'ananyasharma.cs25@bmsce.ac.in',
    assignedInstructorEmails: ['ananyasharma.cs25@bmsce.ac.in'],
    lessonFillByTitle: {
      'Welcome & Overview': {
        topic: 'IAM & Zero Trust',
        videoUrl: 'https://www.youtube.com/watch?v=u1X9B9kK8cQ',
        videoTitle: 'Video Lecture: Zero-Trust Security Architecture Overview',
        content:
          'Transitioning from perimeter firewalls to Zero Trust: never trust, always verify, least-privilege micro-segmentation, and continuous identity verification.',
        resourceUrl: 'https://www.nist.gov/publications/zero-trust-architecture',
        materialType: 'lecture_notes',
      },
      'Foundational Principles': {
        topic: 'IAM & Zero Trust',
        videoUrl: 'https://www.youtube.com/watch?v=V75W9S6T6mI',
        videoTitle: 'Video Lecture: Threat Modeling with STRIDE',
        content:
          'Applying STRIDE threat modeling (Spoofing, Tampering, Repudiation, Information Disclosure, DoS, Elevation of Privilege) across cloud workloads.',
        resourceUrl: 'https://owasp.org/www-community/Threat_Modeling',
        materialType: 'slides',
      },
    },
    extraModules: [
      {
        title: 'Module 2: IAM Policies & KMS Cryptography',
        order: 2,
        lessons: [
          {
            title: 'Role-Based Access Control (RBAC), OAuth 2.0 & OIDC',
            duration: '26 mins',
            topic: 'IAM & Zero Trust',
            videoUrl: 'https://www.youtube.com/watch?v=996OiexHze0',
            videoTitle: 'Video Lecture: OAuth 2.0, OpenID Connect & RBAC',
            content:
              'Implementing scoped RBAC roles, OAuth 2.0 authorization code flow with PKCE, OIDC ID tokens, and federated workload identity.',
            resourceUrl: 'https://oauth.net/2/',
            materialType: 'lecture_notes',
          },
          {
            title: 'Envelope Encryption, Cloud KMS & Secret Rotation',
            duration: '22 mins',
            topic: 'Encryption & KMS',
            videoUrl: 'https://www.youtube.com/watch?v=AQDCe585Lnc',
            videoTitle: 'Video Lecture: Symmetric, Asymmetric & Envelope Encryption',
            content:
              'How Cloud KMS protects data encryption keys (DEKs) using root key encryption keys (KEKs), hardware security modules (HSM), and key rotation.',
            resourceUrl: 'https://cloud.google.com/kms/docs/envelope-encryption',
            materialType: 'reading',
          },
        ],
      },
    ],
  },

  'Object Oriented Programming for Engineers': {
    primaryInstructorEmail: 'rohandeshmukh.cs25@bmsce.ac.in',
    assignedInstructorEmails: ['rohandeshmukh.cs25@bmsce.ac.in'],
    lessonFillByTitle: {
      'Welcome & Overview': {
        topic: 'OOP Fundamentals',
        videoUrl: 'https://www.youtube.com/watch?v=pTB0EiLXUC8',
        videoTitle: 'Video Lecture: Four Pillars of Object-Oriented Programming',
        content:
          'Abstraction, Encapsulation, Inheritance, and Polymorphism in Java with real-world domain modeling examples.',
        resourceUrl: 'https://docs.oracle.com/javase/tutorial/java/concepts/',
        materialType: 'lecture_notes',
      },
      'Foundational Principles': {
        topic: 'OOP Fundamentals',
        videoUrl: 'https://www.youtube.com/watch?v=aQ8vY2rU5L8',
        videoTitle: 'Video Lecture: Classes, Objects, Constructors & Access Modifiers',
        content:
          'Managing object lifecycle in the JVM heap, constructor chaining, immutability, and protecting invariants with encapsulation.',
        resourceUrl: 'https://docs.oracle.com/javase/tutorial/java/javaOO/',
        materialType: 'slides',
      },
    },
    extraModules: [
      {
        title: 'Module 2: Polymorphism, Interfaces & SOLID Principles',
        order: 2,
        lessons: [
          {
            title: 'Abstract Classes, Interfaces & Composition over Inheritance',
            duration: '25 mins',
            topic: 'Design Principles',
            videoUrl: 'https://www.youtube.com/watch?v=HvPlEJ3LckE',
            videoTitle: 'Video Lecture: Interfaces, Abstract Classes & Runtime Polymorphism',
            content:
              'Dynamic method dispatch, designing clean interface contracts, avoiding fragile base classes, and favoring composition.',
            resourceUrl: 'https://docs.oracle.com/javase/tutorial/java/IandI/',
            materialType: 'lecture_notes',
          },
          {
            title: 'SOLID Design Principles & Factory/Strategy Patterns',
            duration: '30 mins',
            topic: 'Design Principles',
            videoUrl: 'https://www.youtube.com/watch?v=yxf2spQBpgE',
            videoTitle: 'Video Lecture: SOLID Principles Explained with Java Examples',
            content:
              'Applying Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, and Dependency Inversion in maintainable codebases.',
            resourceUrl: 'https://refactoring.guru/design-patterns',
            materialType: 'reading',
          },
        ],
      },
    ],
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. Study Materials (idempotent by { organizationId, courseId, title })
// ─────────────────────────────────────────────────────────────────────────────
const DEMO_STUDY_MATERIALS = [
  // DBMS (3 new materials)
  {
    courseTitle: 'DBMS',
    title: 'Normalization (1NF, 2NF, 3NF & BCNF) Complete Study Guide',
    topic: 'Normalization',
    type: 'lecture_notes',
    durationMinutes: 25,
    createdByEmail: 'ekataamol.cs25@bmsce.ac.in',
    content:
      'Step-by-step worked examples showing functional dependencies, candidate key discovery, removing partial dependencies (2NF), transitive dependencies (3NF), and Boyce-Codd Normal Form decomposition.',
    resourceUrl: 'https://en.wikipedia.org/wiki/Database_normalization',
  },
  {
    courseTitle: 'DBMS',
    title: 'SQL Joins, Subqueries & B+ Tree Indexing Cheat Sheet',
    topic: 'SQL Queries',
    type: 'slides',
    durationMinutes: 20,
    createdByEmail: 'ekataamol.cs25@bmsce.ac.in',
    content:
      'Visual reference covering INNER/OUTER JOIN semantics, GROUP BY + HAVING aggregations, window functions, and when B+ tree composite indexes improve selectivity.',
    resourceUrl: 'https://www.postgresql.org/docs/current/queries.html',
  },
  {
    courseTitle: 'DBMS',
    title: 'ACID Properties, Two-Phase Locking & MVCC Lecture Video',
    topic: 'Transactions & Concurrency',
    type: 'video',
    durationMinutes: 26,
    createdByEmail: 'ekataamol.cs25@bmsce.ac.in',
    content:
      'Explains Atomicity, Consistency, Isolation, Durability, conflict serializability graphs, strict 2PL, and PostgreSQL MVCC snapshot isolation.',
    resourceUrl: 'https://www.youtube.com/watch?v=pomxJOFVcQs',
  },

  // Full-Stack Web Architecture (1 extra material beyond the 2 existing)
  {
    courseTitle: 'Full-Stack Web Architecture',
    title: 'MongoDB Schema Design & Aggregation Pipeline Workbook',
    topic: 'Database Design',
    type: 'reading',
    durationMinutes: 22,
    createdByEmail: 'ekataamol.cs25@bmsce.ac.in',
    content:
      'Practical guide on embedding vs referencing in MongoDB, compound index ordering (ESR rule), and $match -> $group -> $project aggregation pipelines.',
    resourceUrl: 'https://www.mongodb.com/docs/manual/core/data-modeling-introduction/',
  },

  // Distributed Systems (1 extra material beyond the 1 existing)
  {
    courseTitle: 'Distributed Systems & Cloud Infrastructure',
    title: 'Docker Containers, Namespaces & Multi-Stage Builds Lab',
    topic: 'DevOps',
    type: 'lecture_notes',
    durationMinutes: 24,
    createdByEmail: 'ananyasharma.cs25@bmsce.ac.in',
    content:
      'Hands-on reference for isolating workloads with Linux cgroups/namespaces, layer caching, and trimming Node/React production Docker images.',
    resourceUrl: 'https://docs.docker.com/build/building/multi-stage/',
  },

  // Data Structures & Algorithmic Analysis (1 extra material beyond the 1 existing)
  {
    courseTitle: 'Data Structures & Algorithmic Analysis',
    title: 'BFS, DFS & Graph Shortest-Path Patterns Deck',
    topic: 'Graphs',
    type: 'slides',
    durationMinutes: 22,
    createdByEmail: 'meeranair.cs25@bmsce.ac.in',
    content:
      'Slide deck comparing adjacency lists vs matrices, queue-driven BFS shortest paths, recursive DFS cycle detection, and Kahn topological sorting.',
    resourceUrl: 'https://cp-algorithms.com/',
  },

  // Product Management for Technical Systems (2 materials)
  {
    courseTitle: 'Product Management for Technical Systems',
    title: 'Technical PRD Template & Acceptance Criteria Playbook',
    topic: 'Product Strategy',
    type: 'lecture_notes',
    durationMinutes: 18,
    createdByEmail: 'meeranair.cs25@bmsce.ac.in',
    content:
      'Structured template for engineering-ready PRDs: problem statement, user personas, API contracts, non-functional latency targets, and rollout guardrails.',
    resourceUrl: 'https://www.atlassian.com/agile/product-management/requirements',
  },
  {
    courseTitle: 'Product Management for Technical Systems',
    title: 'RICE Prioritization & North Star Metrics Guide',
    topic: 'Product Metrics',
    type: 'reading',
    durationMinutes: 16,
    createdByEmail: 'meeranair.cs25@bmsce.ac.in',
    content:
      'Quantifying Reach, Impact, Confidence, and Effort for roadmap tradeoffs and building leading activation indicators.',
    resourceUrl: 'https://amplitude.com/blog/product-north-star-metric',
  },

  // Cloud Security & Identity Governance (2 materials)
  {
    courseTitle: 'Cloud Security & Identity Governance',
    title: 'Zero-Trust IAM, OAuth 2.0 PKCE & RBAC Architecture Notes',
    topic: 'IAM & Zero Trust',
    type: 'lecture_notes',
    durationMinutes: 25,
    createdByEmail: 'ananyasharma.cs25@bmsce.ac.in',
    content:
      'Comprehensive breakdown of least-privilege IAM policies, OAuth 2.0 + PKCE token exchange, JWT signing validation, and multi-tenant isolation.',
    resourceUrl: 'https://oauth.net/2/',
  },
  {
    courseTitle: 'Cloud Security & Identity Governance',
    title: 'Envelope Encryption & KMS Key Rotation Walkthrough',
    topic: 'Encryption & KMS',
    type: 'video',
    durationMinutes: 22,
    createdByEmail: 'ananyasharma.cs25@bmsce.ac.in',
    content:
      'Demonstrates DEK/KEK envelope encryption patterns, Hardware Security Modules, and zero-downtime key rotation in cloud infrastructure.',
    resourceUrl: 'https://cloud.google.com/kms/docs/envelope-encryption',
  },

  // Object Oriented Programming for Engineers (2 materials)
  {
    courseTitle: 'Object Oriented Programming for Engineers',
    title: 'Java OOP Pillars & Memory Model Reference',
    topic: 'OOP Fundamentals',
    type: 'lecture_notes',
    durationMinutes: 20,
    createdByEmail: 'rohandeshmukh.cs25@bmsce.ac.in',
    content:
      'Deep dive into encapsulation, inheritance hierarchies, dynamic dispatch vtables, stack vs heap references, and equals/hashCode contracts.',
    resourceUrl: 'https://docs.oracle.com/javase/tutorial/java/concepts/',
  },
  {
    courseTitle: 'Object Oriented Programming for Engineers',
    title: 'SOLID Principles & Strategy/Factory Pattern Slides',
    topic: 'Design Principles',
    type: 'slides',
    durationMinutes: 24,
    createdByEmail: 'rohandeshmukh.cs25@bmsce.ac.in',
    content:
      'Refactoring tightly coupled classes using SOLID design principles, dependency injection, and behavioral patterns.',
    resourceUrl: 'https://refactoring.guru/design-patterns',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// 4. Published 5-Question Quizzes across all courses
//    (Preserves the 3 existing DBMS quizzes untouched)
// ─────────────────────────────────────────────────────────────────────────────
const DEMO_QUIZZES = [
  {
    courseTitle: 'DBMS',
    title: 'Transactions & ACID Properties Quiz',
    description: 'Assess your grasp of ACID guarantees, isolation levels, 2PL, and MVCC concurrency control.',
    topic: 'Transactions & Concurrency',
    passingScore: 60,
    createdByEmail: 'ekataamol.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'Which ACID property guarantees that a transaction either executes completely or leaves no partial changes in the database?',
        options: ['Consistency', 'Atomicity', 'Isolation', 'Durability'],
        correctOptionIndex: 1,
        explanation: 'Atomicity ensures all-or-nothing execution via rollback/undo logs if any step fails.',
      },
      {
        prompt: 'What concurrency anomaly occurs when a transaction reads uncommitted data written by another active transaction that later rolls back?',
        options: ['Phantom Read', 'Dirty Read', 'Lost Update', 'Repeatable Read'],
        correctOptionIndex: 1,
        explanation: 'A dirty read occurs when a transaction observes uncommitted modifications from another concurrent transaction.',
      },
      {
        prompt: 'Why does Write-Ahead Logging (WAL) guarantee the Durability property of ACID?',
        options: [
          'It caches all tables permanently in CPU L1 cache',
          'Log records are flushed to stable storage before dirty data pages are committed',
          'It disables concurrent reads across every table',
          'It eliminates the need for primary keys',
        ],
        correctOptionIndex: 1,
        explanation: 'WAL persists redo/undo log entries to durable storage before acknowledging commit, enabling crash recovery.',
      },
      {
        prompt: 'In Strict Two-Phase Locking (Strict 2PL), when are exclusive write locks released?',
        options: [
          'Immediately after each row is modified',
          'Before acquiring any shared read locks',
          'Only after the transaction commits or aborts',
          'Every 50 milliseconds via a background timer',
        ],
        correctOptionIndex: 2,
        explanation: 'Strict 2PL holds all exclusive locks until commit/abort, preventing cascading aborts.',
      },
      {
        prompt: 'How does Multi-Version Concurrency Control (MVCC) let readers proceed without blocking writers?',
        options: [
          'Readers read a consistent historical snapshot using row version timestamps',
          'Writers skip acquiring locks on primary keys',
          'All queries run strictly one after another on a single thread',
          'Tables are duplicated into separate databases for each user',
        ],
        correctOptionIndex: 0,
        explanation: 'MVCC keeps multiple row versions with transaction visibility metadata so readers see a consistent snapshot.',
      },
    ],
  },
  {
    courseTitle: 'Full-Stack Web Architecture',
    title: 'HTTP, REST APIs & Express Routing Quiz',
    description: 'Covers HTTP semantics, idempotent methods, REST constraints, and Express middleware pipelines.',
    topic: 'RESTful Architecture',
    passingScore: 60,
    createdByEmail: 'ekataamol.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'Which HTTP method is defined as both safe (read-only) and idempotent?',
        options: ['POST', 'GET', 'PATCH', 'CONNECT'],
        correctOptionIndex: 1,
        explanation: 'GET is safe because it does not alter server state and idempotent because repeated requests produce the same resource representation.',
      },
      {
        prompt: 'In Express.js, what happens when a middleware calls next(err) with an Error argument?',
        options: [
          'Express skips normal route handlers and jumps to the 4-argument error-handling middleware',
          'Express silently ignores the error and sends HTTP 200',
          'Node immediately restarts the HTTP server',
          'The response headers are cleared and retried 3 times',
        ],
        correctOptionIndex: 0,
        explanation: 'Passing a non-route error to next(err) routes control directly to Express error middleware (err, req, res, next).',
      },
      {
        prompt: 'Which HTTP status code is most appropriate when creating a new resource fails due to a duplicate unique key conflict?',
        options: ['201 Created', '304 Not Modified', '409 Conflict', '502 Bad Gateway'],
        correctOptionIndex: 2,
        explanation: '409 Conflict signals that the request could not be completed due to a conflict with the current state of the target resource.',
      },
      {
        prompt: 'What does the statelessness constraint in REST require?',
        options: [
          'The database cannot store persistent records',
          'Each client request contains all authentication and context needed without relying on server session memory',
          'The frontend cannot store tokens in localStorage',
          'Responses must never include JSON bodies',
        ],
        correctOptionIndex: 1,
        explanation: 'Statelessness means servers do not depend on stored client session context between requests, simplifying horizontal scaling.',
      },
      {
        prompt: 'Which status code family indicates a client-side request validation or authorization error?',
        options: ['1xx', '2xx', '4xx', '5xx'],
        correctOptionIndex: 2,
        explanation: '4xx status codes (such as 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found) denote client-side errors.',
      },
    ],
  },
  {
    courseTitle: 'Full-Stack Web Architecture',
    title: 'MongoDB Schema & Aggregation Quiz',
    description: 'Tests document modeling, referencing vs embedding, indexing, and Mongoose validation.',
    topic: 'Database Design',
    passingScore: 60,
    createdByEmail: 'rohandeshmukh.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'When is embedding sub-documents inside a parent MongoDB document generally preferred over referencing?',
        options: [
          'When sub-documents grow unboundedly to millions of entries',
          'When bounded child data has a one-to-few relationship and is always read with the parent',
          'When multiple unrelated collections need atomic multi-table SQL joins',
          'When document size exceeds 16 MB BSON limit',
        ],
        correctOptionIndex: 1,
        explanation: 'Bounded one-to-few data accessed alongside the parent benefits from single-read locality via embedding.',
      },
      {
        prompt: 'What does a compound unique index on { organizationId: 1, email: 1 } enforce?',
        options: [
          'No two organizations can share the same email anywhere globally',
          'Email must be unique within each organizationId, allowing the same email in different tenants',
          'Queries must always sort descending by email',
          'Passwords are automatically hashed before saving',
        ],
        correctOptionIndex: 1,
        explanation: 'A compound unique index enforces uniqueness on the combined tuple (organizationId, email).',
      },
      {
        prompt: 'Which MongoDB aggregation stage should generally appear early in a pipeline to leverage indexes and shrink working data?',
        options: ['$unwind', '$sort', '$match', '$project'],
        correctOptionIndex: 2,
        explanation: 'Placing $match early filters documents up front and allows MongoDB to utilize collection indexes.',
      },
      {
        prompt: 'In Mongoose, what does setting select: false on a schema path like passwordHash do?',
        options: [
          'Prevents saving passwordHash to MongoDB',
          'Excludes passwordHash from default query results unless explicitly requested with .select("+passwordHash")',
          'Encrypts the entire collection with TLS',
          'Deletes the field after 24 hours',
        ],
        correctOptionIndex: 1,
        explanation: 'select: false keeps sensitive fields out of standard queries by default while permitting explicit opt-in during login checks.',
      },
      {
        prompt: 'Why does .lean() improve performance on read-only Mongoose queries?',
        options: [
          'It skips instantiating full Mongoose Document wrappers and returns plain JS objects',
          'It bypasses MongoDB authentication',
          'It disables schema indexes during reads',
          'It caches all documents forever in browser localStorage',
        ],
        correctOptionIndex: 0,
        explanation: 'lean() skips Mongoose hydration, getters, and change-tracking overhead for faster read-only responses.',
      },
    ],
  },
  {
    courseTitle: 'Distributed Systems & Cloud Infrastructure',
    title: 'CAP Theorem & Raft Consensus Quiz',
    description: 'Evaluates network partition trade-offs, Raft leader election, and replicated logs.',
    topic: 'Distributed Consensus & CAP',
    passingScore: 60,
    createdByEmail: 'ananyasharma.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'According to the CAP theorem, during a network partition (P), a distributed data store must choose between:',
        options: [
          'Encryption or Compression',
          'Consistency (linearizability) or Availability',
          'Horizontal Scaling or Vertical Scaling',
          'SQL or GraphQL',
        ],
        correctOptionIndex: 1,
        explanation: 'Since partitions are inevitable in distributed networks, systems trade off strict Consistency (CP) vs Availability (AP) while partitioned.',
      },
      {
        prompt: 'In the Raft consensus algorithm, how are split-vote ties during leader election resolved?',
        options: [
          'All nodes shut down until an operator intervenes',
          'Randomized election timeouts ensure one candidate typically starts a new term before peers',
          'The node with the smallest IP address automatically writes to every log',
          'Clients pick the leader via round-robin DNS',
        ],
        correctOptionIndex: 1,
        explanation: 'Raft uses randomized election timeouts so nodes stagger new election terms and quickly converge on a majority leader.',
      },
      {
        prompt: 'When is a log entry considered committed in Raft?',
        options: [
          'As soon as the client sends the HTTP request',
          'Once the leader replicates the entry to a majority quorum of nodes in its current term',
          'After only the leader appends it locally',
          'When all nodes have rebooted cleanly',
        ],
        correctOptionIndex: 1,
        explanation: 'A Raft entry is safely committed once persisted on a majority of cluster nodes.',
      },
      {
        prompt: 'In a 5-node consensus cluster, how many node failures can the cluster tolerate while maintaining quorum writes?',
        options: ['1 failure', '2 failures', '3 failures', '4 failures'],
        correctOptionIndex: 1,
        explanation: 'A 5-node cluster requires a majority of 3 nodes for quorum, allowing at most 2 failures.',
      },
      {
        prompt: 'What condition describes "split-brain" in a distributed cluster?',
        options: [
          'A server runs out of swap memory',
          'Two disconnected partitions both elect separate leaders and accept conflicting writes',
          'Replication lag stays below 1 millisecond',
          'Clients retry idempotent GET requests',
        ],
        correctOptionIndex: 1,
        explanation: 'Split-brain occurs when two subsets of nodes both act as primary simultaneously, causing divergent state.',
      },
    ],
  },
  {
    courseTitle: 'Distributed Systems & Cloud Infrastructure',
    title: 'Docker & Container Isolation Quiz',
    description: 'Covers Linux namespaces, cgroups, image layers, and multi-stage Dockerfile optimization.',
    topic: 'DevOps',
    passingScore: 60,
    createdByEmail: 'ananyasharma.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'Which Linux kernel feature restricts how much CPU and RAM a container can consume?',
        options: ['cgroups (Control Groups)', 'iptables NAT', 'chroot', 'systemd timers'],
        correctOptionIndex: 0,
        explanation: 'Control groups (cgroups) meter and enforce resource quotas such as CPU shares, memory limits, and block I/O.',
      },
      {
        prompt: 'What is the primary role of Linux namespaces in containers?',
        options: [
          'Compiling TypeScript to machine code',
          'Isolating visibility of system resources (PIDs, network interfaces, mounts, users) per container',
          'Encrypting container images at rest',
          'Allocating public DNS domain names',
        ],
        correctOptionIndex: 1,
        explanation: 'Namespaces virtualize global system resources so each container sees its own isolated process tree, filesystem mounts, and network stack.',
      },
      {
        prompt: 'Why are multi-stage Docker builds widely used for production services?',
        options: [
          'They allow running Windows kernels inside Alpine Linux',
          'They compile dependencies in a builder stage and copy only runtime artifacts into a minimal final image',
          'They bypass Dockerfile layer caching',
          'They store database backups inside every image layer',
        ],
        correctOptionIndex: 1,
        explanation: 'Multi-stage builds discard compilers and dev dependencies from the final image, cutting size and attack surface.',
      },
      {
        prompt: 'How should Dockerfile instructions be ordered to maximize build cache hits?',
        options: [
          'COPY entire source tree first, then install package.json dependencies',
          'Copy package*.json and run dependency install before copying frequently changing application source code',
          'Combine every command into random layer order',
          'Avoid using .dockerignore',
        ],
        correctOptionIndex: 1,
        explanation: 'Placing stable layers (package manifest + install) before application code preserves cached dependency layers across code edits.',
      },
      {
        prompt: 'Why should production containers avoid running processes as the root user?',
        options: [
          'Non-root execution reduces privilege-escalation blast radius if the application process is compromised',
          'Containers cannot open port 8080 as root',
          'Docker forbids root users in Alpine images',
          'Root users double memory overhead',
        ],
        correctOptionIndex: 0,
        explanation: 'Running with a least-privilege non-root UID limits impact in the event of an application vulnerability or container breakout.',
      },
    ],
  },
  {
    courseTitle: 'Data Structures & Algorithmic Analysis',
    title: 'Trees, BST & AVL Rotations Quiz',
    description: 'Assesses binary search tree properties, height balance factors, and time complexity.',
    topic: 'Trees',
    passingScore: 60,
    createdByEmail: 'meeranair.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'Which traversal of a Binary Search Tree (BST) yields keys in sorted non-decreasing order?',
        options: ['Pre-order traversal', 'In-order traversal', 'Post-order traversal', 'Level-order traversal'],
        correctOptionIndex: 1,
        explanation: 'In-order traversal visits Left subtree, Root, then Right subtree, producing sorted keys in a valid BST.',
      },
      {
        prompt: 'What is the worst-case search time complexity in an unbalanced BST with N nodes?',
        options: ['O(1)', 'O(log N)', 'O(N)', 'O(N log N)'],
        correctOptionIndex: 2,
        explanation: 'Inserting already-sorted keys into an unbalanced BST degrades it into a skewed chain of height N.',
      },
      {
        prompt: 'In an AVL tree, what is the permissible range for the balance factor (height(left) - height(right)) of any node?',
        options: ['0 only', '-1, 0, or +1', '-2 to +2', 'Any non-negative integer'],
        correctOptionIndex: 1,
        explanation: 'AVL trees maintain strict height balance where every node balance factor lies in {-1, 0, +1}.',
      },
      {
        prompt: 'Which rotation sequence fixes a Left-Right (LR) imbalance after inserting into the right child of a left subtree?',
        options: [
          'Single Right rotation on the root',
          'Left rotation on the left child followed by Right rotation on the root',
          'Single Left rotation on the root',
          'Swap root with leaf directly',
        ],
        correctOptionIndex: 1,
        explanation: 'An LR imbalance requires a double rotation: left rotation on the left child, then right rotation on the unbalanced ancestor.',
      },
      {
        prompt: 'What is the guaranteed height upper bound for a balanced AVL tree containing N nodes?',
        options: ['O(1)', 'O(log N)', 'O(sqrt(N))', 'O(N)'],
        correctOptionIndex: 1,
        explanation: 'Height-balancing rotations keep AVL tree height logarithmic in N, ensuring O(log N) lookup, insertion, and deletion.',
      },
    ],
  },
  {
    courseTitle: 'Data Structures & Algorithmic Analysis',
    title: 'Graph Traversal & Shortest Paths Quiz',
    description: 'Covers BFS, DFS, cycle detection, and graph representations.',
    topic: 'Graphs',
    passingScore: 60,
    createdByEmail: 'ekataamol.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'Which data structure directly drives Breadth-First Search (BFS) traversal order?',
        options: ['LIFO Stack', 'FIFO Queue', 'Binary Min-Heap', 'Disjoint-Set Union'],
        correctOptionIndex: 1,
        explanation: 'BFS explores vertices layer by layer in order of distance from the source using a FIFO Queue.',
      },
      {
        prompt: 'For an unweighted graph with V vertices and E edges, which algorithm finds the shortest path (minimum hops) from a source?',
        options: ['Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Prim Minimum Spanning Tree', 'Floyd-Warshall only'],
        correctOptionIndex: 1,
        explanation: 'BFS visits nodes in non-decreasing edge-count order from the source, guaranteeing minimum-edge shortest paths in O(V + E).',
      },
      {
        prompt: 'What is the time complexity of DFS on a graph represented using an adjacency list?',
        options: ['O(V^2)', 'O(V + E)', 'O(E log V)', 'O(V * E)'],
        correctOptionIndex: 1,
        explanation: 'Adjacency-list DFS inspects each vertex once and traverses each incident edge at most twice (undirected) or once (directed), yielding O(V + E).',
      },
      {
        prompt: 'A directed graph has a valid Topological Ordering if and only if it is:',
        options: [
          'A complete bipartite graph',
          'A Directed Acyclic Graph (DAG)',
          'Weighted with positive integers',
          'Undirected and connected',
        ],
        correctOptionIndex: 1,
        explanation: 'Any directed cycle introduces circular dependencies, so only Directed Acyclic Graphs admit a topological sort.',
      },
      {
        prompt: 'When is an adjacency list more space-efficient than an adjacency matrix?',
        options: [
          'In sparse graphs where E << V^2',
          'In dense complete graphs where E ~ V^2',
          'Whenever edge weights are floating-point numbers',
          'Only for trees with fewer than 5 vertices',
        ],
        correctOptionIndex: 0,
        explanation: 'An adjacency matrix always uses O(V^2) space, whereas an adjacency list uses O(V + E) space.',
      },
    ],
  },
  {
    courseTitle: 'Product Management for Technical Systems',
    title: 'Technical Discovery & PRDs Quiz',
    description: 'Tests product discovery, RICE prioritization, PRDs, and measurable product metrics.',
    topic: 'Product Strategy',
    passingScore: 60,
    createdByEmail: 'meeranair.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'In the RICE prioritization framework, what do the four letters represent?',
        options: [
          'Risk, Integration, Cost, Execution',
          'Reach, Impact, Confidence, Effort',
          'Revenue, Innovation, Customer, Engineering',
          'Roadmap, Iteration, Compliance, Efficiency',
        ],
        correctOptionIndex: 1,
        explanation: 'RICE computes priority as (Reach * Impact * Confidence) / Effort.',
      },
      {
        prompt: 'Why are leading open-ended discovery questions preferred over pitching feature ideas during user interviews?',
        options: [
          'They uncover real behavioral pain points rather than polite hypothetical agreement',
          'They force users to design database schemas',
          'They eliminate the need for usability testing',
          'They reduce interview duration to under 2 minutes',
        ],
        correctOptionIndex: 0,
        explanation: 'Asking about past behavior and workflows prevents confirmation bias and reveals genuine user problems.',
      },
      {
        prompt: 'Which section belongs in a high-quality technical PRD?',
        options: [
          'Line-by-line variable names for CSS stylesheets',
          'Problem statement, user stories, acceptance criteria, non-functional requirements, and success metrics',
          'Personal opinions without measurable hypotheses',
          'Raw production database credentials',
        ],
        correctOptionIndex: 1,
        explanation: 'A strong PRD aligns product, design, and engineering on goals, scope, constraints, and measurable outcomes.',
      },
      {
        prompt: 'What characterizes an effective Minimum Viable Product (MVP)?',
        options: [
          'Shipping broken core authentication to save time',
          'A reliable vertical slice delivering core user value to validate a hypothesis rapidly',
          'Building every secondary feature before any user feedback',
          'Replacing production infrastructure with static mockups forever',
        ],
        correctOptionIndex: 1,
        explanation: 'An MVP is intentionally scoped to test core value assumptions reliably while minimizing wasted engineering effort.',
      },
      {
        prompt: 'Why is "total registered accounts ever" often considered a vanity metric compared to weekly active retention?',
        options: [
          'It never decreases even if newly signed-up users churn immediately after day one',
          'Databases cannot count rows reliably',
          'Retention ignores onboarding friction',
          'Active retention only applies to hardware products',
        ],
        correctOptionIndex: 0,
        explanation: 'Cumulative signups always trend upward and mask churn, whereas cohort retention reflects sustained user value.',
      },
    ],
  },
  {
    courseTitle: 'Cloud Security & Identity Governance',
    title: 'Zero-Trust IAM & KMS Quiz',
    description: 'Assesses Zero-Trust concepts, RBAC, OAuth 2.0 PKCE, and KMS envelope encryption.',
    topic: 'IAM & Zero Trust',
    passingScore: 60,
    createdByEmail: 'ananyasharma.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'What core assumption underpins Zero-Trust Network Architecture?',
        options: [
          'Traffic inside the corporate VPN is implicitly trustworthy forever',
          'No user, device, or service is trusted by default regardless of network location; every request is verified',
          'Passwords never need rotation inside private subnets',
          'Encryption is unnecessary behind a firewall',
        ],
        correctOptionIndex: 1,
        explanation: 'Zero Trust replaces implicit network-location trust with continuous explicit authentication and authorization.',
      },
      {
        prompt: 'How does the Principle of Least Privilege protect cloud workloads?',
        options: [
          'Grants admin access to every microservice for convenience',
          'Grants an identity only the minimum permissions and scope required to perform its specific task',
          'Disables audit logging for IAM roles',
          'Shares a single static root API key across developers',
        ],
        correctOptionIndex: 1,
        explanation: 'Least privilege shrinks the blast radius if credentials or workloads are compromised.',
      },
      {
        prompt: 'Why does OAuth 2.0 recommend PKCE (Proof Key for Code Exchange) for public SPA and mobile clients?',
        options: [
          'To store client secrets safely inside browser JavaScript',
          'To prevent authorization code interception attacks without needing a static client secret',
          'To disable HTTPS requirements',
          'To skip user consent completely',
        ],
        correctOptionIndex: 1,
        explanation: 'PKCE binds the authorization code to a cryptographically random code_verifier held only by the requesting client.',
      },
      {
        prompt: 'In envelope encryption with a Cloud KMS, how is a large object encrypted efficiently?',
        options: [
          'Send the entire gigabyte payload across the network to KMS for every byte',
          'Encrypt data locally with a fast symmetric Data Encryption Key (DEK), then wrap the DEK using a KMS Key Encryption Key (KEK)',
          'Store plaintext payloads alongside hashes',
          'Use Base64 encoding instead of AES',
        ],
        correctOptionIndex: 1,
        explanation: 'Envelope encryption avoids sending large payloads to KMS while protecting the DEK inside KMS hardware/key hierarchy.',
      },
      {
        prompt: 'In Role-Based Access Control (RBAC) for a multi-tenant LMS, what must every protected query verify alongside user role?',
        options: [
          'The user browser theme preference',
          'Tenant/organization ownership (organizationId) and resource scope derived from verified server identity',
          'Client-submitted role flags in localStorage',
          'Only HTTP status code 200',
        ],
        correctOptionIndex: 1,
        explanation: 'Enforcing tenant scoping from the signed token prevents cross-organization IDOR data leaks.',
      },
    ],
  },
  {
    courseTitle: 'Object Oriented Programming for Engineers',
    title: 'OOP & SOLID Design Principles Quiz',
    description: 'Tests encapsulation, polymorphism, composition over inheritance, and SOLID principles.',
    topic: 'Design Principles',
    passingScore: 60,
    createdByEmail: 'rohandeshmukh.cs25@bmsce.ac.in',
    questions: [
      {
        prompt: 'What does the Open/Closed Principle (O in SOLID) state?',
        options: [
          'Classes should keep all fields public',
          'Software entities should be open for extension, but closed for modification',
          'Every file must contain only one static method',
          'Subclasses cannot override parent methods',
        ],
        correctOptionIndex: 1,
        explanation: 'Open/Closed encourages extending behavior via abstractions/polymorphism rather than editing stable core code.',
      },
      {
        prompt: 'Which SOLID principle is violated when a subclass throws UnsupportedOperationException for a method promised by its base class?',
        options: [
          'Single Responsibility Principle',
          'Liskov Substitution Principle (LSP)',
          'Interface Segregation Principle',
          'Encapsulation',
        ],
        correctOptionIndex: 1,
        explanation: 'LSP requires subtypes to honor the behavioral contracts of their supertypes so callers can substitute them safely.',
      },
      {
        prompt: 'Why do engineers frequently prefer "composition over inheritance" when sharing behavior?',
        options: [
          'Composition prevents runtime polymorphism',
          'Composition avoids rigid class hierarchies and fragile base class coupling by delegating to pluggable interfaces',
          'Java only supports interfaces and has no classes',
          'Inheritance cannot invoke constructors',
        ],
        correctOptionIndex: 1,
        explanation: 'Composition lets components swap strategies at runtime and keeps class hierarchies shallow and testable.',
      },
      {
        prompt: 'How does the Dependency Inversion Principle improve testability?',
        options: [
          'High-level business modules depend on interfaces/abstractions rather than concrete database/HTTP implementations',
          'Concrete classes instantiate global singletons directly inside constructors',
          'Unit tests connect directly to production databases',
          'All methods become static helpers',
        ],
        correctOptionIndex: 0,
        explanation: 'Depending on abstractions allows tests to inject lightweight fakes or mocks without modifying business logic.',
      },
      {
        prompt: 'In Java, what mechanism resolves which overridden method implementation executes at runtime?',
        options: [
          'Compile-time preprocessor macros',
          'Dynamic method dispatch based on the actual object instance type',
          'Alphabetical method name sorting',
          'Manual pointer casting in main()',
        ],
        correctOptionIndex: 1,
        explanation: 'Runtime polymorphism uses dynamic dispatch to invoke the overridden method belonging to the actual runtime instance.',
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// 5. Enrollment Plan (lesson count targets computed dynamically from course lessons)
// ─────────────────────────────────────────────────────────────────────────────
// mode: 'all' | 'ratio' (with ratio 0..1)
const ENROLLMENT_PLAN = [
  // Dharya Goyal (enrolled in 4 courses; DBMS preserves existing completed lesson!)
  { email: 'dharyagoyal.cs25@bmsce.ac.in', courseTitle: 'DBMS', ratio: 0.67 },
  { email: 'dharyagoyal.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', ratio: 0.63 },
  { email: 'dharyagoyal.cs25@bmsce.ac.in', courseTitle: 'Data Structures & Algorithmic Analysis', ratio: 1.0 },
  { email: 'dharyagoyal.cs25@bmsce.ac.in', courseTitle: 'Distributed Systems & Cloud Infrastructure', ratio: 0.5 },

  // Aarav Kulkarni (Excelling)
  { email: 'aaravkulkarni.cs25@bmsce.ac.in', courseTitle: 'DBMS', ratio: 1.0 },
  { email: 'aaravkulkarni.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', ratio: 0.88 },
  { email: 'aaravkulkarni.cs25@bmsce.ac.in', courseTitle: 'Distributed Systems & Cloud Infrastructure', ratio: 0.75 },
  { email: 'aaravkulkarni.cs25@bmsce.ac.in', courseTitle: 'Cloud Security & Identity Governance', ratio: 1.0 },

  // Ishita Verma (Excelling)
  { email: 'ishitaverma.cs25@bmsce.ac.in', courseTitle: 'DBMS', ratio: 0.83 },
  { email: 'ishitaverma.cs25@bmsce.ac.in', courseTitle: 'Data Structures & Algorithmic Analysis', ratio: 1.0 },
  { email: 'ishitaverma.cs25@bmsce.ac.in', courseTitle: 'Object Oriented Programming for Engineers', ratio: 0.75 },

  // Karthik Rao (On Track)
  { email: 'karthikrao.cs25@bmsce.ac.in', courseTitle: 'DBMS', ratio: 0.5 },
  { email: 'karthikrao.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', ratio: 0.63 },
  { email: 'karthikrao.cs25@bmsce.ac.in', courseTitle: 'Object Oriented Programming for Engineers', ratio: 0.5 },

  // Sneha Patel (Mixed / Needs Support on Transactions)
  { email: 'snehapatel.cs25@bmsce.ac.in', courseTitle: 'DBMS', ratio: 0.5 },
  { email: 'snehapatel.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', ratio: 0.5 },
  { email: 'snehapatel.cs25@bmsce.ac.in', courseTitle: 'Product Management for Technical Systems', ratio: 0.75 },

  // Vikramaditya Joshi (Needs Support)
  { email: 'vikramjoshi.cs25@bmsce.ac.in', courseTitle: 'DBMS', ratio: 0.33 },
  { email: 'vikramjoshi.cs25@bmsce.ac.in', courseTitle: 'Distributed Systems & Cloud Infrastructure', ratio: 0.25 },
  { email: 'vikramjoshi.cs25@bmsce.ac.in', courseTitle: 'Object Oriented Programming for Engineers', ratio: 0.25 },

  // Nandini Iyer (Excelling)
  { email: 'nandiniiyer.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', ratio: 1.0 },
  { email: 'nandiniiyer.cs25@bmsce.ac.in', courseTitle: 'Data Structures & Algorithmic Analysis', ratio: 0.75 },
  { email: 'nandiniiyer.cs25@bmsce.ac.in', courseTitle: 'Product Management for Technical Systems', ratio: 1.0 },

  // Pranav Hegde (Needs Support)
  { email: 'pranavhegde.cs25@bmsce.ac.in', courseTitle: 'Distributed Systems & Cloud Infrastructure', ratio: 0.25 },
  { email: 'pranavhegde.cs25@bmsce.ac.in', courseTitle: 'Cloud Security & Identity Governance', ratio: 0.25 },
  { email: 'pranavhegde.cs25@bmsce.ac.in', courseTitle: 'Data Structures & Algorithmic Analysis', ratio: 0.5 },

  // Riya Deshpande (On Track)
  { email: 'riyadeshpande.cs25@bmsce.ac.in', courseTitle: 'Product Management for Technical Systems', ratio: 0.75 },
  { email: 'riyadeshpande.cs25@bmsce.ac.in', courseTitle: 'Cloud Security & Identity Governance', ratio: 0.5 },
  { email: 'riyadeshpande.cs25@bmsce.ac.in', courseTitle: 'DBMS', ratio: 0.67 },

  // Siddharth Menon (On Track)
  { email: 'siddharthmenon.cs25@bmsce.ac.in', courseTitle: 'Object Oriented Programming for Engineers', ratio: 0.75 },
  { email: 'siddharthmenon.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', ratio: 0.5 },
  { email: 'siddharthmenon.cs25@bmsce.ac.in', courseTitle: 'Cloud Security & Identity Governance', ratio: 0.75 },
];

// ─────────────────────────────────────────────────────────────────────────────
// 6. Quiz Attempt Plan (skips if (learner, quiz) already has any attempt!)
//    Gives realistic scores spanning Excelling, On Track, and Needs Support
// ─────────────────────────────────────────────────────────────────────────────
const QUIZ_ATTEMPT_PLAN = [
  // Dharya Goyal already has Normalization (80%) & SQL (100%) in DB -> preserved untouched!
  { email: 'dharyagoyal.cs25@bmsce.ac.in', courseTitle: 'DBMS', quizTitle: 'Transactions & ACID Properties Quiz', correct: 4, hoursAgo: 18 },
  { email: 'dharyagoyal.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', quizTitle: 'HTTP, REST APIs & Express Routing Quiz', correct: 5, hoursAgo: 14 },
  { email: 'dharyagoyal.cs25@bmsce.ac.in', courseTitle: 'Data Structures & Algorithmic Analysis', quizTitle: 'Trees, BST & AVL Rotations Quiz', correct: 4, hoursAgo: 10 },

  // Aarav Kulkarni (Excelling ~90%)
  { email: 'aaravkulkarni.cs25@bmsce.ac.in', courseTitle: 'DBMS', quizTitle: 'SQL', correct: 5, hoursAgo: 46 },
  { email: 'aaravkulkarni.cs25@bmsce.ac.in', courseTitle: 'DBMS', quizTitle: 'Transactions & ACID Properties Quiz', correct: 4, hoursAgo: 40 },
  { email: 'aaravkulkarni.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', quizTitle: 'HTTP, REST APIs & Express Routing Quiz', correct: 5, hoursAgo: 35 },
  { email: 'aaravkulkarni.cs25@bmsce.ac.in', courseTitle: 'Distributed Systems & Cloud Infrastructure', quizTitle: 'CAP Theorem & Raft Consensus Quiz', correct: 4, hoursAgo: 28 },
  { email: 'aaravkulkarni.cs25@bmsce.ac.in', courseTitle: 'Cloud Security & Identity Governance', quizTitle: 'Zero-Trust IAM & KMS Quiz', correct: 5, hoursAgo: 20 },

  // Ishita Verma (Excelling ~85%)
  { email: 'ishitaverma.cs25@bmsce.ac.in', courseTitle: 'DBMS', quizTitle: 'Normalization (Intermediate AI Draft)', correct: 4, hoursAgo: 52 },
  { email: 'ishitaverma.cs25@bmsce.ac.in', courseTitle: 'Data Structures & Algorithmic Analysis', quizTitle: 'Trees, BST & AVL Rotations Quiz', correct: 5, hoursAgo: 38 },
  { email: 'ishitaverma.cs25@bmsce.ac.in', courseTitle: 'Data Structures & Algorithmic Analysis', quizTitle: 'Graph Traversal & Shortest Paths Quiz', correct: 4, hoursAgo: 26 },
  { email: 'ishitaverma.cs25@bmsce.ac.in', courseTitle: 'Object Oriented Programming for Engineers', quizTitle: 'OOP & SOLID Design Principles Quiz', correct: 4, hoursAgo: 16 },

  // Karthik Rao (On Track ~73%)
  { email: 'karthikrao.cs25@bmsce.ac.in', courseTitle: 'DBMS', quizTitle: 'SQL', correct: 4, hoursAgo: 60 },
  { email: 'karthikrao.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', quizTitle: 'HTTP, REST APIs & Express Routing Quiz', correct: 3, hoursAgo: 44 },
  { email: 'karthikrao.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', quizTitle: 'MongoDB Schema & Aggregation Quiz', correct: 4, hoursAgo: 30 },
  { email: 'karthikrao.cs25@bmsce.ac.in', courseTitle: 'Object Oriented Programming for Engineers', quizTitle: 'OOP & SOLID Design Principles Quiz', correct: 4, hoursAgo: 22 },

  // Sneha Patel (Needs Support 53% overall, low on Transactions & REST)
  { email: 'snehapatel.cs25@bmsce.ac.in', courseTitle: 'DBMS', quizTitle: 'SQL', correct: 3, hoursAgo: 70 },
  { email: 'snehapatel.cs25@bmsce.ac.in', courseTitle: 'DBMS', quizTitle: 'Transactions & ACID Properties Quiz', correct: 2, hoursAgo: 48 },
  { email: 'snehapatel.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', quizTitle: 'HTTP, REST APIs & Express Routing Quiz', correct: 3, hoursAgo: 24 },
  { email: 'snehapatel.cs25@bmsce.ac.in', courseTitle: 'Product Management for Technical Systems', quizTitle: 'Technical Discovery & PRDs Quiz', correct: 3, hoursAgo: 12 },

  // Vikramaditya Joshi (Needs Support 47% overall)
  { email: 'vikramjoshi.cs25@bmsce.ac.in', courseTitle: 'DBMS', quizTitle: 'Normalization (Intermediate AI Draft)', correct: 2, hoursAgo: 55 },
  { email: 'vikramjoshi.cs25@bmsce.ac.in', courseTitle: 'Distributed Systems & Cloud Infrastructure', quizTitle: 'CAP Theorem & Raft Consensus Quiz', correct: 2, hoursAgo: 33 },
  { email: 'vikramjoshi.cs25@bmsce.ac.in', courseTitle: 'Object Oriented Programming for Engineers', quizTitle: 'OOP & SOLID Design Principles Quiz', correct: 3, hoursAgo: 15 },

  // Nandini Iyer (Excelling ~93%)
  { email: 'nandiniiyer.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', quizTitle: 'MongoDB Schema & Aggregation Quiz', correct: 5, hoursAgo: 42 },
  { email: 'nandiniiyer.cs25@bmsce.ac.in', courseTitle: 'Data Structures & Algorithmic Analysis', quizTitle: 'Graph Traversal & Shortest Paths Quiz', correct: 4, hoursAgo: 29 },
  { email: 'nandiniiyer.cs25@bmsce.ac.in', courseTitle: 'Product Management for Technical Systems', quizTitle: 'Technical Discovery & PRDs Quiz', correct: 5, hoursAgo: 9 },

  // Pranav Hegde (Needs Support 47% overall)
  { email: 'pranavhegde.cs25@bmsce.ac.in', courseTitle: 'Distributed Systems & Cloud Infrastructure', quizTitle: 'CAP Theorem & Raft Consensus Quiz', correct: 2, hoursAgo: 62 },
  { email: 'pranavhegde.cs25@bmsce.ac.in', courseTitle: 'Distributed Systems & Cloud Infrastructure', quizTitle: 'Docker & Container Isolation Quiz', correct: 3, hoursAgo: 36 },
  { email: 'pranavhegde.cs25@bmsce.ac.in', courseTitle: 'Cloud Security & Identity Governance', quizTitle: 'Zero-Trust IAM & KMS Quiz', correct: 2, hoursAgo: 19 },

  // Riya Deshpande (On Track 73%)
  { email: 'riyadeshpande.cs25@bmsce.ac.in', courseTitle: 'DBMS', quizTitle: 'SQL', correct: 4, hoursAgo: 41 },
  { email: 'riyadeshpande.cs25@bmsce.ac.in', courseTitle: 'Product Management for Technical Systems', quizTitle: 'Technical Discovery & PRDs Quiz', correct: 4, hoursAgo: 21 },
  { email: 'riyadeshpande.cs25@bmsce.ac.in', courseTitle: 'Cloud Security & Identity Governance', quizTitle: 'Zero-Trust IAM & KMS Quiz', correct: 3, hoursAgo: 7 },

  // Siddharth Menon (On Track 73%)
  { email: 'siddharthmenon.cs25@bmsce.ac.in', courseTitle: 'Full-Stack Web Architecture', quizTitle: 'MongoDB Schema & Aggregation Quiz', correct: 4, hoursAgo: 31 },
  { email: 'siddharthmenon.cs25@bmsce.ac.in', courseTitle: 'Object Oriented Programming for Engineers', quizTitle: 'OOP & SOLID Design Principles Quiz', correct: 4, hoursAgo: 17 },
  { email: 'siddharthmenon.cs25@bmsce.ac.in', courseTitle: 'Cloud Security & Identity Governance', quizTitle: 'Zero-Trust IAM & KMS Quiz', correct: 3, hoursAgo: 5 },
];

async function getCollectionCounts() {
  const db = mongoose.connection.db;
  const cols = await db.listCollections().toArray();
  const names = cols
    .map((c) => c.name)
    .filter((n) => !n.startsWith('system.'))
    .sort();
  const counts = {};
  for (const name of names) {
    counts[name] = await db.collection(name).countDocuments({});
  }
  return counts;
}

function getAllLessonIds(course) {
  const ids = [];
  for (const mod of course.modules || []) {
    for (const lesson of mod.lessons || []) {
      if (lesson?._id) ids.push(String(lesson._id));
    }
  }
  return ids;
}

export async function runSeedFullDemo() {
  const connected = await connectDB();
  if (!connected || mongoose.connection.readyState !== 1) {
    throw new Error('Could not connect to MongoDB. Check MONGODB_URI in server/.env.');
  }

  try {
    const beforeCounts = await getCollectionCounts();
    console.log('[SeedFullDemo] Before collection counts:', beforeCounts);

    // 1. Resolve BMSCE Organization and existing Admin
    const org =
      (await Organization.findOne({ name: 'BMSCE' })) ||
      (await Organization.findOne().sort({ createdAt: 1 }));

    if (!org) {
      throw new Error('No Organization document found in database. Complete initial setup first.');
    }

    const adminUser =
      (await User.findOne({ organizationId: org._id, role: 'admin' }).sort({ createdAt: 1 })) ||
      null;
    if (!adminUser) {
      throw new Error('No Admin user found for BMSCE organization.');
    }

    console.log(`[SeedFullDemo] Target Organization: "${org.name}" (${org._id})`);
    console.log(`[SeedFullDemo] Preserved Admin: "${adminUser.name}" (${adminUser.email})`);

    // 2. Idempotently find or create Instructors & Learners
    const defaultPasswordHash = await User.hashPassword(DEMO_USER_PASSWORD);
    const userByEmail = new Map();

    const ensureUsers = async (specs, role) => {
      for (const spec of specs) {
        const cleanEmail = spec.email.toLowerCase();
        let user = await User.findOne({ organizationId: org._id, email: cleanEmail });
        if (!user) {
          user = await User.create({
            name: spec.name,
            email: cleanEmail,
            passwordHash: defaultPasswordHash,
            role,
            isActive: true,
            organizationId: org._id,
          });
          console.log(`[SeedFullDemo] Created ${role}: ${user.name} <${user.email}>`);
        } else {
          console.log(`[SeedFullDemo] Preserved existing ${user.role}: ${user.name} <${user.email}>`);
        }
        userByEmail.set(cleanEmail, user);
      }
    };

    await ensureUsers(DEMO_INSTRUCTORS, 'instructor');
    await ensureUsers(DEMO_LEARNERS, 'learner');

    // 3. Enrich Courses (assign BMSCE instructors, fill empty videoUrls/notes, add missing modules)
    const courses = await Course.find({ organizationId: org._id });
    const courseByTitle = new Map();

    for (const course of courses) {
      const spec = COURSE_ENRICHMENTS[course.title];
      if (spec) {
        let modified = false;

        if (spec.description && (!course.description || course.description === 'DBMS demo')) {
          course.description = spec.description;
          modified = true;
        }

        const primaryInstr = userByEmail.get(spec.primaryInstructorEmail.toLowerCase());
        if (primaryInstr && !course.instructorId) {
          course.instructorId = primaryInstr._id;
          course.instructor = primaryInstr.name;
          course.instructorEmail = primaryInstr.email.toLowerCase();
          modified = true;
        } else if (course.instructorId && !course.instructorEmail) {
          const ownerFromMap = Array.from(userByEmail.values()).find(
            (u) => String(u._id) === String(course.instructorId)
          );
          const resolvedEmail = ownerFromMap?.email || primaryInstr?.email || '';
          if (resolvedEmail) {
            course.instructorEmail = resolvedEmail.toLowerCase();
            modified = true;
          }
        }

        const desiredAssignedIds = (spec.assignedInstructorEmails || [])
          .map((e) => userByEmail.get(e.toLowerCase())?._id)
          .filter(Boolean)
          .map(String);
        const currentAssignedIds = (course.assignedInstructors || []).map(String);
        const isSameAssignment =
          desiredAssignedIds.length === currentAssignedIds.length &&
          desiredAssignedIds.every((id) => currentAssignedIds.includes(id));

        if (!isSameAssignment && desiredAssignedIds.length > 0) {
          course.assignedInstructors = desiredAssignedIds.map(
            (id) => new mongoose.Types.ObjectId(id)
          );
          modified = true;
        }

        // Fill missing metadata on existing lessons (preserving all existing lesson _ids)
        for (const mod of course.modules || []) {
          for (const lesson of mod.lessons || []) {
            const lessonPatch = spec.lessonFillByTitle?.[lesson.title];
            if (!lessonPatch) continue;

            if (!lesson.videoUrl && lessonPatch.videoUrl) {
              lesson.videoUrl = lessonPatch.videoUrl;
              modified = true;
            }
            if (!lesson.videoTitle && lessonPatch.videoTitle) {
              lesson.videoTitle = lessonPatch.videoTitle;
              modified = true;
            }
            if (!lesson.content && lessonPatch.content) {
              lesson.content = lessonPatch.content;
              modified = true;
            }
            if (!lesson.resourceUrl && lessonPatch.resourceUrl) {
              lesson.resourceUrl = lessonPatch.resourceUrl;
              modified = true;
            }
            if (
              (!lesson.topic || lesson.topic === 'Orientation' || lesson.topic === 'Core Concepts') &&
              lessonPatch.topic
            ) {
              lesson.topic = lessonPatch.topic;
              modified = true;
            }
            if (lessonPatch.materialType && !lesson.materialType) {
              lesson.materialType = lessonPatch.materialType;
              modified = true;
            }
          }
        }

        // Append extra modules only if no module with that title exists yet
        const existingModuleTitles = new Set(
          (course.modules || []).map((m) => String(m.title || '').trim().toLowerCase())
        );
        for (const extraMod of spec.extraModules || []) {
          if (!existingModuleTitles.has(extraMod.title.trim().toLowerCase())) {
            course.modules.push(extraMod);
            existingModuleTitles.add(extraMod.title.trim().toLowerCase());
            modified = true;
          }
        }

        if (modified) {
          await course.save();
          console.log(`[SeedFullDemo] Enriched course: "${course.title}" (${course.modules.length} modules)`);
        }
      }
      courseByTitle.set(course.title, course);
    }

    // 4. Study Materials (idempotent check by { organizationId, courseId, title })
    let createdMaterials = 0;
    for (const matSpec of DEMO_STUDY_MATERIALS) {
      const course = courseByTitle.get(matSpec.courseTitle);
      if (!course) continue;

      const existing = await StudyMaterial.findOne({
        organizationId: org._id,
        courseId: String(course._id),
        title: matSpec.title,
      });
      if (existing) continue;

      const author = userByEmail.get(matSpec.createdByEmail.toLowerCase()) || adminUser;
      await StudyMaterial.create({
        title: matSpec.title,
        courseId: String(course._id),
        courseTitle: course.title,
        topic: matSpec.topic,
        type: matSpec.type,
        content: matSpec.content,
        resourceUrl: matSpec.resourceUrl || '',
        durationMinutes: matSpec.durationMinutes,
        createdBy: author.name,
        createdById: author._id,
        organizationId: org._id,
      });
      createdMaterials++;
    }
    console.log(`[SeedFullDemo] StudyMaterials created: ${createdMaterials}`);

    // 4b. Attach downloadable DBMS PDF Study Materials (idempotent)
    const dbmsCourse = courseByTitle.get('DBMS');
    if (dbmsCourse) {
      const dbmsAuthor =
        userByEmail.get('ekataamol.cs25@bmsce.ac.in') ||
        (dbmsCourse.instructorId ? { _id: dbmsCourse.instructorId, name: dbmsCourse.instructor } : adminUser);
      const pdfRes = await attachDbmsPdfMaterials({
        course: dbmsCourse,
        orgId: org._id,
        authorName: dbmsAuthor.name,
        authorId: dbmsAuthor._id,
      });
      console.log(
        `[SeedFullDemo] DBMS PDFs attached: created=${pdfRes.createdCount}, updated=${pdfRes.updatedCount}`
      );
    }

    // 5. Published Quizzes (idempotent check by { organizationId, courseId, title })
    const quizByKey = new Map();
    const existingQuizzes = await Quiz.find({ organizationId: org._id }).sort({ createdAt: 1 });
    for (const q of existingQuizzes) {
      const key = `${q.courseId}::${q.title}`;
      const prev = quizByKey.get(key);
      if (!prev || (!prev.isPublished && q.isPublished)) {
        quizByKey.set(key, q);
      }
    }

    let createdQuizzes = 0;
    for (const qSpec of DEMO_QUIZZES) {
      const course = courseByTitle.get(qSpec.courseTitle);
      if (!course) continue;

      const key = `${String(course._id)}::${qSpec.title}`;
      if (quizByKey.has(key)) continue;

      const author = userByEmail.get(qSpec.createdByEmail.toLowerCase()) || adminUser;
      const createdQuiz = await Quiz.create({
        title: qSpec.title,
        description: qSpec.description,
        courseId: String(course._id),
        courseTitle: course.title,
        topic: qSpec.topic,
        passingScore: qSpec.passingScore,
        questions: qSpec.questions.map((q) => ({
          prompt: q.prompt,
          options: q.options,
          correctOptionIndex: q.correctOptionIndex,
          explanation: q.explanation,
          topic: qSpec.topic,
        })),
        createdBy: author.name,
        createdById: author._id,
        isPublished: true,
        organizationId: org._id,
      });

      quizByKey.set(key, createdQuiz);
      createdQuizzes++;
    }
    console.log(`[SeedFullDemo] Quizzes created: ${createdQuizzes}`);

    // 6. Enrollments & Lesson Completions (preserves existing completedLessons)
    let createdEnrollments = 0;
    let updatedEnrollments = 0;

    for (const plan of ENROLLMENT_PLAN) {
      const learner = userByEmail.get(plan.email.toLowerCase());
      const course = courseByTitle.get(plan.courseTitle);
      if (!learner || !course) continue;

      const allLessonIds = getAllLessonIds(course);
      const targetCount = Math.min(
        allLessonIds.length,
        Math.max(1, Math.round(allLessonIds.length * plan.ratio))
      );

      let enrollment = await Enrollment.findOne({
        organizationId: org._id,
        courseId: course._id,
        learnerId: learner._id,
      });

      if (!enrollment) {
        const completedLessons = allLessonIds.slice(0, targetCount);
        const stats = computeCourseLessonStats(course, completedLessons);
        const isDone = stats.progressPercentage === 100 && stats.totalLessons > 0;
        await Enrollment.create({
          organizationId: org._id,
          courseId: course._id,
          learnerId: learner._id,
          enrolledBy: adminUser._id,
          completedLessons,
          progressPercentage: stats.progressPercentage,
          status: isDone ? 'completed' : 'enrolled',
          completedAt: isDone ? new Date() : null,
        });
        createdEnrollments++;
      } else {
        // Preserve every existing completed lesson; add up to targetCount if below target
        const mergedSet = new Set((enrollment.completedLessons || []).map(String));
        for (const lid of allLessonIds) {
          if (mergedSet.size >= targetCount) break;
          mergedSet.add(lid);
        }
        const merged = Array.from(mergedSet);
        const stats = computeCourseLessonStats(course, merged);
        const isDone = stats.progressPercentage === 100 && stats.totalLessons > 0;
        const nextStatus = isDone ? 'completed' : 'enrolled';

        if (
          merged.length !== (enrollment.completedLessons || []).length ||
          enrollment.progressPercentage !== stats.progressPercentage ||
          enrollment.status !== nextStatus
        ) {
          enrollment.completedLessons = merged;
          enrollment.progressPercentage = stats.progressPercentage;
          enrollment.status = nextStatus;
          if (isDone && !enrollment.completedAt) {
            enrollment.completedAt = new Date();
          }
          await enrollment.save();
          updatedEnrollments++;
        }
      }
    }
    console.log(
      `[SeedFullDemo] Enrollments created: ${createdEnrollments}, synced/updated: ${updatedEnrollments}`
    );

    // 7. QuizAttempts (preserves all existing attempts; skips if (learner, quiz) already attempted)
    let createdAttempts = 0;
    const nowMs = Date.now();

    for (const attPlan of QUIZ_ATTEMPT_PLAN) {
      const learner = userByEmail.get(attPlan.email.toLowerCase());
      const course = courseByTitle.get(attPlan.courseTitle);
      if (!learner || !course) continue;

      const quiz = quizByKey.get(`${String(course._id)}::${attPlan.quizTitle}`);
      if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) continue;

      const existingAttempt = await QuizAttempt.findOne({
        organizationId: org._id,
        quizId: String(quiz._id),
        learnerId: String(learner._id),
      });
      if (existingAttempt) continue;

      const totalQuestions = quiz.questions.length;
      const targetCorrect = Math.min(totalQuestions, Math.max(0, attPlan.correct));

      const questionResults = quiz.questions.map((q, idx) => {
        const isCorrect = idx < targetCorrect;
        const optionsLen = Array.isArray(q.options) ? q.options.length : 4;
        const selectedOptionIndex = isCorrect
          ? q.correctOptionIndex
          : (q.correctOptionIndex + 1) % Math.max(2, optionsLen);

        return {
          questionId: String(q._id || idx),
          topic: q.topic || quiz.topic,
          selectedOptionIndex,
          correctOptionIndex: q.correctOptionIndex,
          isCorrect,
        };
      });

      const percentage = Math.round((targetCorrect / totalQuestions) * 100);
      const passed = percentage >= (quiz.passingScore || 60);
      const attemptDate = new Date(nowMs - (attPlan.hoursAgo || 12) * 60 * 60 * 1000);

      await QuizAttempt.create({
        organizationId: org._id,
        quizId: String(quiz._id),
        quizTitle: quiz.title,
        courseId: String(course._id),
        courseTitle: course.title,
        topic: quiz.topic,
        learnerId: String(learner._id),
        learnerName: learner.name,
        score: targetCorrect,
        totalQuestions,
        percentage,
        passed,
        questionResults,
        createdAt: attemptDate,
        updatedAt: attemptDate,
      });
      createdAttempts++;
    }
    console.log(`[SeedFullDemo] QuizAttempts created: ${createdAttempts}`);

    const afterCounts = await getCollectionCounts();
    console.log('[SeedFullDemo] After collection counts:', afterCounts);

    return { beforeCounts, afterCounts };
  } finally {
    await mongoose.disconnect();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  runSeedFullDemo()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[SeedFullDemo] Failed:', err.message);
      process.exit(1);
    });
}
