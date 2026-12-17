import type { AnswerResetEvent } from '@cuadrilo/shared/api';
import { exerciseNumbers, type LessonContent } from '@cuadrilo/shared/lesson';
import { Button, Notification } from '@mantine/core';
import { useEffect, useState } from 'react';

import { useForgetAnswer } from '../exercises/sync';
import { t } from '../i18n';
import { useLive } from '../liveConnection';

/**
 * Student: the teacher reset an answer on this page (exercises/answerReset.tsx). The page still shows the old one,
 * so the student is asked to reload; meanwhile that block is not saved any more. Goes inside <StudentSync>.
 */
export function AnswerResetNotice({ lessonId, content }: { lessonId: number; content: LessonContent }) {
  const { socket } = useLive();
  const [blockId, setBlockId] = useState<string>();
  const forget = useForgetAnswer();

  useEffect(() => {
    if (!socket) return;
    const onReset = (event: AnswerResetEvent) => {
      if (event.lessonId !== lessonId) return;
      forget?.(event.blockId);
      setBlockId(event.blockId);
    };
    socket.on('answerReset', onReset);
    return () => {
      socket.off('answerReset', onReset);
    };
  }, [socket, lessonId, forget]);

  const exercise = content.chapters.flatMap((c) => c.exercises).find((e) => e.blocks.some((b) => b.id === blockId));
  if (!exercise) return null;
  return (
    <Notification className="toast" color="red" withCloseButton onClose={() => setBlockId(undefined)}>
      {t('lesson.answerReset', { number: exerciseNumbers(content).get(exercise.id) ?? 0 })}
      <Button display="block" size="compact-sm" color="red" mt="xs" onClick={() => window.location.reload()}>
        {t('lesson.reload')}
      </Button>
    </Notification>
  );
}
