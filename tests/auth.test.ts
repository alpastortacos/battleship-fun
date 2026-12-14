import { describe, expect, it } from 'vitest';
import { SeatRegistry } from '../src/server/auth/seats.js';

describe('SeatRegistry', () => {
  it('resolves a token only to its own seat in its own match', () => {
    const seats = new SeatRegistry();
    const t1 = seats.issue('AAA111', 1);
    const t2 = seats.issue('AAA111', 2);
    const other = seats.issue('BBB222', 1);

    expect(t1).not.toBe(t2);
    expect(seats.resolve('AAA111', t1)).toBe(1);
    expect(seats.resolve('AAA111', t2)).toBe(2);

    expect(seats.resolve('AAA111', other)).toBeUndefined(); // another match's token
    expect(seats.resolve('AAA111', 'nope')).toBeUndefined();
    expect(seats.resolve('AAA111', undefined)).toBeUndefined();
    expect(seats.resolve('AAA111', '')).toBeUndefined();
    expect(seats.resolve('ZZZ999', t1)).toBeUndefined(); // unknown match
  });

  it('revokes one seat’s token without affecting the other', () => {
    const seats = new SeatRegistry();
    const t1 = seats.issue('AAA111', 1);
    const t2 = seats.issue('AAA111', 2);
    seats.revoke('AAA111', t2);
    expect(seats.resolve('AAA111', t2)).toBeUndefined();
    expect(seats.resolve('AAA111', t1)).toBe(1);
    seats.revoke('ZZZ999', t1); // unknown match: no-op
    expect(seats.resolve('AAA111', t1)).toBe(1);
  });
});
