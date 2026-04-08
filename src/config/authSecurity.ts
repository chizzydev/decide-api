export const authSecurityPolicy = {
  login: {
    windowMinutes: 15,
    maxFailuresPerEmail: 5,
    maxFailuresPerIp: 12,
    blockMinutes: 15,
  },
  passwordResetRequest: {
    windowMinutes: 60,
    maxRequestsPerEmail: 3,
    maxRequestsPerIp: 8,
    blockMinutes: 60,
  },
  passwordResetConfirm: {
    windowMinutes: 30,
    maxFailuresPerIp: 8,
    blockMinutes: 30,
  },
  refresh: {
    windowMinutes: 15,
    maxFailuresPerIp: 10,
    blockMinutes: 15,
  },
  google: {
    windowMinutes: 30,
    maxFailuresPerIp: 6,
    blockMinutes: 30,
  },
} as const
