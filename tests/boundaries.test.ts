import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// A view's logic (views/<name>/<name>.logic.ts) belongs to that view alone.
// Only files in the same folder may import it; tests are the one exception.

const CLIENT = resolve(import.meta.dirname, '../src/client');
const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(dir, f));
}

/** Every `*.logic` import in the client, as [importing file, resolved target]. */
function logicImports(): [string, string][] {
  const found: [string, string][] = [];
  for (const file of sourceFiles(CLIENT)) {
    for (const m of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const spec = m[1] ?? m[2];
      if (spec.startsWith('.') && /\.logic(\.ts)?$/.test(spec)) found.push([file, resolve(dirname(file), spec)]);
    }
  }
  return found;
}

describe('client view boundaries', () => {
  it('finds the view logic imports it is meant to police', () => {
    // Guards against the scan silently matching nothing (e.g. after a rename).
    const targets = logicImports().map(([, target]) => relative(CLIENT, target).replaceAll('\\', '/'));
    expect(targets).toEqual(expect.arrayContaining(['views/game/game.logic', 'views/placement/placement.logic']));
  });

  it('only lets a view import its own logic file', () => {
    const leaks = logicImports()
      .filter(([file, target]) => dirname(file) !== dirname(target))
      .map(([file, target]) => `${relative(CLIENT, file)} imports ${relative(CLIENT, target)}`);
    expect(leaks).toEqual([]);
  });
});
