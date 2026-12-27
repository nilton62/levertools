import type { NextFunction, Request, Response } from "express";
import { ForbiddenError, UnauthorizedError } from "../errors.js";

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) return next(new UnauthorizedError());
  next();
}

export function requireRole(...roles: Array<"owner" | "admin" | "member">) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(new UnauthorizedError());
    if (!roles.includes(req.auth.role)) {
      return next(new ForbiddenError("No tienes permisos para esta acción"));
    }
    next();
  };
}

export function requireWritableWorkspace(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) return next(new UnauthorizedError());
  if (req.auth.role === "member") {
    return next(new ForbiddenError("Solo owner o admin pueden realizar esta acción"));
  }
  next();
}
