// Board helpers with no React, so view logic and tests can import them.

/** Column letters for display. Internally rows and columns are 0-based. */
export const COLS = 'ABCDEFGHIJ';

/** Display name for a cell, e.g. (0, 0) -> "A1". */
export const coordName = (row: number, col: number) => `${COLS[col]}${row + 1}`;

/** How a Board draws one cell: CSS classes plus an optional mark. */
export interface CellDisplay {
  className: string;
  label?: string;
}
