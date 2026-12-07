import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

import { connectDB } from './config/db.js';
import { notFoundHandler, errorHandler } from './middleware/error.middleware.js';

import courseRoutes from './routes/course.routes.js';
import materialRoutes from './routes/material.routes.js';
import quizRoutes from './routes/quiz.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import setupRoutes from './routes/setup.routes.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import enrollmentRoutes from './routes/enrollment.routes.js';

import Course from './models/Course.js';
import User from './models/User.js';
import Organization from './models/Organization.js';
import Enrollment from './models/Enrollment.js';
import StudyMaterial from './models/StudyMaterial.js';
import Quiz, { QuizAttempt } from './models/Quiz.js';

import { InitState } from './controllers/setup.controller.js';
import { migrateLegacyOrgRecords } from './utils/migrateLegacyOrg.js';
import { seedCourses } from './seeds/seedCourses.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables (supports running from repo root or /server directory)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const app = express();

// Default to port 5001 (macOS AirPlay Receiver occupies port 5000 by default)
const PORT = process.env.PORT || 5001;
const ALLOWED_ORIGINS = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const LOCAL_ORIGIN_REGEX = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// Core middleware
app.use(cors({
  origin: (origin, callback) => {
    const normalizedOrigin = typeof origin === 'string' ? origin.replace(/\/+$/, '') : '';
    if (!origin || ALLOWED_ORIGINS.includes(normalizedOrigin) || LOCAL_ORIGIN_REGEX.test(normalizedOrigin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy: Origin ${origin} is not allowed`));
  },
  credentials: true,
}));

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  const dbState = mongoose.connection.readyState;

  const dbStatusMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  res.status(200).json({
    success: true,
    message: dbState === 1
      ? 'Capacity Connect API is running and database is connected'
      : 'Capacity Connect API is running (database disconnected)',
    data: {
      environment: process.env.NODE_ENV || 'development',
      port: PORT,
      timestamp: new Date().toISOString(),
      database: dbStatusMap[dbState] || 'unknown',
    },
  });
});

// Primary API Routes
app.use('/api/setup', setupRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/analytics', analyticsRoutes);

// Catch-all for unmatched routes
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Connect to MongoDB, ensure indexes, migrate legacy records, and start Express
export const startServer = async () => {
  const isConnected = await connectDB();

  if (!isConnected) {
    console.error('[Server] Critical: Database connection failed. Server will not start accepting database requests.');

    if (process.env.NODE_ENV !== 'test') {
      process.exit(1);
    }

    return null;
  }

  // Ensure critical indexes exist before accepting requests
  try {
    await Promise.all([
      InitState.createIndexes(),
      User.createIndexes(),
      Organization.createIndexes(),
      Course.createIndexes(),
      Enrollment.createIndexes(),
      StudyMaterial.createIndexes(),
      Quiz.createIndexes(),
      QuizAttempt.createIndexes(),
    ]);
  } catch (indexErr) {
    console.error(`[Server] Critical: Failed to ensure database indexes: ${indexErr.message}`);

    if (process.env.NODE_ENV !== 'test') {
      process.exit(1);
    }

    return null;
  }

// Non-destructively resolve legacy 'org-demo-default' string records to primary org ObjectId
await migrateLegacyOrgRecords();

// Seed demonstration courses only when the collection is completely empty
try {
  const courseCount = await Course.countDocuments();
  if (courseCount === 0) {
    console.log('[Server] No courses detected. Populating initial demonstration courses...');
    await seedCourses();
  }
} catch (seedErr) {
  console.warn(`[Server] Non-fatal seed check error: ${seedErr.message}`);
}

const server = app.listen(PORT, () => {
  console.log(`[Server] Capacity Connect API is listening on port ${PORT}`);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[Server] Health check URL: http://localhost:${PORT}/api/health`);
  }
});

return server;
};

// Automatically start server in normal execution, avoid auto-listening in tests
if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export default app;
