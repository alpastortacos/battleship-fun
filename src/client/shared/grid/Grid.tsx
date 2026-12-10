import { BOARD_SIZE } from '../../../shared/types';
import { COLS, coordName, type CellDisplay } from './coords';
import './grid.css';

interface Props {
  title: string;
  /** How to draw each cell. The view decides what a cell means; the grid only lays it out. */
  cell: (row: number, col: number) => CellDisplay;
  onCellClick?: (row: number, col: number) => void;
  disabled?: boolean;
}

/** A bare 10x10 grid: A-J / 1-10 labels, layout and clicks. Knows nothing about ships or shots. */
export function Grid({ title, cell, onCellClick, disabled }: Props) {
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
                title={coordName(r, c)}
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
