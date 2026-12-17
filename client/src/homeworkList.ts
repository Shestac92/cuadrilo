/** Pure updates of the live homework list and its notices (liveConnection.tsx; tested in client/test/homework.test.ts). */

import type { HomeworkEvent } from '@cuadrilo/shared/api';

import type { Homework } from './api';

/** The list with this homework replaced, or added first (the newest) if new. Not loaded yet: the load brings it. */
export function replaceOrAddHomework(list: Homework[] | undefined, homework: Homework): Homework[] | undefined {
  if (!list) return list;
  let found = false;
  const next = list.map((h) => {
    if (h.id !== homework.id) return h;
    found = true;
    return homework;
  });
  return found ? next : [homework, ...next];
}

/**
 * Notices after a homework event, in one pass: a notice of that homework is
 * replaced by a newer one (reason) or dropped by a silent update that makes it
 * out of date (another status).
 */
export function noticesAfterEvent(list: HomeworkEvent[], event: HomeworkEvent): HomeworkEvent[] {
  const next: HomeworkEvent[] = [];
  let droppedAny = false;
  for (const notice of list) {
    const isOutdated =
      notice.homework.id === event.homework.id &&
      (event.reason !== null || notice.homework.status !== event.homework.status);
    if (isOutdated) droppedAny = true;
    else next.push(notice);
  }
  if (event.reason) return [...next, event];
  return droppedAny ? next : list;
}

/**
 * The exercises of the lesson the student got as homework, at any time: exercise id → when the newest
 * homework with it was assigned. A deleted homework, or an exercise taken out of one, does not count.
 */
export function assignedExercises(list: Homework[], studentId: number, lessonId: number): Map<string, string> {
  const dates = new Map<string, string>();
  for (const homework of list) {
    if (homework.studentId !== studentId || homework.lessonId !== lessonId) continue;
    for (const { id } of homework.exercises) {
      const known = dates.get(id);
      if (!known || homework.createdAt > known) dates.set(id, homework.createdAt);
    }
  }
  return dates;
}
