// decide-api/src/utils/logger.ts
// Lightweight logger that wraps console with log levels and timestamps.
// Every log line includes the time and level so Railway logs are scannable.
// Replace with Winston if you need log rotation or external log shipping later.

type LogLevel = 'info' | 'warn' | 'error' | 'debug'

const timestamp = (): string => new Date().toISOString()

const log = (level: LogLevel, message: string, ...args: unknown[]): void => {
  const prefix = `[${timestamp()}] [${level.toUpperCase()}]`

  if (level === 'error') {
    console.error(prefix, message, ...args)
  } else if (level === 'warn') {
    console.warn(prefix, message, ...args)
  } else if (level === 'debug') {
    // Only log debug messages in development
    if (process.env.NODE_ENV === 'development') {
      console.log(prefix, message, ...args)
    }
  } else {
    console.log(prefix, message, ...args)
  }
}

export const logger = {
  info:  (message: string, ...args: unknown[]): void => log('info',  message, ...args),
  warn:  (message: string, ...args: unknown[]): void => log('warn',  message, ...args),
  error: (message: string, ...args: unknown[]): void => log('error', message, ...args),
  debug: (message: string, ...args: unknown[]): void => log('debug', message, ...args),
}