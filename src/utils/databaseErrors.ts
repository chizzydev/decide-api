const DATABASE_TIMEOUT_MESSAGES = new Set([
  'timeout exceeded when trying to connect',
  'Connection terminated due to connection timeout',
  'Query read timeout',
])

export const isDatabaseTimeout = (error: Error): boolean =>
  DATABASE_TIMEOUT_MESSAGES.has(error.message)
