import Organization from '../models/Organization.js';
import User from '../models/User.js';
import { generateToken } from '../utils/jwt.js';

function formatUserPayload(user, organization) {
  return {
    id: (user._id || user.userId).toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    organizationId: user.organizationId.toString(),
    organizationName: organization?.name || 'Organization',
    organizationType: organization?.type || 'institution',
  };
}

/**
 * POST /api/auth/login
 * Authenticates a user with email + password and returns a signed JWT and safe profile.
 */
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+passwordHash');

    // Use the same response for an unknown email and a wrong password.
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'This account has been deactivated. Please contact your organization administrator.',
      });
    }

    const organization = await Organization.findById(user.organizationId).select('name type');
    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: formatUserPayload(user, organization),
      },
    });
  } catch (error) {
    console.error('[login] Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'An unexpected error occurred during login',
    });
  }
};

/**
 * GET /api/auth/me
 * Protected endpoint returning the authoritative DB-backed user & organization.
 */
export const getMe = async (req, res) => {
  try {
    const organization = await Organization.findById(req.user.organizationId).select('name type');

    return res.status(200).json({
      success: true,
      data: {
        user: formatUserPayload(req.user, organization),
      },
    });
  } catch (error) {
    console.error('[getMe] Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve current user profile',
    });
  }
};

/**
 * POST / PUT /api/auth/change-password
 * Protected endpoint that verifies the current password before hashing and saving the new password.
 */
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long',
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different from your current password',
      });
    }

    const user = await User.findById(req.user.userId).select('+passwordHash');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Account no longer exists',
      });
    }

    const isCurrentValid = await user.comparePassword(currentPassword);
    if (!isCurrentValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    user.passwordHash = await User.hashPassword(newPassword);
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (error) {
    console.error('[changePassword] Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'An unexpected error occurred while updating password',
    });
  }
};
