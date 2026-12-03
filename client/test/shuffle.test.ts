import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { seededRandom, shuffle } from '../src/exercises/text';

/** The exercises' starting order (src/exercises/text.ts): seeded by the block's id, so it is the same for everyone. */

const items = ['a', 'b', 'c', 'd', 'e', 'f'];
const shuffled = (seed: string) => shuffle(items, undefined, seededRandom(seed));

describe('seeded shuffle', () => {
  it('gives the same order for the same seed', () => {
    assert.deepEqual(shuffled('c0f681533deb'), shuffled('c0f681533deb'));
  });

  it('differs between seeds, also ones that differ in the last character only', () => {
    const orders = new Set(Array.from({ length: 20 }, (_, row) => shuffled(`block:${row}`).join('')));
    assert.ok(orders.size > 15, `${orders.size} different orders of 20`);
  });

  it('keeps all the items and never the original order', () => {
    for (let n = 0; n < 200; n++) {
      const two = shuffle(['a', 'b'], undefined, seededRandom(String(n)));
      assert.deepEqual(two, ['b', 'a']);
      assert.deepEqual([...shuffled(String(n))].sort(), items);
    }
  });
});
