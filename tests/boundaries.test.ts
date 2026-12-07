import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

// Import rules for src/client (tests are exempt):
// - views/<name>/<name>.logic.ts belongs to that view: only its own folder may import it.
// - A view never imports another view.
// - Only app/ imports views; ui/, api/ and session/ import neither views/ nor app/.

const CLIENT = resolve(import.meta.dirname, '../src/client');
const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(?\s*['"]([^'"]+)['"]/g;

const rel = (p: string) => relative(CLIENT, p).split(sep).join('/');

/** Every relative import in the client, as [importing file, resolved target], both client-relative. */
function clientImports(): [string, string][] {
  const found: [string, string][] = [];
  const files = readdirSync(CLIENT, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
  for (const f of files) {
    const file = join(CLIENT, f);
    for (const m of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const spec = m[1] ?? m[2];
      if (spec.startsWith('.')) found.push([rel(file), rel(resolve(dirname(file), spec))]);
    }
  }
  return found;
}

const top = (p: string) => p.split('/')[0];
/** "views/game/Game" -> "views/game"; anything else -> null. */
const viewOf = (p: string) => (p.startsWith('views/') ? p.split('/').slice(0, 2).join('/') : null);

/** Why an import breaks the rules, or null if it is allowed. */
function violation(file: string, target: string): string | null {
  if (/\.logic(\.ts)?$/.test(target) && dirname(file) !== dirname(target)) return 'logic of another view';
  const from = viewOf(file);
  const to = viewOf(target);
  if (from && to && from !== to) return 'another view';
  if (to && top(file) !== 'app' && !from) return 'a view from outside app/';
  if (['ui', 'api', 'session'].includes(top(file)) && top(target) === 'app') return 'app/ from a lower layer';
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
        'ui/board/Board',
        'app/App',
      ]),
    );
  });

  it('follows the view, logic and layer rules', () => {
    const broken = clientImports()
      .map(([file, target]) => [file, target, violation(file, target)] as const)
      .filter(([, , why]) => why)
      .map(([file, target, why]) => `${file} imports ${target} (${why})`);
    expect(broken).toEqual([]);
  });

  it('flags each kind of bad import', () => {
    expect(violation('app/App.tsx', 'views/game/game.logic')).toBe('logic of another view');
    expect(violation('views/game/Game.tsx', 'views/placement/Placement')).toBe('another view');
    expect(violation('ui/board/Board.tsx', 'views/game/Game')).toBe('a view from outside app/');
    expect(violation('api/matches.ts', 'app/useMatch')).toBe('app/ from a lower layer');
    // Allowed:
    expect(violation('views/game/Game.tsx', 'views/game/game.logic')).toBeNull();
    expect(violation('app/App.tsx', 'views/lobby/Lobby')).toBeNull();
    expect(violation('views/game/game.logic.ts', 'ui/board/cells')).toBeNull();
  });
});
