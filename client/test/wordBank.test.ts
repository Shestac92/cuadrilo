import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { PlacementArea, WordBank, type WordDnd } from '../src/exercises/placement';

/**
 * The bank of words to drag keeps its size: a placed word leaves its place. When the bank lost a row, the text under it
 * jumped, and a browser kept taking the clicks where the words had been.
 */

const words = ['uno', 'dos', 'tres'].map((text, i) => ({ id: `w${i}`, text }));

/** The bank's words in order; "(uno)" is a place left empty. */
function bankWith(inBank: string[]) {
  const placement: WordDnd = {
    words,
    bank: words.filter((w) => inBank.includes(w.text)),
    wordById: (id) => words.find((w) => w.id === id),
    isLocked: () => false,
    move: () => {},
    clickWord: () => {},
    readOnly: false,
  };
  const html = renderToStaticMarkup(
    // biome-ignore lint/correctness/noChildrenProp: a required prop: createElement does not type-check without it here.
    createElement(PlacementArea, { placement, children: createElement(WordBank, { placement }) }),
  );
  return {
    html,
    places: [...html.matchAll(/<span[^>]*class="(word-chip[^"]*)"[^>]*>([^<]*)<\/span>/g)].map(([, classes, text]) =>
      classes.includes('vacated') ? `(${text})` : text,
    ),
  };
}

describe('the word bank', () => {
  it('keeps a place for every word, in the same order, wherever the word is', () => {
    assert.deepEqual(bankWith(['uno', 'dos', 'tres']).places, ['uno', 'dos', 'tres']);
    assert.deepEqual(bankWith(['uno', 'tres']).places, ['uno', '(dos)', 'tres']);
    const empty = bankWith([]);
    assert.deepEqual(empty.places, ['(uno)', '(dos)', '(tres)']);
    assert.match(empty.html, /word-bank-empty/);
  });
});
