import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class BadRequestError extends AppError {
  constructor(message = "Solicitud inválida", code = "bad_request") {
    super(400, code, message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "No autenticado", code = "unauthorized") {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "No autorizado", code = "forbidden") {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = "Recurso", code = "not_found") {
    super(404, code, `${resource} no encontrado`);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflicto", code = "conflict") {
    super(409, code, message);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Datos inválidos", details?: unknown) {
    super(422, "validation_failed", message, details);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = "Demasiados intentos. Espera un momento.") {
    super(429, "rate_limited", message);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "Servicio no disponible", code = "service_unavailable") {
    super(503, code, message);
  }
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new NotFoundError(`Ruta ${req.method} ${req.path}`));
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  const requestId = req.id;
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join("."),
      code: issue.code,
      message: issue.message,
    }));
    return res.status(422).type("application/problem+json").json({
      type: "https://api.levertools.com/problems/validation",
      title: "Request validation failed",
      status: 422,
      detail: "Uno o más campos no son válidos.",
      code: "validation_failed",
      message: "Uno o más campos no son válidos.",
      requestId,
      errors: details,
    });
  }

  if (error instanceof AppError) {
    return res.status(error.status).type("application/problem+json").json({
      type: `https://api.levertools.com/problems/${error.code}`,
      title: error.message,
      status: error.status,
      detail: error.message,
      code: error.code,
      message: error.message,
      requestId,
      ...(error.details ? { errors: error.details } : {}),
    });
  }

  const maybeStatus = (error as { status?: number; statusCode?: number }).status ??
    (error as { statusCode?: number }).statusCode;
  if (maybeStatus === 400) {
    return res.status(400).type("application/problem+json").json({
      type: "https://api.levertools.com/problems/bad_request",
      title: "Solicitud inválida",
      status: 400,
      detail: "El cuerpo de la solicitud no es válido.",
      code: "bad_request",
      message: "El cuerpo de la solicitud no es válido.",
      requestId,
    });
  }

  if (maybeStatus === 403) {
    return res.status(403).type("application/problem+json").json({
      type: "https://api.levertools.com/problems/csrf_failed",
      title: "CSRF inválido",
      status: 403,
      detail: "No pudimos verificar la solicitud.",
      code: "csrf_failed",
      message: "No pudimos verificar la solicitud.",
      requestId,
    });
  }

  req.log.error({ err: error }, "unhandled error");
  return res.status(500).type("application/problem+json").json({
    type: "https://api.levertools.com/problems/internal_error",
    title: "Error interno",
    status: 500,
    detail: "Ocurrió un error inesperado.",
    code: "internal_error",
    message: "Ocurrió un error inesperado.",
    requestId,
  });
}
