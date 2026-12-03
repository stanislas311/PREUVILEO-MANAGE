import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ApiError) {
    response.status(error.status).json({
      error: { code: error.code, message: error.message, ...(error.details && { details: error.details }) },
    });
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'La requête ne respecte pas le schéma attendu.',
        details: { issues: error.issues.map(({ path, message }) => ({ path, message })) },
      },
    });
    return;
  }

  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = error.code;
    if (code === '23505') {
      response.status(409).json({
        error: { code: 'CONFLICT', message: 'Une ressource avec ces données existe déjà.' },
      });
      return;
    }
    if (code === '23503') {
      response.status(409).json({
        error: { code: 'RELATED_RESOURCE_NOT_FOUND', message: 'Une ressource liée est introuvable ou encore utilisée.' },
      });
      return;
    }
    if (code === '23514' || code === '22P02') {
      response.status(400).json({
        error: { code: 'INVALID_VALUE', message: 'Une valeur ne respecte pas les contraintes métier.' },
      });
      return;
    }
  }

  console.error('Erreur API non traitée:', error);
  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Une erreur interne est survenue.' },
  });
};
