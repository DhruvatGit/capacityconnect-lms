import mongoose from 'mongoose';
import User from '../models/User.js';
import Enrollment from '../models/Enrollment.js';
import Course from '../models/Course.js';
import { QuizAttempt } from '../models/Quiz.js';
import TopicProgress from '../models/TopicProgress.js';

const EMAIL_RE = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;
const VALID_ROLES = ['admin', 'instructor', 'learner'];

function serializeUser(user) {
  return {
    id: user._id.toString(),
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive !== false,
    organizationId: user.organizationId.toString(),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * GET /api/users
 * Admin-only: Lists users belonging strictly to the admin's organization.
 * Supports optional ?role=instructor|learner|admin filter.
 */
export const listUsers = async (req, res, next) => {
  try {
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const filter = { organizationId: orgId };

    if (req.query.role && VALID_ROLES.includes(req.query.role)) {
      filter.role = req.query.role;
    }

    const users = await User.find(filter)
      .select('_id name email role isActive organizationId createdAt updatedAt')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: users.length,
      data: users.map(serializeUser),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/users
 * Admin-only: Creates an admin, instructor, or learner inside the admin's organization.
 */
export const createUser = async (req, res, next) => {
  try {
    const { name, email, password, role = 'learner' } = req.body;

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: 'User name is required' });
    }
    if (name.trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Name cannot exceed 100 characters' });
    }
    if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'A valid email address is required' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long',
      });
    }
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be "admin", "instructor", or "learner"',
      });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const cleanEmail = email.trim().toLowerCase();

    const existing = await User.findOne({ organizationId: orgId, email: cleanEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email already exists in your organization',
      });
    }

    const passwordHash = await User.hashPassword(password);

    const created = await User.create({
      name: name.trim(),
      email: cleanEmail,
      passwordHash,
      role,
      isActive: true,
      organizationId: orgId,
    });

    return res.status(201).json({
      success: true,
      message: `${role.charAt(0).toUpperCase() + role.slice(1)} account created successfully`,
      data: serializeUser(created),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email already exists in your organization',
      });
    }
    next(error);
  }
};

/**
 * PUT /api/users/:id
 * Admin-only: Edits name, role, or active status of a user within the admin's organization.
 */
export const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const targetUser = await User.findOne({ _id: id, organizationId: orgId });

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found in your organization' });
    }

    const { name, role, isActive } = req.body;
    const isSelf = String(targetUser._id) === String(req.user.userId);

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ success: false, message: 'User name cannot be empty' });
      }
      targetUser.name = name.trim();
    }

    if (role !== undefined) {
      if (!VALID_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Role must be "admin", "instructor", or "learner"',
        });
      }
      if (isSelf && role !== 'admin') {
        return res.status(400).json({
          success: false,
          message: 'You cannot remove your own admin role',
        });
      }
      targetUser.role = role;
    }

    if (isActive !== undefined) {
      if (isSelf && isActive === false) {
        return res.status(400).json({
          success: false,
          message: 'You cannot deactivate your own active admin session',
        });
      }
      targetUser.isActive = Boolean(isActive);
    }

    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: serializeUser(targetUser),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/users/:id/deactivate
 * Admin-only: Soft-deactivates a user inside the admin's organization.
 */
export const deactivateUser = async (req, res, next) => {
  req.body = { isActive: false };
  return updateUser(req, res, next);
};

/**
 * PATCH /api/users/:id/activate
 * Admin-only: Reactivates a user inside the admin's organization.
 */
export const activateUser = async (req, res, next) => {
  req.body = { isActive: true };
  return updateUser(req, res, next);
};

/**
 * DELETE /api/users/:id
 * Admin-only: Permanently deletes a user within the admin's organization
 * and cleans up related enrollments, course assignments, and learner attempts.
 */
export const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const targetUser = await User.findOne({ _id: id, organizationId: orgId });

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found in your organization' });
    }

    if (String(targetUser._id) === String(req.user.userId)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own active admin account',
      });
    }

    const targetIdStr = String(targetUser._id);

    await Promise.all([
      Enrollment.deleteMany({ organizationId: orgId, learnerId: targetUser._id }),
      Enrollment.updateMany(
        { organizationId: orgId, enrolledBy: targetUser._id },
        { $unset: { enrolledBy: '' } }
      ),
      Course.updateMany(
        { organizationId: orgId, instructorId: targetUser._id },
        { $set: { instructorId: null, instructorEmail: '', instructor: 'Unassigned' } }
      ),
      Course.updateMany(
        { organizationId: orgId, assignedInstructors: targetUser._id },
        { $pull: { assignedInstructors: targetUser._id } }
      ),
      QuizAttempt.deleteMany({ organizationId: orgId, learnerId: targetIdStr }),
      TopicProgress.deleteMany({ organizationId: orgId, userId: targetIdStr }),
    ]);

    await User.deleteOne({ _id: targetUser._id, organizationId: orgId });

    return res.status(200).json({
      success: true,
      message: `User "${targetUser.name}" deleted permanently`,
      data: { id: targetIdStr },
    });
  } catch (error) {
    next(error);
  }
};
