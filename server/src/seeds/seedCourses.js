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
          { title: 'The Anatomy of an HTTP Request/Response', duration: '18 mins', topic: 'Networking', isCompleted: true },
          { title: 'Stateful vs. Stateless RESTful API Principles', duration: '22 mins', topic: 'Architecture', isCompleted: true },
          { title: 'Modern Browser Rendering & DOM Lifecycle', duration: '25 mins', topic: 'Frontend', isCompleted: true },
        ],
      },
      {
        title: 'Module 2: Server-Side Engineering with Express.js',
        order: 2,
        lessons: [
          { title: 'Express Routing & Middleware Execution Pipelines', duration: '30 mins', topic: 'Backend', isCompleted: true },
          { title: 'Centralized Error Handling and HTTP Status Codes', duration: '20 mins', topic: 'Backend', isCompleted: true },
          { title: 'Request Validation and Sanitization Patterns', duration: '24 mins', topic: 'Security', isCompleted: false },
        ],
      },
      {
        title: 'Module 3: NoSQL Database Modeling with MongoDB',
        order: 3,
        lessons: [
          { title: 'Document vs Relational Storage Design', duration: '28 mins', topic: 'Database', isCompleted: false },
          { title: 'Mongoose Schemas, Indexing & Aggregation Pipelines', duration: '35 mins', topic: 'Database', isCompleted: false },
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
          { title: 'Understanding the CAP Theorem in Practice', duration: '24 mins', topic: 'Distributed Systems', isCompleted: true },
          { title: 'Consensus Protocols: Raft and Paxos Explained', duration: '32 mins', topic: 'Algorithms', isCompleted: false },
        ],
      },
      {
        title: 'Module 2: Docker Containers & Isolation Boundaries',
        order: 2,
        lessons: [
          { title: 'Linux Namespaces, cgroups and Container Runtimes', duration: '26 mins', topic: 'DevOps', isCompleted: false },
          { title: 'Multi-stage Dockerfile Optimization', duration: '20 mins', topic: 'DevOps', isCompleted: false },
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
          { title: 'Big-O, Big-Omega and Big-Theta Bounds', duration: '15 mins', topic: 'Complexity', isCompleted: true },
          { title: 'Dynamic Array Doubling & Memory Locality', duration: '20 mins', topic: 'Data Structures', isCompleted: true },
        ],
      },
      {
        title: 'Module 2: Trees and Balanced Hierarchies',
        order: 2,
        lessons: [
          { title: 'Binary Search Trees & Balancing Rotations', duration: '35 mins', topic: 'Trees', isCompleted: true },
          { title: 'Breadth-First and Depth-First Traversals', duration: '25 mins', topic: 'Graphs', isCompleted: true },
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
 * Matches existing courses by title.
 */
export const seedCourses = async () => {
  try {
    let createdCount = 0;
    for (const courseData of demoCourses) {
      const exists = await Course.findOne({ title: courseData.title });
      if (!exists) {
        await Course.create(courseData);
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

