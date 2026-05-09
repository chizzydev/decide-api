import { Router } from 'express'
import { handleSupportInboxWebhook } from '../controllers/supportInboxController'

export const supportInboxRoutes = Router()

supportInboxRoutes.post('/resend', handleSupportInboxWebhook)
