import '@mantine/core/styles.css';
import { Button, Group, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

import { CELEBRATIONS, type CelebrationKind, CelebrationShow } from '../src/exercises/Exercise';
import { PlatformThemeProvider } from '../src/themes/PlatformThemeProvider';
import '../src/styles.css';
import '../src/exercises/exercises.css';

/** A new celebration does not type-check until it has a button here. */
const LABELS: Record<CelebrationKind, string> = {
  confetti: 'Confetti',
  fireworks: 'Fireworks',
  comic: 'Comic word',
  sparkles: 'Sparkles',
  balloons: 'Balloons',
  glitter: 'Glitter',
  disco: 'Disco ball',
  stamp: 'Stamp',
  cat: 'Cat',
  plane: 'Plane',
  pinata: 'Piñata',
  judges: 'Judges',
  oscar: 'Statuette',
  news: 'Newspaper',
};

function Gallery() {
  // `n` mounts the celebration anew on every click: it plays once per mount.
  const [run, setRun] = useState<{ kind: CelebrationKind; n: number }>();
  const { setColorScheme } = useMantineColorScheme();
  const dark = useComputedColorScheme() === 'dark';

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: 16 }}>
      <Group gap={6} mb="md">
        {CELEBRATIONS.map((kind) => (
          <Button
            key={kind}
            size="xs"
            variant={run?.kind === kind ? 'filled' : 'light'}
            onClick={() => setRun((r) => ({ kind, n: (r?.n ?? 0) + 1 }))}
          >
            {LABELS[kind]}
          </Button>
        ))}
        <Button size="xs" variant="default" onClick={() => setColorScheme(dark ? 'light' : 'dark')}>
          {dark ? 'Light theme' : 'Dark theme'}
        </Button>
      </Group>
      {/* A made-up exercise for the celebration to play over. */}
      <div className="ex-interactive card-edge" style={{ padding: 20, borderRadius: 12, lineHeight: 2.6 }}>
        <h3 style={{ margin: 0 }}>Complete with “a” or “an”.</h3>
        <p>There is a table, a clock and a big window in my kitchen.</p>
        <p>My brother has a car and a motorbike.</p>
        <p>I have a dog and a cat.</p>
        <p>There is an old tree and a fountain in the park.</p>
        <p>I would like a coffee and an orange juice.</p>
        {run && <CelebrationShow key={run.n} only={run.kind} />}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <PlatformThemeProvider>
    <Gallery />
  </PlatformThemeProvider>,
);
