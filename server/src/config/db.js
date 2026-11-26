import mongoose from 'mongoose';

/**
 * Connect to MongoDB Atlas database
 * Asynchronously connects to MongoDB using Mongoose and handles errors cleanly
 * without exposing sensitive credentials or connection strings in logs.
 */
export const connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI;

  if (!mongoURI) {
    console.warn(
      '[Database] WARNING: MONGODB_URI is not defined in environment variables.\n' +
      '[Database] Please ensure MONGODB_URI is configured in server/.env.'
    );
    return false;
  }

  try {
    await mongoose.connect(mongoURI);
    console.log('[Database] MongoDB Atlas connected successfully');
    return true;
  } catch (error) {
    console.error(`[Database] Connection failed: ${error.message}`);
    return false;
  }
};

// Listeners for runtime connection state changes
mongoose.connection.on('disconnected', () => {
  console.warn('[Database] MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error(`[Database] MongoDB runtime error: ${err.message}`);
});
