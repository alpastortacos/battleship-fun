// Fleet geometry and validation, shared so the client can give instant feedback.
// The server still runs the same checks and remains the authority.

import { BOARD_SIZE, SHIP_LENGTHS, type Coord, type ShipPlacement } from './types.js';

/** Cells a full fleet occupies; sinking this many wins. */
export const TOTAL_SHIP_CELLS = SHIP_LENGTHS.reduce((a, b) => a + b, 0);

export const coordKey =(c: Coord) => `${c.row},${c.col}`;

export const inBounds = (c: Coord) =>
  Number.isInteger(c.row) &&
  Number.isInteger(c.col) &&
  c.row >= 0 &&
  c.row < BOARD_SIZE &&
  c.col >= 0 &&
  c.col < BOARD_SIZE;

export function shipCells(p: ShipPlacement): Coord[] {
  return Array.from({ length: p.length }, (_, i) =>
    p.orientation === 'H' ? { row: p.row, col: p.col + i } : { row: p.row + i, col: p.col },
  );
}

/** Checks that ships fit on the board and don't overlap. Returns an error message or null. */
export function validatePlacements(ships: ShipPlacement[]): string | null {
  const occupied = new Set<string>();
  for (const s of ships) {
    if (s.orientation !== 'H' && s.orientation !== 'V') return 'orientation must be "H" or "V"';
    for (const c of shipCells(s)) {
      if (!inBounds(c)) return `ship of length ${s.length} does not fit on the board`;
      if (occupied.has(coordKey(c))) return `ships overlap at (${c.row}, ${c.col})`;
      occupied.add(coordKey(c));
    }
  }
  return null;
}

/** Validates a complete fleet: exactly the required ship lengths, plus geometry. */
export function validateFleet(ships: unknown): string | null {
  if (!Array.isArray(ships)) return 'ships must be an array';
  if (ships.some((s) => typeof s !== 'object' || s === null)) return 'each ship must be an object';

  const lengths = ships.map((s) => s.length).sort((a, b) => b - a);
  const expected = [...SHIP_LENGTHS].sort((a, b) => b - a);
  if (lengths.length !== expected.length || lengths.some((l, i) => l !== expected[i])) {
    return `fleet must be exactly ships of lengths ${SHIP_LENGTHS.join(', ')}`;
  }
  return validatePlacements(ships as ShipPlacement[]);
}

/** Random valid fleet (used by the "Random" button). */
export function randomFleet(): ShipPlacement[] {
  const fleet: ShipPlacement[] = [];
  for (const length of SHIP_LENGTHS) {
    for (;;) {
      const orientation = Math.random() < 0.5 ? 'H' : 'V';
      const ship: ShipPlacement = {
        length,
        orientation,
        row: Math.floor(Math.random() * BOARD_SIZE),
        col: Math.floor(Math.random() * BOARD_SIZE),
      };
      if (!validatePlacements([...fleet, ship])) {
        fleet.push(ship);
        break;
      }
    }
  }
  return fleet;
}
