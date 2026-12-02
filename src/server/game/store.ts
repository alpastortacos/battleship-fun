// In-memory match storage. Swapping this for Redis/Postgres would be the first scaling step.

import { randomBytes } from 'node:crypto';
import { Match } from './match.js';

export class MatchStore {
  private matches = new Map<string, Match>();

  create(): Match {
    let id: string;
    do {
      id = randomBytes(3).toString('hex').toUpperCase(); // short, shareable code
    } while (this.matches.has(id));
    const match = new Match(id);
    this.matches.set(id, match);
    return match;
  }

  get(id: string): Match | undefined {
    return this.matches.get(id.toUpperCase());
  }
}
