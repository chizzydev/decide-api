// decide-api/src/utils/apiResponse.ts

import { Response } from 'express'

// Every endpoint returns this exact shape — success or failure.
// The frontend's lib/api.ts can handle all responses consistently
// without special-casing individual endpoints.
interface ApiResponse<T> {
  success: boolean
  message: string
  data: T | null
}

export const sendSuccess = <T>(
  res: Response,
  data: T,
  message: string = 'Success',
  statusCode: number = 200
): void => {
  const response: ApiResponse<T> = {
    success: true,
    message,
    data,
  }
  res.status(statusCode).json(response)
}

export const sendError = (
  res: Response,
  message: string,
  statusCode: number = 400
): void => {
  const response: ApiResponse<null> = {
    success: false,
    message,
    data: null,
  }
  res.status(statusCode).json(response)
}