// decide-api/src/routes/agent.ts

import { Router } from 'express'
import { decideAgent } from '../controllers/agentController'
import { validateBody } from '../middleware/validateRequest'
import { asyncHandler } from '../utils/asyncHandler'
import { agentSchema } from '../validators/agentValidator'

const router = Router()

router.post('/decide', validateBody(agentSchema), asyncHandler(decideAgent))

export default router