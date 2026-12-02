import { createHash, timingSafeEqual } from 'node:crypto';
import mongoose from 'mongoose';
import Organization from '../models/Organization.js';
import User from '../models/User.js';

// ─────────────────────────────────────────────────────────────────────────────
// InitState — a write-ahead log & state machine document for initial setup.
//
// States:
//   (no document)  — setup has never been attempted
//   in_progress    — setup started; may have completed partially before a crash
//   completed      — setup finished successfully; endpoint is permanently locked
//
// Concurrency & crash recovery design:
//   1. The unique index on `key: 'init'` guarantees that across all concurrent
//      requests, exactly one request can create the sentinel document.
//   2. `organizationId` and `adminId` are pre-allocated client-side ObjectIds
//      stored inside the InitState document alongside the request parameters.
//   3. When creating the Organization, we explicitly assign `_id: stateDoc.organizationId`.
//      Because `_id` is MongoDB's primary key, concurrent attempts or retries
//      cannot create duplicate organizations under different IDs.
//   4. When creating the Admin User, we use `{ organizationId: org._id, email }`.
//      The compound unique index on `{ organizationId: 1, email: 1 }` prevents
//      any duplicate administrator account.
//   5. In an interrupted retry scenario, if an admin account already exists,
//      we verify the password using `comparePassword`. We NEVER silently
//      overwrite an existing administrator's password. If the password or details
//      differ, a 409 Conflict is returned.
//   6. Before returning success (HTTP 201), the database write is verified to
//      ensure `state === 'completed'`.
// ─────────────────────────────────────────────────────────────────────────────
const initStateSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
    default: 'init',
  },
  state: {
    type: String,
    enum: ['in_progress', 'completed'],
    required: true,
    default: 'in_progress',
  },
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  orgName: {
    type: String,
    required: true,
  },
  orgType: {
    type: String,
    required: true,
  },
  adminEmail: {
    type: String,
    required: true,
  },
  adminName: {
    type: String,
    required: true,
  },
  startedAt: {
    type: Date,
    default: Date.now,
  },
  completedAt: {
    type: Date,
  },
});

// Export model so server.js can await InitState.createIndexes() before listening
export const InitState =
  mongoose.models.InitState || mongoose.model('InitState', initStateSchema);

// ─────────────────────────────────────────────────────────────────────────────
// safeCompareSecrets — constant-time comparison via SHA-256 digests
// ─────────────────────────────────────────────────────────────────────────────
function safeCompareSecrets(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

// ─────────────────────────────────────────────────────────────────────────────
// Validation helpers
// ─────────────────────────────────────────────────────────────────────────────
const EMAIL_RE = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;

function validateSetupBody(body) {
  const { orgName, orgType, orgDescription, adminName, adminEmail, adminPassword } = body;
  const errors = [];

  // Strict type verification: reject non-string types
  if (typeof orgName !== 'string') {
    errors.push('orgName must be a string');
  } else if (!orgName.trim()) {
    errors.push('orgName is required');
  } else if (orgName.trim().length > 120) {
    errors.push('orgName cannot exceed 120 characters');
  }

  if (typeof orgType !== 'string') {
    errors.push('orgType must be a string');
  } else if (!['institution', 'company'].includes(orgType)) {
    errors.push('orgType must be either "institution" or "company"');
  }

  if (orgDescription !== undefined && orgDescription !== null) {
    if (typeof orgDescription !== 'string') {
      errors.push('orgDescription must be a string');
    } else if (orgDescription.length > 500) {
      errors.push('orgDescription cannot exceed 500 characters');
    }
  }

  if (typeof adminName !== 'string') {
    errors.push('adminName must be a string');
  } else if (!adminName.trim()) {
    errors.push('adminName is required');
  } else if (adminName.trim().length > 100) {
    errors.push('adminName cannot exceed 100 characters');
  }

  if (typeof adminEmail !== 'string') {
    errors.push('adminEmail must be a string');
  } else if (!EMAIL_RE.test(adminEmail.trim())) {
    errors.push('adminEmail must be a valid email address');
  }

  // Password must not be trimmed (whitespace is significant)
  // Minimum of 8 characters, aligned with User model
  if (typeof adminPassword !== 'string') {
    errors.push('adminPassword must be a string');
  } else if (!adminPassword) {
    errors.push('adminPassword is required');
  } else if (adminPassword.length < 8) {
    errors.push('adminPassword must be at least 8 characters');
  }

  return errors;
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/setup — initialSetup
// ─────────────────────────────────────────────────────────────────────────────
export const initialSetup = async (req, res) => {
  // ── 0. Fail-closed: SETUP_SECRET must be configured in environment ─────────
  const serverSecret = process.env.SETUP_SECRET;
  if (!serverSecret) {
    console.error('[setup] SETUP_SECRET is not configured — refusing setup request');
    return res.status(503).json({
      success: false,
      message: 'Setup endpoint is not configured. Contact the system administrator.',
    });
  }

  // ── 1. Constant-time comparison of X-Setup-Secret header ───────────────────
  const suppliedSecret = req.headers['x-setup-secret'];
  if (!suppliedSecret || !safeCompareSecrets(suppliedSecret, serverSecret)) {
    console.warn('[setup] Rejected setup attempt — invalid or missing X-Setup-Secret header');
    return res.status(403).json({
      success: false,
      message: 'Forbidden: invalid or missing setup secret',
    });
  }

  // ── 2. Request body validation ─────────────────────────────────────────────
  const errors = validateSetupBody(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  // ── 3. Check database readiness ────────────────────────────────────────────
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database service is currently unavailable. Please ensure database connection is established.',
    });
  }

  const {
    orgName,
    orgType,
    orgDescription = '',
    adminName,
    adminEmail,
    adminPassword,
  } = req.body;

  const cleanOrgName = orgName.trim();
  const cleanAdminName = adminName.trim();
  const cleanAdminEmail = adminEmail.trim().toLowerCase();

  try {
    // ── 4. Query existing state ──────────────────────────────────────────────
    let stateDoc = await InitState.findOne({ key: 'init' });

    // ── 4a. If already completed, permanently reject further calls ───────────
    if (stateDoc && stateDoc.state === 'completed') {
      return res.status(409).json({
        success: false,
        message:
          'Capacity Connect has already been initialized. ' +
          'To re-initialize, perform a deliberate database reset.',
      });
    }

    // ── 4b. If no document, attempt atomic creation ──────────────────────────
    if (!stateDoc) {
      const plannedOrgId = new mongoose.Types.ObjectId();
      const plannedAdminId = new mongoose.Types.ObjectId();

      try {
        stateDoc = await InitState.create({
          key: 'init',
          state: 'in_progress',
          organizationId: plannedOrgId,
          adminId: plannedAdminId,
          orgName: cleanOrgName,
          orgType,
          adminEmail: cleanAdminEmail,
          adminName: cleanAdminName,
          startedAt: new Date(),
        });
      } catch (createErr) {
        if (createErr.code === 11000) {
          // Another concurrent request acquired the lock first
          stateDoc = await InitState.findOne({ key: 'init' });
          if (!stateDoc) {
            throw createErr;
          }
          if (stateDoc.state === 'completed') {
            return res.status(409).json({
              success: false,
              message:
                'Capacity Connect has already been initialized. ' +
                'To re-initialize, perform a deliberate database reset.',
            });
          }
        } else {
          throw createErr;
        }
      }
    }

    // ── 5. Concurrency & Conflict Validation ─────────────────────────────────
    // If state is in_progress, ensure the current request does not conflict with
    // the recorded parameters of the initial attempt.
    const conflicts = [];
    if (stateDoc.orgName && stateDoc.orgName !== cleanOrgName) {
      conflicts.push(`orgName "${cleanOrgName}" does not match recorded "${stateDoc.orgName}"`);
    }
    if (stateDoc.orgType && stateDoc.orgType !== orgType) {
      conflicts.push(`orgType "${orgType}" does not match recorded "${stateDoc.orgType}"`);
    }
    if (stateDoc.adminEmail && stateDoc.adminEmail !== cleanAdminEmail) {
      conflicts.push(`adminEmail "${cleanAdminEmail}" does not match recorded "${stateDoc.adminEmail}"`);
    }
    if (stateDoc.adminName && stateDoc.adminName !== cleanAdminName) {
      conflicts.push(`adminName "${cleanAdminName}" does not match recorded "${stateDoc.adminName}"`);
    }

    if (conflicts.length > 0) {
      return res.status(409).json({
        success: false,
        message:
          'Setup is already in progress with conflicting details: ' +
          conflicts.join(', ') +
          '. Supply original details to resume, or reset the database.',
      });
    }

    // ── 6. Step 1: Ensure Organization ───────────────────────────────────────
    // Check if the organization with stateDoc.organizationId already exists
    let org = await Organization.findById(stateDoc.organizationId);

    if (!org) {
      try {
        // Create organization with deterministic _id from stateDoc
        org = await Organization.create({
          _id: stateDoc.organizationId,
          name: cleanOrgName,
          type: orgType,
          description: typeof orgDescription === 'string' ? orgDescription.trim() : '',
        });
        console.log(`[setup] Organization created: "${org.name}" (${org._id})`);
      } catch (orgErr) {
        if (orgErr.code === 11000) {
          // In concurrent execution, another thread inserted it
          org = await Organization.findById(stateDoc.organizationId);
          if (!org) throw orgErr;
        } else {
          throw orgErr;
        }
      }
    } else {
      console.log(`[setup] Reusing existing organization: "${org.name}" (${org._id})`);
    }

    // ── 7. Step 2: Ensure Administrator User ─────────────────────────────────
    // Look up existing admin by stateDoc.adminId OR by { organizationId, email }
    let adminUser = null;
    if (stateDoc.adminId) {
      const q = User.findById(stateDoc.adminId);
      adminUser = await (typeof q?.select === 'function' ? q.select('+passwordHash') : q);
    }
    if (!adminUser) {
      const q = User.findOne({
        organizationId: org._id,
        email: cleanAdminEmail,
      });
      adminUser = await (typeof q?.select === 'function' ? q.select('+passwordHash') : q);
    }

    if (adminUser) {
      // User already exists from an interrupted previous attempt.
      // CRITICAL: Never silently overwrite an existing administrator's password.
      const isPasswordMatch = await adminUser.comparePassword(adminPassword);
      if (!isPasswordMatch) {
        return res.status(409).json({
          success: false,
          message:
            'An administrator account already exists for this organization with a different password. ' +
            'Existing passwords cannot be overwritten via setup.',
        });
      }
      console.log(`[setup] Reusing existing admin: "${adminUser.email}" (${adminUser._id})`);
    } else {
      const passwordHash = await User.hashPassword(adminPassword);
      const targetAdminId = stateDoc.adminId || new mongoose.Types.ObjectId();

      try {
        adminUser = await User.create({
          _id: targetAdminId,
          name: cleanAdminName,
          email: cleanAdminEmail,
          passwordHash,
          role: 'admin', // ALWAYS server-side 'admin'
          organizationId: org._id,
        });
        console.log(`[setup] Admin user created: "${adminUser.email}" (${adminUser._id})`);
      } catch (userErr) {
        if (userErr.code === 11000) {
          adminUser = await User.findOne({
            organizationId: org._id,
            email: cleanAdminEmail,
          }).select('+passwordHash');
          if (!adminUser) throw userErr;

          const isPasswordMatch = await adminUser.comparePassword(adminPassword);
          if (!isPasswordMatch) {
            return res.status(409).json({
              success: false,
              message:
                'An administrator account already exists for this organization with a different password.',
            });
          }
        } else {
          throw userErr;
        }
      }
    }

    // ── 8. Step 3: Transition InitState to completed ─────────────────────────
    const completedState = await InitState.findOneAndUpdate(
      { key: 'init', state: { $ne: 'completed' } },
      {
        $set: {
          state: 'completed',
          organizationId: org._id,
          adminId: adminUser._id,
          completedAt: new Date(),
        },
      },
      { new: true }
    );

    // Ensure database write result confirms completion before returning success
    const finalVerification = completedState || await InitState.findOne({ key: 'init' });
    if (!finalVerification || finalVerification.state !== 'completed') {
      throw new Error('Database write could not be confirmed as completed');
    }

    console.log(
      `[setup] Setup completed successfully. Org: "${org.name}", Admin: "${adminUser.email}"`
    );

    // ── 9. Return safe response (no passwords, hashes, or secrets) ───────────
    return res.status(201).json({
      success: true,
      message:
        'Capacity Connect initialized successfully. ' +
        'The setup endpoint is now permanently locked.',
      data: {
        organization: {
          _id: org._id,
          name: org.name,
          type: org.type,
          description: org.description,
          createdAt: org.createdAt,
        },
        admin: {
          _id: adminUser._id,
          name: adminUser.name,
          email: adminUser.email,
          role: adminUser.role,
          organizationId: adminUser.organizationId,
          createdAt: adminUser.createdAt,
        },
      },
    });
  } catch (err) {
    console.error('[setup] Error during initialization:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Initialization failed due to a server error. Check server logs.',
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/setup/status — setupStatus
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Safe diagnostics of setup state.
 * Never exposes credentials, IDs, organization names, or admin details.
 */
export const setupStatus = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Database service is currently unavailable.',
      });
    }

    const stateDoc = await InitState.findOne({ key: 'init' });

    if (!stateDoc) {
      return res.status(200).json({
        success: true,
        data: {
          initialized: false,
          state: 'not_started',
        },
      });
    }

    if (stateDoc.state === 'completed') {
      return res.status(200).json({
        success: true,
        data: {
          initialized: true,
          state: 'completed',
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        initialized: false,
        state: 'in_progress',
        recoverable: true,
      },
    });
  } catch (err) {
    console.error('[setup/status] Error retrieving setup status:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Could not retrieve setup status',
    });
  }
};
