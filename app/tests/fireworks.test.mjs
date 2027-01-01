// The New Year fireworks: the days they run, and that the year is one of them.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { inSeason, SHOW, SHOW_MS, YEAR, word } from '../js/fireworks.js';

describe('New Year fireworks', () => {
  it('run from 1 to 15 January 2027 in Singapore, then stop by themselves', () => {
    for (const [when, on] of [['2026-12-31T23:59', false], ['2027-01-01T00:00', true], ['2027-01-15T23:59', true], ['2027-01-16T00:00', false], ['2028-01-01T00:00', false]]) assert.equal(inSeason(Date.parse(`${when}:00+08:00`)), on, when);
  });
  it('have the year once, and last under ten seconds', () => {
    assert.equal(YEAR, '2027');
    assert.equal(SHOW.filter((s) => s.year).length, 1);
    assert.ok(SHOW_MS < 10000);
    const xs = word(YEAR).map(([x]) => x);
    assert.equal(Math.max(...xs) - Math.min(...xs) + 1, 46);
  });
});
