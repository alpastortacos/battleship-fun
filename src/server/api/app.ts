// Assembles the Express app: body parsing, request logging, routes, error handling.

import express from 'express';
import { SeatRegistry } from '../auth/seats.js';
import { MatchStore } from '../game/store.js';
import { errorHandler } from './errors.js';
import { requestLogger } from './requestLog.js';
import { matchRoutes } from './routes.js';

export function createApp({ store = new MatchStore(), seats = new SeatRegistry() } = {}) {
  const app = express();
  app.use(express.json());
  app.use(requestLogger);
  app.use('/api/matches', matchRoutes(store, seats));
  app.use(errorHandler);
  return app;
}
