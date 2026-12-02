/** Column letters for display. Internally rows and columns are 0-based. */
export const COLS = 'ABCDEFGHIJ';

/** Display name for a cell, e.g. (0, 0) -> "A1". */
export const coordName = (row: number, col: number) => `${COLS[col]}${row + 1}`;
