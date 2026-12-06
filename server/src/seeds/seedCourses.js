import Course from '../models/Course.js';

export const demoCourses = [
  {
    title: 'Full-Stack Web Architecture',
    description: 'Master modern full-stack web application development using React, Node.js, Express REST APIs, and MongoDB with industry best practices.',
    category: 'Engineering',
    instructor: 'Dr. Sarah Mitchell',
    level: 'Intermediate',
    duration: '6 weeks',
    progress: 65,
    organizationId: 'org-demo-default',
    thumbnailUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80',
    isPublished: true,
    modules: [
      {
        title: 'Module 1: Client-Server Architecture & HTTP',
        order: 1,
        lessons: [
          {
            title: 'The Anatomy of an HTTP Request/Response',
            duration: '18 mins',
            topic: 'Client-Server Architecture & HTTP',
            videoUrl: 'https://www.youtube.com/watch?v=iYM2zFP3Zn0',
            videoTitle: 'Video Lecture: Anatomy of an HTTP Request & Response',
            content: 'Lecture takeaways: HTTP protocol architecture, request methods (GET, POST, PUT, DELETE), header inspection, status code families (2xx, 3xx, 4xx, 5xx), and connection persistence.',
            materialType: 'lecture_notes',
            resourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
            quizId: 'demo-quiz-1',
            isCompleted: true,
          },
          {
            title: 'Stateful vs. Stateless RESTful API Principles',
            duration: '22 mins',
            topic: 'RESTful Architecture',
            videoUrl: 'https://www.youtube.com/watch?v=-mN3VyJuCjM',
            videoTitle: 'Video Lecture: RESTful API Principles & Constraints',
            content: 'Core REST constraints: stateless client-server interactions, cacheability headers, uniform resource identifiers (URIs), and idempotency guarantees across operations.',
            materialType: 'slides',
            resourceUrl: 'https://restfulapi.net/',
            isCompleted: true,
          },
          {
            title: 'Modern Browser Rendering & DOM Lifecycle',
            duration: '25 mins',
            topic: 'Frontend Lifecycle',
            videoUrl: 'https://www.youtube.com/watch?v=SmE4OwHztCc',
            videoTitle: 'Video Lecture: Critical Rendering Path & DOM Paint',
            content: 'Critical Rendering Path walkthrough: converting HTML to DOM tree, stylesheet parsing to CSSOM, render tree construction, layout reflow, and paint pipeline.',
            materialType: 'lecture_notes',
            resourceUrl: 'https://web.dev/critical-rendering-path/',
            isCompleted: true,
          },
        ],
      },
      {
        title: 'Module 2: Server-Side Engineering with Express.js',
        order: 2,
        lessons: [
          {
            title: 'Express Routing & Middleware Execution Pipelines',
            duration: '30 mins',
            topic: 'Express Routing',
            videoUrl: 'https://www.youtube.com/watch?v=lY6icfhap2o',
            videoTitle: 'Video Lecture: Express.js Routing & Middleware Queues',
            content: 'Structuring modular Express routers, route parameter validation, asynchronous middleware error propagation with next(), and pipeline sequencing.',
            materialType: 'lecture_notes',
            resourceUrl: 'https://expressjs.com/en/guide/routing.html',
            isCompleted: true,
          },
          {
            title: 'Centralized Error Handling and HTTP Status Codes',
            duration: '20 mins',
            topic: 'Error Handling',
            videoUrl: 'https://www.youtube.com/watch?v=DyqVqaf7lC8',
            videoTitle: 'Video Lecture: Express Global Error Boundaries',
            content: 'Designing deterministic error response payloads, operational vs programming exceptions, and centralized error middleware catching unhandled rejections.',
            materialType: 'lecture_notes',
            resourceUrl: 'https://expressjs.com/en/guide/error-handling.html',
            isCompleted: true,
          },
          {
            title: 'Request Validation and Sanitization Patterns',
            duration: '24 mins',
            topic: 'Security',
            videoUrl: 'https://www.youtube.com/watch?v=f2EqECiTBL8',
            videoTitle: 'Video Lecture: Declarative Schema Validation',
            content: 'Preventing injection and malformed inputs with schema validation engines, strict body parsing, and cross-site scripting sanitization.',
            materialType: 'slides',
            resourceUrl: 'https://zod.dev/',
            isCompleted: false,
          },
        ],
      },
      {
        title: 'Module 3: NoSQL Database Modeling with MongoDB',
        order: 3,
        lessons: [
          {
            title: 'Document vs Relational Storage Design',
            duration: '28 mins',
            topic: 'Database Design',
            videoUrl: 'https://www.youtube.com/watch?v=W-b9KGwVECs',
            videoTitle: 'Video Lecture: Document Modeling vs Relational Tables',
            content: 'Embedding sub-documents versus referencing across collections, query access pattern analysis, atomicity boundaries, and denormalization trade-offs.',
            materialType: 'lecture_notes',
            resourceUrl: 'https://www.mongodb.com/docs/manual/core/data-modeling-introduction/',
            isCompleted: false,
          },
          {
            title: 'Mongoose Schemas, Indexing & Aggregation Pipelines',
            duration: '35 mins',
            topic: 'Database Indexing',
            videoUrl: 'https://www.youtube.com/watch?v=DZBGEExL2eE',
            videoTitle: 'Video Lecture: Compound Indexes & Multi-Stage Aggregation',
            content: 'Building robust Mongoose schemas, compound indexes for query selectivity, and constructing high-performance aggregation pipelines ($match, $group, $lookup).',
            materialType: 'lecture_notes',
            resourceUrl: 'https://mongoosejs.com/docs/guide.html',
            isCompleted: false,
          },
        ],
      },
    ],
  },
  {
    title: 'Distributed Systems & Cloud Infrastructure',
    description: 'Deep dive into microservices, containerization, Kubernetes orchestration, resilient networking, and scalable cloud deployment pipelines.',
    category: 'Cloud & DevOps',
    instructor: 'Marcus Vance',
    level: 'Advanced',
    duration: '8 weeks',
    progress: 30,
    organizationId: 'org-demo-default',
    thumbnailUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80',
    isPublished: true,
    modules: [
      {
        title: 'Module 1: Concurrency and Consensus Models',
        order: 1,
        lessons: [
          {
            title: 'Understanding the CAP Theorem in Practice',
            duration: '24 mins',
            topic: 'Distributed Consensus & CAP',
            videoUrl: 'https://www.youtube.com/watch?v=k-Yaq8AHlFA',
            videoTitle: 'Video Lecture: CAP Theorem & Consistency Bounds',
            content: 'In-depth analysis of Consistency vs Availability tradeoffs during network partitions, split-brain mitigation, and quorum reads/writes.',
            materialType: 'lecture_notes',
            resourceUrl: 'https://en.wikipedia.org/wiki/CAP_theorem',
            quizId: 'demo-quiz-2',
            isCompleted: true,
          },
          {
            title: 'Consensus Protocols: Raft and Paxos Explained',
            duration: '32 mins',
            topic: 'Algorithms',
            videoUrl: 'https://www.youtube.com/watch?v=vYp4KVUBNup',
            videoTitle: 'Video Lecture: Raft Consensus Protocol Mechanics',
            content: 'Leader election state machines, randomized election timeouts, replicated append-only logs, and commitment invariants in distributed state machines.',
            materialType: 'slides',
            resourceUrl: 'https://raft.github.io/',
            isCompleted: false,
          },
        ],
      },
      {
        title: 'Module 2: Docker Containers & Isolation Boundaries',
        order: 2,
        lessons: [
          {
            title: 'Linux Namespaces, cgroups and Container Runtimes',
            duration: '26 mins',
            topic: 'DevOps',
            videoUrl: 'https://www.youtube.com/watch?v=0qotVM7mJ_o',
            videoTitle: 'Video Lecture: Linux Namespaces & cgroup Isolation',
            content: 'How container runtimes leverage Linux kernel namespaces (PID, NET, MNT) and cgroups for process isolation and CPU/memory resource boundaries.',
            materialType: 'lecture_notes',
            resourceUrl: 'https://docs.docker.com/get-started/overview/',
            isCompleted: false,
          },
          {
            title: 'Multi-stage Dockerfile Optimization',
            duration: '20 mins',
            topic: 'DevOps',
            videoUrl: 'https://www.youtube.com/watch?v=tc4Zk0_8Q_0',
            videoTitle: 'Video Lecture: Multi-stage Docker Builds for Production',
            content: 'Minimizing production image footprints, stripping build-time tooling, layer caching strategies, and non-root security contexts.',
            materialType: 'slides',
            resourceUrl: 'https://docs.docker.com/build/building/multi-stage/',
            isCompleted: false,
          },
        ],
      },
    ],
  },
  {
    title: 'Data Structures & Algorithmic Analysis',
    description: 'Core computational fundamentals, asymptotic complexity, tree topologies, graph algorithms, and dynamic programming patterns.',
    category: 'Computer Science',
    instructor: 'Prof. Elena Rostova',
    level: 'Beginner',
    duration: '5 weeks',
    progress: 85,
    organizationId: 'org-demo-default',
    thumbnailUrl: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=800&q=80',
    isPublished: true,
    modules: [
      {
        title: 'Module 1: Asymptotic Notation & Array Dynamics',
        order: 1,
        lessons: [
          {
            title: 'Big-O, Big-Omega and Big-Theta Bounds',
            duration: '15 mins',
            topic: 'Complexity',
            videoUrl: 'https://www.youtube.com/watch?v=__vX2sjlpXU',
            videoTitle: 'Video Lecture: Asymptotic Growth Rates & Big-O Notation',
            content: 'Mathematical definitions of upper and lower asymptotic bounds, analyzing iterative nested loops, and amortized aggregate analysis.',
            materialType: 'lecture_notes',
            resourceUrl: 'https://en.wikipedia.org/wiki/Big_O_notation',
            isCompleted: true,
          },
          {
            title: 'Dynamic Array Doubling & Memory Locality',
            duration: '20 mins',
            topic: 'Data Structures',
            videoUrl: 'https://www.youtube.com/watch?v=7_Aeiha0n8E',
            videoTitle: 'Video Lecture: Contiguous Memory & Dynamic Resizing',
            content: 'Amortized O(1) push operations via geometric capacity scaling, cache-line prefetching, and comparing contiguous arrays against linked node structures.',
            materialType: 'slides',
            resourceUrl: 'https://en.wikipedia.org/wiki/Dynamic_array',
            isCompleted: true,
          },
        ],
      },
      {
        title: 'Module 2: Trees and Balanced Hierarchies',
        order: 2,
        lessons: [
          {
            title: 'Binary Search Trees & Balancing Rotations',
            duration: '35 mins',
            topic: 'Asymptotic Complexity & Trees',
            videoUrl: 'https://www.youtube.com/watch?v=9Jry5-82I68',
            videoTitle: 'Video Lecture: AVL Tree Self-Balancing Rotations',
            content: 'Binary Search Tree invariants, worst-case degeneration into linear lists, AVL height balance factors, and left/right rotation mechanics.',
            materialType: 'lecture_notes',
            resourceUrl: 'https://en.wikipedia.org/wiki/Binary_search_tree',
            quizId: 'demo-quiz-3',
            isCompleted: true,
          },
          {
            title: 'Breadth-First and Depth-First Traversals',
            duration: '25 mins',
            topic: 'Graphs',
            videoUrl: 'https://www.youtube.com/watch?v=pcKY4hjDrxk',
            videoTitle: 'Video Lecture: BFS and DFS Tree and Graph Search',
            content: 'Queue-based level-order traversals (BFS) versus recursive and stack-based depth traversals (DFS Pre-order, In-order, Post-order).',
            materialType: 'slides',
            resourceUrl: 'https://en.wikipedia.org/wiki/Tree_traversal',
            isCompleted: true,
          },
        ],
      },
    ],
  },
  {
    title: 'Product Management for Technical Systems',
    description: 'Requirement discovery, user journey mapping, technical MVP scoping, and metrics tracking for enterprise software systems.',
    category: 'Product & Design',
    instructor: 'David Kim',
    level: 'Beginner',
    duration: '4 weeks',
    progress: 10,
    organizationId: 'org-demo-default',
    thumbnailUrl: 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=800&q=80',
    isPublished: true,
    modules: [
      {
        title: 'Module 1: Problem Space Definition & Discovery',
        order: 1,
        lessons: [
          { title: 'Conducting Actionable User Stakeholder Interviews', duration: '22 mins', topic: 'Discovery', isCompleted: true },
          { title: 'Translating Ambiguity into Structured Technical Specs', duration: '28 mins', topic: 'Specifications', isCompleted: false },
        ],
      },
    ],
  },
];

/**
 * Seeds demo courses into MongoDB safely without creating duplicates.
 * Matches existing courses by title and assigns owner metadata when available.
 */
export const seedCourses = async (organizationId = null, ownerUser = null) => {
  try {
    const mongoose = (await import('mongoose')).default;
    let targetOrgId = organizationId;
    if (!targetOrgId) {
      const Organization = (await import('../models/Organization.js')).default;
      const firstOrg = await Organization.findOne().sort({ createdAt: 1 }).lean();
      if (!firstOrg?._id) {
        return { success: false, error: 'No organization exists yet to associate seeded courses.' };
      }
      targetOrgId = firstOrg._id;
    }

    let resolvedOwner = ownerUser;
    if (!resolvedOwner) {
      const User = (await import('../models/User.js')).default;
      resolvedOwner =
        (await User.findOne({
          organizationId: targetOrgId,
          role: 'instructor',
          isActive: { $ne: false },
        })
          .sort({ createdAt: 1 })
          .lean()) ||
        (await User.findOne({
          organizationId: targetOrgId,
          role: 'admin',
          isActive: { $ne: false },
        })
          .sort({ createdAt: 1 })
          .lean());
    }

    const rawOwnerId = resolvedOwner?._id || resolvedOwner?.userId || resolvedOwner?.id || null;
    const ownerObjectId =
      rawOwnerId && mongoose.Types.ObjectId.isValid(rawOwnerId)
        ? new mongoose.Types.ObjectId(rawOwnerId)
        : null;
    const ownerName = typeof resolvedOwner?.name === 'string' ? resolvedOwner.name.trim() : '';
    const ownerEmail =
      typeof resolvedOwner?.email === 'string' ? resolvedOwner.email.trim().toLowerCase() : '';

    let createdCount = 0;
    for (const courseData of demoCourses) {
      const exists = await Course.findOne({
        organizationId: targetOrgId,
        title: courseData.title,
      });
      if (!exists) {
        await Course.create({
          ...courseData,
          instructor: ownerName || courseData.instructor,
          instructorId: ownerObjectId || undefined,
          instructorEmail: ownerEmail,
          assignedInstructors: ownerObjectId ? [ownerObjectId] : [],
          organizationId: targetOrgId,
        });
        createdCount++;
      }
    }
    if (createdCount > 0) {
      console.log(`[Seed] Seeded ${createdCount} demonstration courses successfully.`);
    } else {
      console.log('[Seed] Demonstration courses already exist in database.');
    }
    return { success: true, createdCount };
  } catch (error) {
    console.error(`[Seed] Failed to seed courses: ${error.message}`);
    return { success: false, error: error.message };
  }
};

