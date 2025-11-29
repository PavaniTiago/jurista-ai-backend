import { Context } from 'hono';
import { AppError } from '../types';

export async function errorHandler(err: Error, c: Context) {
  if (err instanceof AppError) {
    return c.json(
      {
        error: err.message,
        statusCode: err.statusCode,
      },
      err.statusCode as any
    );
  }

  return c.json(
    {
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'development' ? err.message : undefined,
    },
    500
  );
}

export function notFoundHandler(c: Context) {
  return c.json(
    {
      error: 'Not found',
      path: c.req.path,
    },
    404
  );
}
