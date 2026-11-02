import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'User name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      lowercase: true,
      trim: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/,
        'Please provide a valid email address',
      ],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false, // Prevents password hash from being returned in queries by default
    },
    role: {
      type: String,
      enum: {
        values: ['admin', 'instructor', 'learner'],
        message: 'Role must be either "admin", "instructor", or "learner"',
      },
      default: 'learner',
      required: [true, 'User role is required'],
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization reference is required'],
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound Unique Index: Enforces unique email per organization
userSchema.index({ organizationId: 1, email: 1 }, { unique: true });

/**
 * Static method to securely hash a plaintext password with bcryptjs
 * Uses 10 salt rounds (standard secure work factor)
 */
userSchema.statics.hashPassword = async function (plainTextPassword) {
  if (!plainTextPassword || plainTextPassword.length < 6) {
    throw new Error('Password must be at least 6 characters long');
  }
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainTextPassword, salt);
};

/**
 * Instance method to compare a candidate password against the stored password hash
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash) {
    throw new Error('Password hash not selected in query. Use .select("+passwordHash")');
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);
export default User;

