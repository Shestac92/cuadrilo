import type { Migration } from '.';

/**
 * The shuffled exercises now start in the same order for everyone (seeded by the
 * block's id), and a state is saved only once the student changes it. Before,
 * every student got a random order that was saved as soon as the exercise was
 * opened: those states hold no answer and are deleted here.
 *
 * For `order` and `sequence` a list that was moved but never checked cannot be
 * told from an untouched one, so it goes too. A state of a block that is not in
 * the lesson any more, or one of an unexpected shape, stays.
 */

type State = Record<string, unknown>;

const isObject = (value: unknown): value is State => typeof value === 'object' && value !== null;
const allNull = (value: unknown) => Array.isArray(value) && value.every((item) => item === null);

/** By block type: the saved state has no answer in it. */
const UNANSWERED: Record<string, (state: State) => boolean> = {
  'drag-gaps': (state) => allNull(state.placed),
  match: (state) => allNull(state.placed),
  sort: (state) => isObject(state.placed) && Object.keys(state.placed).length === 0,
  'build-word': (state) =>
    Array.isArray(state.words) &&
    state.words.every((word) => isObject(word) && allNull(word.placed) && word.result === null),
  order: (state) => allNull(state.states),
  sequence: (state) => state.state === null,
};

interface Content {
  chapters?: { exercises?: { blocks?: { id: string; type: string }[] }[] }[];
}

export const untouchedShuffledStates: Migration = {
  id: '202612030900_untouched_shuffled_states',
  name: 'block_states: drop the unanswered states of shuffled exercises',
  up: (db) => {
    const lessons = db.prepare('SELECT id, content FROM lessons WHERE content IS NOT NULL').all() as unknown as {
      id: number;
      content: string;
    }[];
    const states = db.prepare('SELECT user_id, state FROM block_states WHERE lesson_id = ? AND block_id = ?');
    const remove = db.prepare('DELETE FROM block_states WHERE lesson_id = ? AND user_id = ? AND block_id = ?');
    for (const lesson of lessons) {
      const content = JSON.parse(lesson.content) as Content;
      const blocks = (content.chapters ?? []).flatMap((chapter) =>
        (chapter.exercises ?? []).flatMap((exercise) => exercise.blocks ?? []),
      );
      for (const block of blocks) {
        const unanswered = UNANSWERED[block.type];
        if (!unanswered) continue;
        for (const row of states.all(lesson.id, block.id) as unknown as { user_id: number; state: string }[]) {
          const state: unknown = JSON.parse(row.state);
          if (isObject(state) && unanswered(state)) remove.run(lesson.id, row.user_id, block.id);
        }
      }
    }
  },
};
