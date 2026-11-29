'use strict';

const fs = require('fs');
const path = require('path');
require('dotenv').config();

const REQUIRED_ENV = ['DATABASE_URL', 'FIRESTORE_PROJECT_ID'];
for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const cors      = require('cors');
const express   = require('express');
const helmet    = require('helmet');
const rateLimit = require('express-rate-limit');

const healthRouter            = require('./src/routes/health');
const orgAuthMiddleware       = require('./src/middleware/orgAuthMiddleware');
const rlsContextMiddleware    = require('./src/middleware/rlsContextMiddleware');
const correlationIdMiddleware = require('./src/middleware/correlationIdMiddleware');
const resolveRouter        = require('./src/routes/resolve');
const nfcRouter            = require('./src/routes/nfc');
const sessionRouter        = require('./src/routes/session');
const profileRouter        = require('./src/routes/profile');
const conflictsRouter      = require('./src/routes/conflicts');
const householdRouter          = require('./src/routes/household');
const { householdClaimRouter } = householdRouter;
const adminHouseholdRouter     = require('./src/routes/admin/household');
const exportRouter             = require('./src/routes/export');
const dashboardSessionRouter   = require('./src/routes/dashboardSession');
const dashboardRouter          = require('./src/routes/dashboard');
const dashboardSessionMiddleware = require('./src/middleware/dashboardSessionMiddleware');
const jwtMiddleware        = require('./src/middleware/jwtMiddleware');
const pool                 = require('./src/db/pool');
const logger               = require('./src/lib/logger');

// A missing Firestore credential rejects a promise the caller cannot catch.
// That rejection was restarting the process during import. Log it and stay up.
// Every other unhandled rejection still exits.
process.on('unhandledRejection', (reason) => {
  const message = reason && reason.message ? reason.message : String(reason);
  logger.error('unhandled rejection', { error: message });
  if (message.includes('Could not load the default credentials')) return;
  process.exit(1);
});

const app  = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// CORS — first middleware: fail secure when CORS_ORIGIN is not set.
// Function-based origin so unlisted origins are blocked at the server level,
// not just at the browser level (static-string config always sends the header).
// X-Correlation-Id removed 2026-08-02 — correlationIdMiddleware only ever
// SETS this header on the response, never reads an inbound value, so
// allowing it through preflight was permitted-but-unread (same shape as the
// X-Api-Key removal above). Accepting an inbound value for cross-system
// tracing is a real feature but a behavior change to this middleware —
// deferred to its own prompt if it ever ships.
const ALLOWED_HEADERS = ['Content-Type', 'Authorization', 'X-Fan-Token'];
const corsOptions = {
  origin: (requestOrigin, callback) => {
    const allowed = process.env.CORS_ORIGIN;
    if (!requestOrigin) return callback(null, true);   // server-to-server: no Origin header
    if (!allowed)       return callback(null, false);  // no config → block all browser origins
    callback(null, requestOrigin === allowed);          // exact-match only
  },
  methods:        ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ALLOWED_HEADERS,
  credentials:    true,
};
app.use(cors(corsOptions));
app.ALLOWED_HEADERS = ALLOWED_HEADERS;

app.use(helmet());
app.use(express.json());

// Health endpoint — stricter rate limit, no auth required
// Legitimate callers hit this once every 30 seconds at most
const healthRateLimiter = rateLimit({
  windowMs:        60000,
  max:             10,
  standardHeaders: true,
  legacyHeaders:   false,
});
const healthLimitedRouter = express.Router();
healthLimitedRouter.use('/health', healthRateLimiter);
healthLimitedRouter.use(healthRouter);
app.use(healthLimitedRouter);

// Protected routes — rate limiter → orgAuth → correlationId → handler
// jwtMiddleware is added per-route for fan-authenticated endpoints (session, profile)
const rateLimiter = rateLimit({
  windowMs:    parseInt(process.env.RATE_LIMIT_WINDOW_MS)    || 60000,
  max:         parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  standardHeaders: true,
  legacyHeaders:   false,
});

// Dashboard sign-in is outside the API-key stack. Middleware is path-scoped
// so a request to /v1/resolve never enters it. Mounted before the API-key
// router because that router's auth middleware answers every request it sees.
const dashboardOpen = express.Router();
dashboardOpen.use('/v1/dashboard', rateLimiter);
dashboardOpen.use(dashboardSessionRouter);

const dashboardClosed = express.Router();
dashboardClosed.use('/v1/dashboard', rateLimiter);
dashboardClosed.use('/v1/dashboard', dashboardSessionMiddleware);
dashboardClosed.use('/v1/dashboard', rlsContextMiddleware);
dashboardClosed.use('/v1/dashboard', correlationIdMiddleware);
dashboardClosed.use(dashboardRouter);

app.use(dashboardOpen);
app.use(dashboardClosed);

// The built dashboard is served here, before the API-key routers. Those routers
// have no path prefix, and orgAuth rejects every request that reaches them
// without a Bearer key. A page refresh must receive index.html instead.
const dashboardDist = path.join(__dirname, 'web', 'dist');
const dashboardIndex = path.join(dashboardDist, 'index.html');
if (fs.existsSync(dashboardIndex)) {
  app.use(express.static(dashboardDist));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path === '/health' || req.path.startsWith('/health/') || req.path === '/v1' || req.path.startsWith('/v1/')) {
      return next();
    }
    res.sendFile(dashboardIndex);
  });
}

const protectedRouter = express.Router();
protectedRouter.use(rateLimiter);
protectedRouter.use(orgAuthMiddleware);
protectedRouter.use(rlsContextMiddleware);
protectedRouter.use(correlationIdMiddleware);
protectedRouter.use(resolveRouter);
protectedRouter.use(nfcRouter);
protectedRouter.use(sessionRouter);
protectedRouter.use(profileRouter);
protectedRouter.use(conflictsRouter);
protectedRouter.use(adminHouseholdRouter);
protectedRouter.use(exportRouter);

const householdProtectedRouter = express.Router();
householdProtectedRouter.use(rateLimiter);
householdProtectedRouter.use(orgAuthMiddleware);
householdProtectedRouter.use(rlsContextMiddleware);
householdProtectedRouter.use(correlationIdMiddleware);
householdProtectedRouter.use(jwtMiddleware);
householdProtectedRouter.use(householdRouter);

// householdPublicRouter — claim endpoint only, no jwtMiddleware
// Must be mounted BEFORE householdProtectedRouter so Express matches
// /v1/household/claim/:token here before matching :adult_fan_id below.
const householdPublicRouter = express.Router();
householdPublicRouter.use(rateLimiter);
householdPublicRouter.use(orgAuthMiddleware);
householdPublicRouter.use(rlsContextMiddleware);
householdPublicRouter.use(correlationIdMiddleware);
householdPublicRouter.use(householdClaimRouter);

app.use(protectedRouter);
app.use(householdPublicRouter);
app.use(householdProtectedRouter);

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }
  const rawStatus = err && (err.status || err.statusCode);
  const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus < 500
    ? rawStatus
    : 500;
  logger.error('unhandled request error', {
    method: req.method,
    path:   req.path,
    status,
    error:  err && err.message ? err.message : String(err),
  });
  return res.status(status).json({ error: 'internal_error' });
}

app.use(errorHandler);
app.errorHandler = errorHandler;

const server = app.listen(PORT, () => {
  console.log(`golden-record listening on port ${PORT}`);
});

process.on('SIGTERM', () => {
  server.close(() => {
    pool.end();
    process.exit(0);
  });
});

module.exports = app;
