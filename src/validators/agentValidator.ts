// decide-api/src/validators/agentValidator.ts

import { z } from 'zod'

export const agentSchema = z.object({
  message: z
    .string({
      required_error: 'message is required',
      invalid_type_error: 'message must be a string',
    })
    .min(3, 'message must be at least 3 characters long')
    .max(500, 'message must not exceed 500 characters')
    .trim()
    .refine((val) => val.replace(/\s+/g, '').length > 0, {
      message: 'message cannot be empty',
    }),
})

export type AgentInput = z.infer<typeof agentSchema>