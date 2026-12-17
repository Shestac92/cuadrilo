import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createBlockStore } from '../src/exercises/sync';
import { createWatchedAnswers } from '../src/exercises/watchedAnswers';

const saved = (state: unknown) => ({ state, updatedAt: '2026-12-17T10:00:00.000Z' });

/** The teacher's page of a homework: the student's answers, loaded and then kept live. */
describe('watched answers (the review of a homework)', () => {
  it('the loaded answers fill the store', () => {
    const store = createBlockStore({});
    const answers = createWatchedAnswers(store);
    answers.startLoad();
    answers.loaded({ a: saved({ values: ['x'] }), b: saved({ values: ['y'] }) });
    assert.deepEqual(store.get('a'), { values: ['x'] });
    assert.deepEqual(store.get('b'), { values: ['y'] });
  });

  it('an answer that comes live is shown, and is not a celebration', () => {
    const store = createBlockStore({});
    const answers = createWatchedAnswers(store);
    answers.answered('a', { values: ['new'] });
    assert.deepEqual(store.get('a'), { values: ['new'] });
    assert.equal(store.isLive('a'), false, 'no celebration on a homework page');
  });

  it('an answer that came while the load was on the way is not overwritten by the older saved one', () => {
    const store = createBlockStore({});
    const answers = createWatchedAnswers(store);
    answers.startLoad();
    answers.answered('a', { values: ['live'] });
    answers.loaded({ a: saved({ values: ['older'] }), b: saved({ values: ['b'] }) });
    assert.deepEqual(store.get('a'), { values: ['live'] });
    assert.deepEqual(store.get('b'), { values: ['b'] }, 'the others are loaded');
  });

  it('a new load (after a reconnect) takes the saved answers again: what was missed while it was down', () => {
    const store = createBlockStore({});
    const answers = createWatchedAnswers(store);
    answers.answered('a', { values: ['before the drop'] });
    answers.startLoad();
    answers.loaded({ a: saved({ values: ['saved while it was down'] }) });
    assert.deepEqual(store.get('a'), { values: ['saved while it was down'] });
  });

  it('a reset empties the block, and a load on the way does not bring it back', () => {
    const store = createBlockStore({});
    const answers = createWatchedAnswers(store);
    answers.startLoad();
    answers.reset('a');
    answers.loaded({ a: saved({ values: ['old'] }) });
    assert.equal(store.get('a'), undefined);
  });
});
