import mongoose from 'mongoose';

/**
 * Connect to MongoDB Atlas database
 * Asynchronously connects to MongoDB using Mongoose and handles errors cleanly
 * without exposing sensitive credentials or connection strings in logs.
 */
let connectPromise = null;

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (connectPromise) {
    return connectPromise;
  }

  const mongoURI = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!mongoURI) {
    console.warn(
      '[Database] WARNING: MONGODB_URI (or MONGO_URI) is not defined in environment variables.\n' +
      '[Database] Please ensure MONGODB_URI is configured in server/.env or Vercel environment settings.'
    );
    return false;
  }

  connectPromise = mongoose
    .connect(mongoURI)
    .then(() => {
      console.log('[Database] MongoDB Atlas connected successfully');
      return true;
    })
    .catch((error) => {
      console.error(`[Database] Connection failed: ${error.message}`);
      return false;
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
};

// Listeners for runtime connection state changes
mongoose.connection.on('disconnected', () => {
  console.warn('[Database] MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error(`[Database] MongoDB runtime error: ${err.message}`);
});
