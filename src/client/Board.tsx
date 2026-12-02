import { BOARD_SIZE } from '../shared/types';

export interface CellDisplay {
  className: string;
  label?: string;
}

interface Props {
  title: string;
  cell: (row: number, col: number) => CellDisplay;
  onCellClick?: (row: number, col: number) => void;
  disabled?: boolean;
}

const COLS = 'ABCDEFGHIJ';

/** A 10x10 grid. Rows are labeled 1-10 and columns A-J; internally both are 0-based. */
export function Board({ title, cell, onCellClick, disabled }: Props) {
  return (
    <div className="board-wrap">
      <h3>{title}</h3>
      <div className={`board ${disabled ? 'disabled' : ''}`}>
        <div className="corner" />
        {Array.from({ length: BOARD_SIZE }, (_, c) => (
          <div key={`h${c}`} className="axis">{COLS[c]}</div>
        ))}
        {Array.from({ length: BOARD_SIZE }, (_, r) => [
          <div key={`r${r}`} className="axis">{r + 1}</div>,
          ...Array.from({ length: BOARD_SIZE }, (_, c) => {
            const d = cell(r, c);
            return (
              <button
                key={`${r}-${c}`}
                className={`cell ${d.className}`}
                disabled={disabled || !onCellClick}
                onClick={() => onCellClick?.(r, c)}
                title={`${COLS[c]}${r + 1}`}
              >
                {d.label}
              </button>
            );
          }),
        ])}
      </div>
    </div>
  );
}

export const coordName = (row: number, col: number) => `${COLS[col]}${row + 1}`;
