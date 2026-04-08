// decide-api/src/controllers/analyzeController.ts
// Handles the POST /api/v1/analyze request.
// Request body is already validated by validateBody(analyzeSchema).

import { Request, Response, NextFunction } from 'express'
import { analyzePhone } from '../services/analyzeService'
import { sendSuccess } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import { AnalyzeInput } from '../validators/analyzeValidator'

// POST /api/v1/analyze
export const analyze = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const input = req.body as AnalyzeInput
    const result = await analyzePhone(input)
    sendSuccess(res, result)
  }
)