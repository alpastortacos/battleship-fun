import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

// Import rules for src/client and src/server, checked by scanning the source (tests are exempt).
// The rules are documented in src/client/CLAUDE.md and src/server/CLAUDE.md.

const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(?\s*['"]([^'"]+)['"]/g;

/** Marks a non-relative import (a package or node: built-in), e.g. "pkg:express", "pkg:node:crypto". */
const PKG = 'pkg:';

/**
 * Every import under `root`, as [importing file, target]. Both are root-relative with "/" separators.
 * A relative target is resolved (so "../shared/x.js" stays "../shared/x.js"); a package becomes "pkg:<name>".
 */
function importsIn(root: string): [string, string][] {
  const rel = (p: string) => relative(root, p).split(sep).join('/');
  const found: [string, string][] = [];
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
  for (const f of files) {
    const file = join(root, f);
    for (const m of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const spec = m[1] ?? m[2];
      found.push([rel(file), spec.startsWith('.') ? rel(resolve(dirname(file), spec)) : PKG + spec]);
    }
  }
  return found;
}

const top = (p: string) => p.split('/')[0];

/** Formats rule breaks as "file imports target (why)", so a failure says exactly what to fix. */
function broken(imports: [string, string][], violation: (file: string, target: string) => string | null) {
  return imports
    .map(([file, target]) => [file, target, violation(file, target)] as const)
    .filter(([, , why]) => why)
    .map(([file, target, why]) => `${file} imports ${target} (${why})`);
}

// ---------------------------------------------------------------- client
// - views/<name>/<name>.logic.ts belongs to that view: only its own folder may import it.
// - A view never imports another view.
// - Only app/ imports views; shared/, api/ and session/ import neither views/ nor app/.
// - shared/ (the bare grid) knows nothing about the match: it doesn't import api/ or session/ either.

const CLIENT = resolve(import.meta.dirname, '../src/client');
const clientImports = () => importsIn(CLIENT).filter(([, t]) => !t.startsWith(PKG));

/** "views/game/Game" -> "views/game"; anything else -> null. */
const viewOf = (p: string) => (p.startsWith('views/') ? p.split('/').slice(0, 2).join('/') : null);

function clientViolation(file: string, target: string): string | null {
  if (/\.logic(\.ts)?$/.test(target) && dirname(file) !== dirname(target)) return 'logic of another view';
  const from = viewOf(file);
  const to = viewOf(target);
  if (from && to && from !== to) return 'another view';
  if (to && top(file) !== 'app' && !from) return 'a view from outside app/';
  if (['shared', 'api', 'session'].includes(top(file)) && top(target) === 'app') return 'app/ from a lower layer';
  if (top(file) === 'shared' && ['api', 'session'].includes(top(target))) return 'match code from shared/';
  return null;
}

describe('client import boundaries', () => {
  it('finds the imports it is meant to police', () => {
    // Guards against the scan silently matching nothing (e.g. after a rename).
    const targets = clientImports().map(([, t]) => t);
    expect(targets).toEqual(
      expect.arrayContaining([
        'views/game/game.logic',
        'views/placement/placement.logic',
        'views/game/Game',
        'views/game/Legend',
        'shared/grid/Grid',
        'shared/grid/coords',
        'app/App',
        'app/SessionBar',
      ]),
    );
  });

  it('follows the view, logic and layer rules', () => {
    expect(broken(clientImports(), clientViolation)).toEqual([]);
  });

  it('flags each kind of bad import', () => {
    expect(clientViolation('app/App.tsx', 'views/game/game.logic')).toBe('logic of another view');
    expect(clientViolation('views/game/Game.tsx', 'views/placement/Placement')).toBe('another view');
    expect(clientViolation('shared/grid/Grid.tsx', 'views/game/Game')).toBe('a view from outside app/');
    expect(clientViolation('api/matches.ts', 'app/useMatch')).toBe('app/ from a lower layer');
    expect(clientViolation('shared/grid/Grid.tsx', 'api/matches')).toBe('match code from shared/');
    expect(clientViolation('shared/grid/Grid.tsx', 'session/session')).toBe('match code from shared/');
    // Allowed:
    expect(clientViolation('views/game/Game.tsx', 'views/game/game.logic')).toBeNull();
    expect(clientViolation('views/game/Game.tsx', 'views/game/Legend')).toBeNull();
    expect(clientViolation('app/App.tsx', 'views/lobby/Lobby')).toBeNull();
    expect(clientViolation('views/game/game.logic.ts', 'shared/grid/coords')).toBeNull();
  });
});

// ---------------------------------------------------------------- server
// Each layer may import only what is listed. Only api/ touches Express; game/, auth/ and
// logging/ never import each other. A new top-level folder must be added here first.

const SERVER = resolve(import.meta.dirname, '../src/server');

const SERVER_LAYERS: Record<string, string[]> = {
  game: ['game', 'shared', 'node:'],
  auth: ['auth', 'shared', 'node:'],
  logging: ['logging', 'shared'],
  api: ['api', 'game', 'auth', 'logging', 'shared', 'node:', 'express'],
  'index.ts': ['api', 'logging'],
};

/** What an import points at: a server layer, "shared", "node:", a package name, or "outside". */
function serverTarget(target: string): string {
  if (target.startsWith(PKG)) {
    const name = target.slice(PKG.length);
    return name.startsWith('node:') ? 'node:' : name.split('/')[0];
  }
  if (target.startsWith('../shared/')) return 'shared';
  if (target.startsWith('..')) return 'outside';
  return top(target);
}

function serverViolation(file: string, target: string): string | null {
  const layer = top(file);
  const allowed = SERVER_LAYERS[layer];
  if (!allowed) return `${layer} is not a known layer`;
  const to = serverTarget(target);
  return allowed.includes(to) ? null : `${layer} may not import ${to}`;
}

describe('server import boundaries', () => {
  it('finds the imports it is meant to police', () => {
    const pairs = importsIn(SERVER).map(([f, t]) => `${top(f)} -> ${serverTarget(t)}`);
    expect(pairs).toEqual(
      expect.arrayContaining([
        'api -> express',
        'api -> game',
        'api -> auth',
        'api -> logging',
        'game -> shared',
        'auth -> node:',
        'index.ts -> api',
      ]),
    );
  });

  it('follows the layer rules', () => {
    expect(broken(importsIn(SERVER), serverViolation)).toEqual([]);
  });

  it('flags each kind of bad import', () => {
    expect(serverViolation('game/match.ts', 'logging/logger.js')).toBe('game may not import logging');
    expect(serverViolation('game/match.ts', 'pkg:express')).toBe('game may not import express');
    expect(serverViolation('auth/seats.ts', 'game/match.js')).toBe('auth may not import game');
    expect(serverViolation('auth/seats.ts', 'api/errors.js')).toBe('auth may not import api');
    expect(serverViolation('logging/logger.ts', 'pkg:node:fs')).toBe('logging may not import node:');
    expect(serverViolation('game/match.ts', '../client/api/http')).toBe('game may not import outside');
    expect(serverViolation('db/pool.ts', 'game/match.js')).toBe('db is not a known layer');
    // Allowed:
    expect(serverViolation('api/routes.ts', 'auth/seats.js')).toBeNull();
    expect(serverViolation('game/match.ts', '../shared/fleet.js')).toBeNull();
    expect(serverViolation('auth/seats.ts', 'pkg:node:crypto')).toBeNull();
  });
});
