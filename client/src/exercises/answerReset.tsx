import { Button, Group, Modal, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

import { api } from '../api';
import { DialogButtons, DialogTitle, ErrorAlert } from '../components/ui';
import { t } from '../i18n';
import type { LiveBlockStore } from './sync';

/**
 * The teacher's emergency button on the class page: wipes the watched student's answer to one block, for a saved
 * state the exercise cannot work with any more. The student's page is told to reload (answerReset).
 */

interface AnswerResetValue {
  login: string;
  reset: (blockId: string) => Promise<void>;
}

const AnswerResetContext = createContext<AnswerResetValue | null>(null);

export function AnswerReset({
  lessonId,
  student,
  store,
  children,
}: {
  lessonId: number | null;
  /** No student: no buttons. */
  student: { id: number; login: string } | undefined;
  store: LiveBlockStore;
  children: ReactNode;
}) {
  const value = useMemo<AnswerResetValue | null>(
    () =>
      lessonId === null || !student
        ? null
        : {
            login: student.login,
            reset: async (blockId) => {
              await api.resetStudentBlockState(lessonId, student.id, blockId);
              store.remove(blockId);
            },
          },
    [lessonId, student, store],
  );
  return <AnswerResetContext.Provider value={value}>{children}</AnswerResetContext.Provider>;
}

/** Under an answer block; nothing outside <AnswerReset>. */
export function ResetAnswerButton({ blockId }: { blockId: string }) {
  const ctx = useContext(AnswerResetContext);
  // The student is fixed when the dialog opens: it says whose answer goes.
  const [target, setTarget] = useState<AnswerResetValue>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  if (!ctx) return null;

  const close = () => {
    setTarget(undefined);
    setError(undefined);
  };
  const confirm = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await target.reset(blockId);
      close();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Group justify="flex-end">
      <Button
        variant="subtle"
        color="red"
        size="compact-xs"
        leftSection={<IconTrash size={14} />}
        onClick={() => setTarget(ctx)}
      >
        {t('classPage.resetAnswer')}
      </Button>
      <Modal
        opened={target !== undefined}
        onClose={close}
        title={<DialogTitle>{t('classPage.resetAnswerTitle', { login: target?.login ?? '' })}</DialogTitle>}
        centered
      >
        <Text size="sm">{t('classPage.resetAnswerText', { login: target?.login ?? '' })}</Text>
        <ErrorAlert error={error} />
        <DialogButtons onCancel={close}>
          <Button color="red" loading={busy} onClick={() => void confirm()}>
            {t('classPage.resetAnswerConfirm')}
          </Button>
        </DialogButtons>
      </Modal>
    </Group>
  );
}
