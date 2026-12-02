// Assembles the Express app: body parsing, request logging, routes, error handling.

import express from 'express';
import { MatchStore } from '../game/store.js';
import { requestLogger } from '../logging/requestLog.js';
import { errorHandler } from './errorHandler.js';
import { matchRoutes } from './routes.js';

export function createApp(store = new MatchStore()) {
  const app = express();
  app.use(express.json());
  app.use(requestLogger);
  app.use('/api/matches', matchRoutes(store));
  app.use(errorHandler);
  return app;
}
