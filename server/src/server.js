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
import Course from './models/Course.js';
import { seedCourses } from './seeds/seedCourses.js';
import { ensureMaterialsSeeded } from './controllers/material.controller.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables (supports running from repo root or /server directory)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const app = express();
// Default to port 5001 (macOS AirPlay Receiver occupies port 5000 by default)
const PORT = process.env.PORT || 5001;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const LOCAL_ORIGIN_REGEX = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// Core middleware
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || origin === CLIENT_URL || LOCAL_ORIGIN_REGEX.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy: Origin ${origin} is not allowed`));
  },
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  // Check Mongoose connection state: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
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
app.use('/api/courses', courseRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/analytics', analyticsRoutes);

// Catch-all for unmatched routes
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Connect to MongoDB, seed sample data if empty, and start Express server
const startServer = async () => {
  const isConnected = await connectDB();

  if (isConnected) {
    try {
      const courseCount = await Course.countDocuments();
      if (courseCount === 0) {
        console.log('[Server] No courses detected. Populating initial demonstration courses...');
        await seedCourses();
      }
      await ensureMaterialsSeeded();
    } catch (seedErr) {
      console.warn(`[Server] Non-fatal seed check error: ${seedErr.message}`);
    }
  }

  app.listen(PORT, () => {
    console.log(`[Server] Capacity Connect API is listening on port ${PORT}`);
    console.log(`[Server] Health check URL: http://localhost:${PORT}/api/health`);
    console.log(`[Server] Courses API: http://localhost:${PORT}/api/courses`);
  });
};

startServer();

export default app;
