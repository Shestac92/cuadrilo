import type { SetStateAction } from 'react';

import type { ItemState } from './Exercise';
import type { PlacementState, Word } from './placement';

/**
 * Answers saved while "Mostrar solución" existed: a gap, pair or sentence it
 * filled in has the state 'solution' (a placement also has `solution: true`).
 * Such an answer is shown unchecked now (the placement's slots, whose words
 * are the right ones, are simply right); everything else stays as saved.
 */
export function forgetSolution(state: unknown): unknown {
  if (!state || typeof state !== 'object') return state;
  const saved = state as Record<string, unknown>;
  const { solution: _flag, ...rest } = saved;
  const forget = (value: unknown) => (value === 'solution' ? null : value);
  return {
    ...rest,
    ...(Array.isArray(saved.states) && { states: saved.states.map(forget) }),
    ...('state' in saved && { state: forget(saved.state) }),
  };
}

export interface OrderState {
  /** Word ids of each sentence in the student's order. */
  orders: string[][];
  states: ItemState[];
}

/**
 * A saved word order fitted to the exercise as it is now (the teacher may have edited it since): a sentence
 * keeps its saved order and result while it has the same word ids, i.e. the same number of words in the same
 * row; any other (added, or with words added or removed) starts from the initial order, unchecked.
 */
export function fitOrderState(saved: OrderState, initial: OrderState): OrderState {
  const kept = initial.orders.map((ids, row) => {
    const order = saved.orders[row];
    return order?.length === ids.length && ids.every((id) => order.includes(id));
  });
  return {
    orders: initial.orders.map((ids, row) => (kept[row] ? saved.orders[row] : ids)),
    states: kept.map((keep, row) => (keep ? (saved.states[row] ?? null) : null)),
  };
}

export interface SequenceState {
  /** Item indexes (as strings: dnd ids) in the student's order. */
  order: string[];
  state: ItemState;
}

/**
 * A saved order of lines fitted to the exercise as it is now: kept while it has the same lines by number;
 * after one was added or removed it starts from the initial order, unchecked.
 */
export function fitSequenceState(saved: SequenceState, initial: SequenceState): SequenceState {
  const { order } = saved;
  const fits = order.length === initial.order.length && initial.order.every((id) => order.includes(id));
  return fits ? saved : initial;
}

export interface ChoiceState {
  /** Indexes of the options the student picked, per question. */
  picks: number[][];
  states: ItemState[];
}

/**
 * A saved test fitted to the questions as they are now (`optionCounts`: the number of options of each): an
 * added question, or one whose picked option is gone, is unanswered; the others keep the picks and result.
 */
export function fitChoiceState(saved: ChoiceState, optionCounts: number[]): ChoiceState {
  const kept = optionCounts.map((count, row) => saved.picks[row]?.every((index) => index < count) ?? false);
  return {
    picks: kept.map((keep, row) => (keep ? saved.picks[row] : [])),
    states: kept.map((keep, row) => (keep ? (saved.states[row] ?? null) : null)),
  };
}

/** A block's setter whose updates start from the fitted state, not from the saved one as it is. */
export const setFitted =
  <S>(set: (action: SetStateAction<S>) => void, fit: (saved: S) => S) =>
  (action: SetStateAction<S>) =>
    set((saved) => (typeof action === 'function' ? (action as (state: S) => S)(fit(saved)) : action));

/** The first `count` items of a saved list; those it does not have are `empty`. */
const resize = <T>(list: T[], count: number, empty: T): T[] =>
  Array.from({ length: count }, (_, i) => list[i] ?? empty);

/** Typed gaps: a gap added since is empty. */
export const fitGapsState = (saved: { values: string[]; states: ItemState[] }, count: number) => ({
  values: resize(saved.values, count, ''),
  states: resize<ItemState>(saved.states, count, null),
});

/** Dropdowns (`options` of each): as typed gaps, and a chosen option that is gone is not chosen any more. */
export function fitDropdownState(saved: { values: string[]; states: ItemState[] }, options: string[][]) {
  const kept = options.map((list, i) => list.includes(saved.values[i]));
  return {
    values: kept.map((keep, i) => (keep ? saved.values[i] : '')),
    states: kept.map((keep, i) => (keep ? (saved.states[i] ?? null) : null)),
  };
}

/** True or false: a statement added since is unanswered. */
export const fitTrueFalseState = (saved: { answers: (boolean | null)[]; states: ItemState[] }, count: number) => ({
  answers: resize<boolean | null>(saved.answers, count, null),
  states: resize<ItemState>(saved.states, count, null),
});

const sameWords = (a: Word[], b: Word[]) =>
  a.length === b.length && a.every((word) => b.some((other) => other.id === word.id && other.text === word.text));

/**
 * Finds today's word for each saved one, by text (ids are positions, which an edit shifts): the one with the same
 * id first, and each at most once. undefined: the word is gone.
 */
function wordFinder(saved: Word[], current: Word[]) {
  const used = new Set<string>();
  return (savedId: string): string | undefined => {
    const text = saved.find((word) => word.id === savedId)?.text;
    const free = current.filter((word) => word.text === text && !used.has(word.id));
    const found = free.find((word) => word.id === savedId) ?? free[0];
    if (found) used.add(found.id);
    return found?.id;
  };
}

/**
 * Words in slots (drag into gaps, matching). While the exercise has the same words, the saved bank and its order
 * stay; after an edit the bank is today's, and the words still there stay in their slots.
 */
export function fitPlacementState(saved: PlacementState, initial: PlacementState): PlacementState {
  const count = initial.placed.length;
  if (sameWords(saved.words, initial.words))
    return { words: saved.words, placed: resize<string | null>(saved.placed, count, null) };
  const find = wordFinder(saved.words, initial.words);
  return {
    words: initial.words,
    placed: resize<string | null>(saved.placed, count, null).map((id) => (id === null ? null : (find(id) ?? null))),
  };
}

export interface SortState {
  words: Word[];
  /** Word id → group index; a word not listed is still in the bank. */
  placed: Record<string, number>;
}

/** Words sorted into groups: as words in slots; a word whose group is gone goes back to the bank. */
export function fitSortState(saved: SortState, initial: SortState, groupCount: number): SortState {
  if (sameWords(saved.words, initial.words)) return saved;
  const find = wordFinder(saved.words, initial.words);
  const placed: SortState['placed'] = {};
  for (const [savedId, group] of Object.entries(saved.placed)) {
    const id = find(savedId);
    if (id !== undefined && group < groupCount) placed[id] = group;
  }
  return { words: initial.words, placed };
}
