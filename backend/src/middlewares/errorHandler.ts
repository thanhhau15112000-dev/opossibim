import type { ErrorRequestHandler, RequestHandler } from 'express';

export const notFound: RequestHandler = (_req, res) => {
  res.sendStatus(404);
};

// Client errors keep their status (HttpError, malformed or oversized JSON). Anything else is a 500.
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = typeof error?.status === 'number' && error.status >= 400 && error.status < 500
    ? error.status : 500;
  res.sendStatus(status);
};
