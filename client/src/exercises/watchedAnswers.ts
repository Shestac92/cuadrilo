import type { LessonStates } from '@cuadrilo/shared/api';
import type { LiveBlockStore } from './sync';

/**
 * A student's answers on the teacher's page of a homework: loaded once, then kept live (`answer` events of the
 * watched student). What came live while a load was on the way is newer than what the load brings (the server
 * relays an answer before it is saved), so a load never overwrites it.
 */
export function createWatchedAnswers(store: LiveBlockStore) {
  const touched = new Set<string>();
  return {
    /** A load is about to start: what came before it is not newer than it. */
    startLoad: () => touched.clear(),
    /** An answer the student saved now. No celebration: it is not set as live in the store. */
    answered: (blockId: string, state: unknown) => {
      touched.add(blockId);
      store.set(blockId, state);
    },
    /** The teacher reset the answer (here or elsewhere): the block shows its initial state again. */
    reset: (blockId: string) => {
      touched.add(blockId);
      store.remove(blockId);
    },
    /** The saved answers the server sent: all but the blocks that changed live meanwhile. */
    loaded: (states: LessonStates) => {
      for (const [blockId, saved] of Object.entries(states)) if (!touched.has(blockId)) store.set(blockId, saved.state);
    },
  };
}
