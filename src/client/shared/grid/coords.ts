// Grid helpers with no React, so view logic and tests can import them.

/** Column letters for display. Internally rows and columns are 0-based. */
export const COLS = 'ABCDEFGHIJ';

/** Display name for a cell, e.g. (0, 0) -> "A1". */
export const coordName = (row: number, col: number) => `${COLS[col]}${row + 1}`;

/** How the Grid draws one cell: extra CSS classes plus an optional mark. Views decide both. */
export interface CellDisplay {
  className: string;
  label?: string;
}
