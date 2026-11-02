import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';
import { notFoundHandler, errorHandler } from './middleware/error.middleware.js';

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

// Core middleware
app.use(cors({
  origin: CLIENT_URL,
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

// Catch-all for unmatched routes
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Connect to MongoDB and start Express server
const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`[Server] Capacity Connect API is listening on port ${PORT}`);
    console.log(`[Server] Health check URL: http://localhost:${PORT}/api/health`);
  });
};

startServer();

export default app;
