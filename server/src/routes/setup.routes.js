import { Router } from 'express';
import { initialSetup, setupStatus } from '../controllers/setup.controller.js';
import { setupRateLimiter } from '../middleware/setupRateLimiter.js';

const router = Router();

/**
 * GET /api/setup/status
 * Public status endpoint providing safe diagnostics on initialization state.
 * Never exposes IDs, credentials, or organization/admin details.
 */
router.get('/status', setupStatus);

/**
 * POST /api/setup
 *
 * One-time initialization endpoint for the first organization and admin account.
 * Protected by X-Setup-Secret header and IP-based rate limiting (5 attempts per 15 min).
 * Permanently locked after first successful initialization.
 */
router.post('/', setupRateLimiter, initialSetup);

export default router;
