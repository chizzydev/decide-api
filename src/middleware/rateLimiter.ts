// decide-api/src/middleware/rateLimiter.ts
// Rate limiting middleware using express-rate-limit.
// Applied per route — not globally — so limits are tuned
// to what each endpoint actually needs.

import rateLimit, { ipKeyGenerator } from 'express-rate-limit'

// Standard rate limit for general API routes.
// 100 requests per 15 minutes per IP is generous for normal use
// but stops basic scraping and abuse.
export const defaultLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please try again in a few minutes.',
    data: null,
  },
})

// Stricter limit for the recommendation endpoint.
// A genuine user runs the assistant flow once or twice per session.
// 20 requests per 15 minutes is more than enough for real use
// while preventing automated abuse of the scoring engine.
export const recommendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many recommendation requests. Please wait a few minutes.',
    data: null,
  },
})

// Limit for the compare endpoint.
// Slightly more generous than recommend since users may compare
// multiple pairs of phones in one session.
export const compareLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many compare requests. Please wait a few minutes.',
    data: null,
  },
})

// Strictest limit for the alert creation endpoint.
// Prevents email flooding — both our Resend quota and user inboxes.
// 10 alerts per hour per IP is reasonable for genuine use.
export const alertLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many alert requests. Please try again in an hour.',
    data: null,
  },
})

export const forgotPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password reset requests. Please try again later.',
    data: null,
  },
})

export const resetPasswordLimiter = rateLimit({
  windowMs: 30 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password reset attempts. Please try again later.',
    data: null,
  },
})

export const accountAlertWriteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  // Prefer the authenticated user id, but fall back to the library's
  // IPv6-safe IP helper so unauthenticated requests cannot dodge limits.
  keyGenerator: (req) =>
    req.authUser?.id ??
    (req.ip ? ipKeyGenerator(req.ip) : 'anonymous-alert-writer'),
  message: {
    success: false,
    message: 'Too many alert changes. Please slow down and try again later.',
    data: null,
  },
})
