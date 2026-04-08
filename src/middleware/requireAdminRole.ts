import { NextFunction, Request, Response } from 'express'

import { AppError } from '../utils/AppError'

export const requireAdminRole = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  if (!req.authUser) {
    next(new AppError('Authentication required.', 401))
    return
  }

  if (req.authUser.role !== 'admin') {
    next(new AppError('Admin access required.', 403))
    return
  }

  next()
}
