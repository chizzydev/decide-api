// decide-api/src/utils/AppError.ts
// Structured error class for throwing HTTP errors from services.
// Caught by errorHandler middleware which reads statusCode and message.

export class AppError extends Error {
  public readonly statusCode: number

  constructor(message: string, statusCode: number = 400) {
    super(message)
    this.statusCode = statusCode
    this.name = 'AppError'
    Object.setPrototypeOf(this, AppError.prototype)
  }
}