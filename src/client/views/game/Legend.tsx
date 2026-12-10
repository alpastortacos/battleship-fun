/** Key for the cell colors used on the game boards (styled in game.css). */
export function Legend() {
  return (
    <p className="legend">
      <span className="swatch ship" /> ship <span className="swatch hit" /> hit{' '}
      <span className="swatch sunk" /> sunk <span className="swatch miss" /> miss
    </p>
  );
}
