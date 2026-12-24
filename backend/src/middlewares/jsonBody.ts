import express, { type RequestHandler } from 'express';

const onlyJson: RequestHandler = (req, res, next) => {
  if (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site') return res.sendStatus(403);
  next();
};

/** Every state-changing route takes a small JSON body from the app itself. */
export const jsonBody: RequestHandler[] = [onlyJson, express.json({ limit: '16kb' })];
