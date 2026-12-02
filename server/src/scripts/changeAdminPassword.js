/**
 * Secure Interactive Password Replacement Script
 *
 * Usage:
 *   npm run change-password
 *
 * Features:
 *   - Prompts interactively via TTY with masked password input (no character echo).
 *   - Never accepts passwords via command-line flags or environment variables.
 *   - Never prints passwords, hashes, or environment secrets to terminal output.
 */
import readline from 'node:readline';
import { Writable } from 'node:stream';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

function promptText(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function promptHidden(question) {
  return new Promise((resolve) => {
    let muted = false;
    const mutableStdout = new Writable({
      write(chunk, encoding, callback) {
        if (!muted) {
          process.stdout.write(chunk, encoding);
        }
        callback();
      },
    });

    const rl = readline.createInterface({
      input: process.stdin,
      output: mutableStdout,
      terminal: true,
    });

    process.stdout.write(question);
    muted = true;

    rl.question('', (answer) => {
      muted = false;
      process.stdout.write('\n');
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  try {
    const connected = await connectDB();
    if (!connected) {
      console.error('Unable to connect to MongoDB. Check MONGODB_URI configuration.');
      process.exit(1);
    }

    const emailInput = await promptText('Account email: ');
    const email = emailInput.trim().toLowerCase();

    if (!email) {
      console.error('Email is required.');
      process.exit(1);
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      console.error('No user found with that email address.');
      process.exit(1);
    }

    const newPassword = await promptHidden('Enter new password (min 8 chars): ');
    if (!newPassword || newPassword.length < 8) {
      console.error('Password must be at least 8 characters long.');
      process.exit(1);
    }

    const confirmPassword = await promptHidden('Confirm new password: ');
    if (newPassword !== confirmPassword) {
      console.error('Passwords do not match. Aborting without changes.');
      process.exit(1);
    }

    user.passwordHash = await User.hashPassword(newPassword);
    await user.save();

    console.log(`Password updated successfully for ${user.email} (role: ${user.role}).`);
    process.exit(0);
  } catch (err) {
    console.error('Failed to update password:', err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

main();
