import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ActionIcon, Tooltip } from '@mantine/core';
import { IconCheck, IconGripVertical } from '@tabler/icons-react';
import { useState } from 'react';
import { t } from '../i18n';
import { Celebration } from './Exercise';
import { fitSequenceState, type SequenceState } from './savedState';
import { useBlockState } from './sync';
import { normalize, seededRandom, shuffle } from './text';
import { useViewMode } from './viewMode';

/**
 * Whole sentences or lines of a dialogue to put in order. `items` are given in
 * the right order and shuffled for the student, who drags them and checks the
 * order with the button: right locks green, wrong turns red until moved again.
 */
export function SequenceBlock({ id, items }: { id: string; items: string[] }) {
  const rightOrder = items.map((_, index) => String(index));
  // Two equal lines are interchangeable.
  const sameText = (a: string[], b: string[]) =>
    a.every((index, i) => normalize(items[Number(index)]) === normalize(items[Number(b[i])]));

  const [initial] = useState<SequenceState>(() => ({
    order: shuffle(rightOrder, sameText, seededRandom(id)),
    state: null,
  }));
  const [saved, setState, readOnly] = useBlockState<SequenceState>(id, () => initial);
  // The saved state may be of the exercise as it was before an edit.
  const fit = (s: SequenceState) => fitSequenceState(s, initial);
  const { order, state } = fit(saved);
  const locked = readOnly || state === 'ok';
  const teacherView = useViewMode() === 'teacher';
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    // A moved line unchecks the order again.
    setState((old) => {
      const s = fit(old);
      return {
        order: arrayMove(s.order, s.order.indexOf(String(active.id)), s.order.indexOf(String(over.id))),
        state: null,
      };
    });
  };

  return (
    <div className="ex-sequence ex-interactive">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy} disabled={locked}>
          <ol className={`sequence-list ${state ?? ''}`}>
            {order.map((index) => (
              <SequenceItem
                key={index}
                id={index}
                text={items[Number(index)]}
                locked={locked}
                // The teacher's view: the student's order (the starting one until they move), each line with its right number.
                rightNumber={teacherView ? Number(index) + 1 : undefined}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <div className="ex-check">
        {!locked && (
          <Tooltip label={t('exercise.check')}>
            <ActionIcon
              variant="filled"
              color={state === 'bad' ? 'red' : undefined}
              size="lg"
              radius="xl"
              aria-label={t('exercise.checkOrder')}
              onClick={() =>
                setState((old) => {
                  const s = fit(old);
                  return { ...s, state: sameText(s.order, rightOrder) ? 'ok' : 'bad' };
                })
              }
            >
              <IconCheck size={18} />
            </ActionIcon>
          </Tooltip>
        )}
      </div>
      <Celebration blockId={id} done={state === 'ok'} />
    </div>
  );
}

function SequenceItem({
  id,
  text,
  locked,
  rightNumber,
}: {
  id: string;
  text: string;
  locked: boolean;
  /** The teacher's view: the line's place in the right order. */
  rightNumber?: number;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={`sequence-item ${isDragging ? 'dragging' : ''} ${locked ? 'locked' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {!locked && <IconGripVertical size={16} className="sequence-grip" aria-hidden />}
      <span>{text}</span>
      {rightNumber !== undefined && (
        <span className="sequence-key" title={t('viewMode.rightPlace')}>
          {rightNumber}
        </span>
      )}
    </li>
  );
}
