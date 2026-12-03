import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  fitChoiceState,
  fitDropdownState,
  fitGapsState,
  fitOrderState,
  fitPlacementState,
  fitSequenceState,
  fitSortState,
  fitTrueFalseState,
  type OrderState,
  setFitted,
} from '../src/exercises/savedState';

/** Saved answers of an exercise edited since (src/exercises/savedState.ts). */

const initial: OrderState = {
  orders: [
    ['0-1', '0-0'],
    ['1-2', '1-0', '1-1'],
  ],
  states: [null, null],
};

describe('saved word order', () => {
  it('stays as it is while the sentences have the same words', () => {
    const saved: OrderState = {
      orders: [
        ['0-0', '0-1'],
        ['1-1', '1-2', '1-0'],
      ],
      states: ['ok', 'bad'],
    };
    assert.deepEqual(fitOrderState(saved, initial), saved);
  });

  it('a sentence added since starts from the initial order', () => {
    const saved: OrderState = { orders: [['0-0', '0-1']], states: ['ok'] };
    assert.deepEqual(fitOrderState(saved, initial), {
      orders: [['0-0', '0-1'], initial.orders[1]],
      states: ['ok', null],
    });
  });

  it('a sentence with more or fewer words than saved starts again, the others stay', () => {
    const saved: OrderState = {
      orders: [
        ['0-2', '0-0', '0-1'],
        ['1-1', '1-0'],
      ],
      states: ['ok', 'bad'],
    };
    assert.deepEqual(fitOrderState(saved, initial), initial);
  });

  it('sentences removed since are dropped', () => {
    const saved: OrderState = {
      orders: [
        ['0-0', '0-1'],
        ['1-0', '1-1', '1-2'],
        ['2-0', '2-1'],
      ],
      states: ['ok', 'ok', 'bad'],
    };
    assert.deepEqual(fitOrderState(saved, initial).states, ['ok', 'ok']);
    assert.equal(fitOrderState(saved, initial).orders.length, 2);
  });
});

describe('saved order of lines', () => {
  const start = { order: ['2', '0', '1'], state: null };

  it('stays while the number of lines is the same', () => {
    const saved = { order: ['0', '1', '2'], state: 'ok' as const };
    assert.deepEqual(fitSequenceState(saved, start), saved);
  });

  it('starts again after a line was added or removed', () => {
    assert.deepEqual(fitSequenceState({ order: ['1', '0'], state: 'bad' }, start), start);
    assert.deepEqual(fitSequenceState({ order: ['3', '1', '0', '2'], state: 'bad' }, start), start);
  });
});

describe('saved test', () => {
  const saved = { picks: [[0], [2]], states: ['ok' as const, 'bad' as const] };

  it('stays while the questions and options are there', () => {
    assert.deepEqual(fitChoiceState(saved, [2, 3]), saved);
  });

  it('an added question is unanswered, the others keep the answer', () => {
    assert.deepEqual(fitChoiceState(saved, [2, 3, 2]), { picks: [[0], [2], []], states: ['ok', 'bad', null] });
  });

  it('a question whose picked option is gone is unanswered; removed questions are dropped', () => {
    assert.deepEqual(fitChoiceState(saved, [2, 2]), { picks: [[0], []], states: ['ok', null] });
    assert.deepEqual(fitChoiceState(saved, [2]), { picks: [[0]], states: ['ok'] });
  });
});

describe('saved gaps, dropdowns and true or false', () => {
  it('a gap or statement added since is empty and can be answered; removed ones are dropped', () => {
    const gaps = { values: ['una'], states: ['ok' as const] };
    assert.deepEqual(fitGapsState(gaps, 2), { values: ['una', ''], states: ['ok', null] });
    assert.deepEqual(fitGapsState(gaps, 0), { values: [], states: [] });
    assert.deepEqual(fitTrueFalseState({ answers: [false], states: ['bad'] }, 2), {
      answers: [false, null],
      states: ['bad', null],
    });
  });

  it('a chosen option that is gone is cleared', () => {
    const saved = { values: ['tienes', 'soy'], states: ['ok' as const, 'bad' as const] };
    assert.deepEqual(
      fitDropdownState(saved, [
        ['tengo', 'tienes'],
        ['eres', 'es'],
        ['a', 'b'],
      ]),
      { values: ['tienes', '', ''], states: ['ok', null, null] },
    );
  });

  it('an update starts from the fitted state', () => {
    let stored = { values: ['una'], states: ['ok' as const] } as ReturnType<typeof fitGapsState>;
    const set = setFitted(
      (action) => {
        stored = typeof action === 'function' ? action(stored) : action;
      },
      (old: typeof stored) => fitGapsState(old, 2),
    );
    set((s) => ({ ...s, values: s.values.map((value, i) => (i === 1 ? 'un' : value)) }));
    assert.deepEqual(stored.values, ['una', 'un']);
  });
});

const word = (id: string, text: string) => ({ id, text });

describe('saved words in slots', () => {
  // The case that was met: saved when the text had one gap, then more gaps were marked.
  it('words added since join the bank, the placed one stays', () => {
    const saved = { words: [word('w0', 'tiempo libre')], placed: ['w0'] };
    const initial = { words: [word('w1', 'Me encanta'), word('w0', 'tiempo libre')], placed: [null, null] };
    assert.deepEqual(fitPlacementState(saved, initial), { words: initial.words, placed: ['w0', null] });
  });

  it('the saved bank keeps its order while the words are the same', () => {
    const saved = { words: [word('w0', 'a'), word('w1', 'b')], placed: ['w1', null] };
    const initial = { words: [word('w1', 'b'), word('w0', 'a')], placed: [null, null] };
    assert.deepEqual(fitPlacementState(saved, initial), saved);
  });

  it('a word is followed by its text when an edit shifts the ids; a removed one leaves its slot', () => {
    const saved = { words: [word('w0', 'a'), word('w1', 'b')], placed: ['w0', 'w1'] };
    // A gap «new» was added before «a»; «b» was removed.
    const initial = { words: [word('w1', 'a'), word('w0', 'new')], placed: [null, null] };
    assert.deepEqual(fitPlacementState(saved, initial).placed, ['w1', null]);
  });

  it('two equal words stay two', () => {
    const saved = { words: [word('w0', 'la'), word('w1', 'la')], placed: ['w0', 'w1'] };
    const initial = { words: [word('w0', 'la'), word('w1', 'la'), word('w2', 'el')], placed: [null, null, null] };
    assert.deepEqual(fitPlacementState(saved, initial).placed, ['w0', 'w1', null]);
  });
});

describe('saved sorting', () => {
  const saved = { words: [word('0-0', 'gato'), word('1-0', 'casa')], placed: { '0-0': 0, '1-0': 1 } };

  it('stays while the words are the same', () => {
    assert.equal(fitSortState(saved, { words: [...saved.words].reverse(), placed: {} }, 2), saved);
  });

  it('a word added since joins the bank; one whose group is gone goes back to it', () => {
    const words = [word('0-0', 'perro'), word('0-1', 'gato'), word('1-0', 'casa')];
    assert.deepEqual(fitSortState(saved, { words, placed: {} }, 2), { words, placed: { '0-1': 0, '1-0': 1 } });
    assert.deepEqual(fitSortState(saved, { words, placed: {} }, 1).placed, { '0-1': 0 });
  });
});
