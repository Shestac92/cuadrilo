import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { lang, t } from '../i18n';
import { useWatchedStore } from './sync';

/** One exercise of a lesson: number, the task ("Completa los huecos") and its elements. */
export function Exercise({
  number,
  title,
  titleEditor,
  itemId,
  actions,
  flash,
  tag,
  highlighted,
  children,
}: {
  number: number;
  title: string;
  /** The task as a field (the teacher edits it): instead of the title. */
  titleEditor?: ReactNode;
  /** A mark after the title (student: "Tarea" for homework exercises). */
  tag?: ReactNode;
  /** Outlined (teacher: chosen for a homework). */
  highlighted?: boolean;
  /** Exercise id: anchor for scrolling (data-item-id) and position tracking. */
  itemId?: string;
  /** Extra controls in the header (teacher: "show to the student"). */
  actions?: ReactNode;
  /** Briefly highlighted (the teacher showed it to the student). */
  flash?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`ex ${flash ? 'ex-flash' : ''} ${highlighted ? 'ex-highlighted' : ''}`} data-item-id={itemId}>
      <header className="ex-head">
        <span className="ex-number">{number}</span>
        {titleEditor || <h2 className="ex-title">{title}</h2>}
        {tag}
        {actions && <div className="ex-actions">{actions}</div>}
      </header>
      <div className="ex-body">{children}</div>
    </section>
  );
}

/**
 * Result of one answer (a gap, a pair, a sentence), checked as soon as it is
 * given: null — not answered or being edited; ok — correct and locked;
 * bad — wrong, still editable.
 */
export type ItemState = 'ok' | 'bad' | null;

export const CELEBRATIONS = [
  'confetti',
  'fireworks',
  'comic',
  'sparkles',
  'balloons',
  'glitter',
  'disco',
  'stamp',
  'cat',
  'plane',
  'pinata',
  'judges',
  'oscar',
  'news',
] as const;
export type CelebrationKind = (typeof CELEBRATIONS)[number];

/** The one played last on this page: the next element that is all correct gets another one. */
let lastCelebration: CelebrationKind | null = null;

const pickFrom = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

function pickCelebration(): CelebrationKind {
  lastCelebration = pickFrom(CELEBRATIONS.filter((kind) => kind !== lastCelebration));
  return lastCelebration;
}

/** Between min and max (decoration: positions, sizes, delays). */
const between = (min: number, max: number) => min + Math.random() * (max - min);

/** CSS custom properties for one piece (the animation itself is in exercises.css). */
const vars = (values: Record<string, string | number>) => values as CSSProperties;

const CONFETTI_PIECES = 24;
const SPARKS = 16;
const PINATA_CANDIES = 26;
const DECOR_COLORS = ['#2f6fed', '#f59f00', '#2f9e44', '#e64980', '#7048e8', '#1098ad', '#f03e3e'];

/**
 * Pure-CSS celebration over the element when all its answers are correct
 * (exercises.css): confetti, fireworks, a comic-book word, sparkles,
 * balloons, falling glitter, a disco ball, a teacher's stamp, a cat, a plane
 * with a banner, a piñata, a panel of judges, a golden statuette or a
 * newspaper, picked at random and never the same twice in a
 * row. Mounted once, plays once (also with the system's
 * reduced-motion setting). The student answering sees it when the element is
 * done; the teacher watching a student only when that student completes it
 * live, not for answers loaded with the page or on switching students.
 */
export function Celebration({ blockId, done }: { blockId: string; done: boolean }) {
  const watched = useWatchedStore();
  const [played, setPlayed] = useState(false);
  const before = useRef({ watched, done });
  useEffect(() => {
    const was = before.current;
    before.current = { watched, done };
    if (!watched) return;
    if (!done) setPlayed(false);
    else if (!was.done && was.watched === watched && watched.isLive(blockId)) setPlayed(true);
  }, [watched, done, blockId]);
  if (watched === undefined) return done ? <CelebrationShow /> : null;
  return done && played ? <CelebrationShow /> : null;
}

/** One celebration: a random one, or `only` (the gallery of client/celebrations). */
export function CelebrationShow({ only }: { only?: CelebrationKind }) {
  const [kind] = useState(() => only ?? pickCelebration());
  if (kind === 'fireworks') return <Fireworks />;
  if (kind === 'comic') return <ComicWord />;
  if (kind === 'sparkles') return <Sparkles />;
  if (kind === 'balloons') return <Balloons />;
  if (kind === 'glitter') return <Glitter />;
  if (kind === 'disco') return <DiscoBall />;
  if (kind === 'stamp') return <Stamp />;
  if (kind === 'cat') return <Cat />;
  if (kind === 'plane') return <Plane />;
  if (kind === 'pinata') return <Pinata />;
  if (kind === 'judges') return <Judges />;
  if (kind === 'oscar') return <Statuette />;
  if (kind === 'news') return <Newspaper />;
  return (
    <div className="ex-confetti" aria-hidden>
      {Array.from({ length: CONFETTI_PIECES }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical decorative pieces.
        <span key={i} />
      ))}
    </div>
  );
}

/** Three rockets rise and burst into two rings of sparks with a flash, one after another. */
function Fireworks() {
  const [shots] = useState(() =>
    [18, 50, 82].map((x, i) => {
      const color = pickFrom(DECOR_COLORS);
      return {
        x: x + between(-8, 8),
        height: between(120, 190),
        delay: i * 300 + between(0, 120),
        color,
        // The inner ring: another colour.
        color2: pickFrom(DECOR_COLORS.filter((c) => c !== color)),
      };
    }),
  );
  return (
    <div className="ex-celebrate ex-fireworks" aria-hidden>
      {shots.map((shot, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list made once.
          key={i}
          className="ex-firework"
          style={vars({
            '--x': `${shot.x}%`,
            '--h': `${shot.height}px`,
            '--delay': `${shot.delay}ms`,
            '--c': shot.color,
          })}
        >
          <span className="ex-rocket" />
          {Array.from({ length: SPARKS }, (_, s) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: identical decorative pieces.
            <span key={s} className="ex-spark" style={vars({ '--a': `${(360 / SPARKS) * s}deg` })} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** A comic-book "BOOM!" on a starburst; the letters pop in one by one. */
function ComicWord() {
  const [word] = useState(() => pickFrom(t('exercise.celebrationWords').split('|')));
  const [tilt] = useState(() => pickFrom([-8, -5, 5, 8]));
  return (
    <div className="ex-celebrate ex-comic" aria-hidden data-no-translate>
      <div className="ex-comic-pop" style={vars({ '--tilt': `${tilt}deg` })}>
        <div className="ex-comic-burst" />
        <div className="ex-comic-word">
          {Array.from(word).map((letter, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the letters of a fixed word.
            <span key={i} style={vars({ '--i': i })}>
              {letter}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Four-pointed stars twinkle all over the element. */
function Sparkles() {
  const [stars] = useState(() =>
    Array.from({ length: 16 }, (_, i) => ({
      x: (i / 16) * 100 + between(0, 6),
      y: between(5, 90),
      size: between(20, 38),
      delay: between(0, 700),
      color: pickFrom(['#fab005', '#f59f00', '#4dabf7', '#e64980', '#7048e8']),
    })),
  );
  return (
    <div className="ex-celebrate ex-sparkles" aria-hidden>
      {stars.map((star, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list made once.
          key={i}
          style={vars({
            '--x': `${star.x}%`,
            '--y': `${star.y}%`,
            '--s': `${star.size}px`,
            '--delay': `${star.delay}ms`,
            '--c': star.color,
          })}
        />
      ))}
    </div>
  );
}

/** Balloons float up from the bottom, swaying on their strings. */
function Balloons() {
  const [balloons] = useState(() =>
    Array.from({ length: 7 }, (_, i) => ({
      x: 8 + i * 14 + between(-4, 4),
      delay: between(0, 600),
      duration: between(2200, 3000),
      scale: between(0.8, 1.15),
      color: DECOR_COLORS[i % DECOR_COLORS.length],
    })),
  );
  return (
    <div className="ex-celebrate ex-balloons" aria-hidden>
      {balloons.map((balloon, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list made once.
          key={i}
          className="ex-balloon"
          style={vars({
            '--x': `${balloon.x}%`,
            '--delay': `${balloon.delay}ms`,
            '--duration': `${balloon.duration}ms`,
            '--scale': balloon.scale,
            '--c': balloon.color,
          })}
        >
          <span />
        </span>
      ))}
    </div>
  );
}

/** ✓ / ✗ next to an answer. */

/** Glitter rains down over the element, glinting as the flakes turn. */
function Glitter() {
  const [flakes] = useState(() =>
    Array.from({ length: 46 }, () => ({
      x: between(0, 100),
      delay: between(0, 900),
      duration: between(1600, 2600),
      size: between(5, 10),
      drift: between(-40, 40),
      spin: pickFrom([1, -1]) * between(2, 5),
      color: pickFrom(['#fcc419', '#fab005', '#dee2e6', '#f783ac', '#74c0fc', '#b197fc']),
    })),
  );
  return (
    <div className="ex-celebrate ex-glitter" aria-hidden>
      {flakes.map((flake, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list made once.
          key={i}
          style={vars({
            '--x': `${flake.x}%`,
            '--delay': `${flake.delay}ms`,
            '--duration': `${flake.duration}ms`,
            '--s': `${flake.size}px`,
            '--drift': `${flake.drift}px`,
            '--spin': `${flake.spin}turn`,
            '--c': flake.color,
          })}
        />
      ))}
    </div>
  );
}

const BEAM_COLORS = ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#da77f2', '#ff922b', '#3bc9db', '#f783ac'];

/**
 * A disco ball drops in over the element, which goes dim; the ball turns,
 * glints and sweeps coloured beams of light around, then it all fades.
 */
function DiscoBall() {
  const [beams] = useState(() =>
    BEAM_COLORS.map((color, i) => ({
      angle: -80 + (160 / (BEAM_COLORS.length - 1)) * i + between(-6, 6),
      swing: between(14, 30) * (i % 2 ? 1 : -1),
      duration: between(700, 1100),
      color,
    })),
  );
  return (
    <div className="ex-celebrate ex-disco" aria-hidden>
      <div className="ex-disco-beams">
        {beams.map((beam, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list made once.
            key={i}
            style={vars({
              '--a': `${beam.angle}deg`,
              '--swing': `${beam.swing}deg`,
              '--duration': `${beam.duration}ms`,
              '--c': beam.color,
            })}
          />
        ))}
      </div>
      <div className="ex-disco-ball">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

/** A teacher's ink stamp slams onto the element, splashing a little. */
function Stamp() {
  const [look] = useState(() => ({
    word: pickFrom(t('exercise.stampWords').split('|')),
    tilt: pickFrom([-14, -9, 8, 12]),
    color: pickFrom(['#e03131', '#2b8a3e', '#1c64d9']),
    drops: Array.from({ length: 10 }, (_, i) => ({
      angle: i * 36 + between(-12, 12),
      far: between(100, 150),
      size: between(5, 12),
    })),
  }));
  return (
    <div className="ex-celebrate ex-stamp" aria-hidden data-no-translate style={vars({ '--c': look.color })}>
      <div className="ex-stamp-mark" style={vars({ '--tilt': `${look.tilt}deg` })}>
        <div className="ex-stamp-stars">★ ★ ★</div>
        <div className="ex-stamp-word">{look.word}</div>
        <div className="ex-stamp-stars">★ ★ ★</div>
      </div>
      {look.drops.map((drop, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list made once.
          key={i}
          className="ex-stamp-drop"
          style={vars({ '--a': `${drop.angle}deg`, '--far': `${drop.far}px`, '--s': `${drop.size}px` })}
        />
      ))}
    </div>
  );
}

/** A cat peeks from the bottom edge, looks around, shows a paw with the thumb up, winks and hides. */
function Cat() {
  const [look] = useState(() => ({
    x: between(30, 70),
    color: pickFrom(['#f08c3a', '#868e96', '#343a40', '#c9925e']),
  }));
  return (
    <div className="ex-celebrate ex-cat" aria-hidden style={vars({ '--x': `${look.x}%`, '--c': look.color })}>
      <div className="ex-cat-body">
        <span className="ex-cat-ear ex-cat-ear-left" />
        <span className="ex-cat-ear ex-cat-ear-right" />
        <div className="ex-cat-head">
          <span className="ex-cat-eye ex-cat-eye-left" />
          <span className="ex-cat-eye ex-cat-eye-right" />
          <span className="ex-cat-muzzle" />
          <span className="ex-cat-nose" />
          <span className="ex-cat-whiskers ex-cat-whiskers-left" />
          <span className="ex-cat-whiskers ex-cat-whiskers-right" />
        </div>
        <span className="ex-cat-paw" />
        <span className="ex-cat-thumb-paw">
          <span className="ex-cat-thumb" />
        </span>
      </div>
    </div>
  );
}

/** A small plane crosses the element, pulling an advertising banner with a cheer. */
function Plane() {
  const [word] = useState(() => pickFrom(t('exercise.bannerWords').split('|')));
  return (
    <div className="ex-celebrate ex-plane" aria-hidden data-no-translate>
      <div className="ex-plane-rig">
        <div className="ex-plane-banner">{word}</div>
        <div className="ex-plane-rope" />
        <div className="ex-plane-craft">
          <span className="ex-plane-tail" />
          <span className="ex-plane-body" />
          <span className="ex-plane-wing" />
          <span className="ex-plane-prop" />
        </div>
      </div>
    </div>
  );
}

/** A star piñata comes down on a rope, takes two hits of a stick and bursts into sweets. */
function Pinata() {
  const [candies] = useState(() =>
    Array.from({ length: PINATA_CANDIES }, (_, i) => ({
      dx: between(-190, 190),
      up: between(10, 75),
      down: between(90, 150),
      spin: between(-600, 600),
      delay: between(0, 90),
      color: DECOR_COLORS[i % DECOR_COLORS.length],
    })),
  );
  return (
    <div className="ex-celebrate ex-pinata" aria-hidden>
      <div className="ex-pinata-hang">
        <span className="ex-pinata-rope" />
        <div className="ex-pinata-star">
          {[0, 72, 144, 216, 288].map((angle) => (
            <span key={angle} className="ex-pinata-cone" style={vars({ '--a': `${angle}deg` })} />
          ))}
          <span className="ex-pinata-ball" />
        </div>
      </div>
      <span className="ex-pinata-stick" />
      {candies.map((candy, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list made once.
          key={i}
          className="ex-pinata-candy"
          style={vars({
            '--dx': `${candy.dx}px`,
            '--up': `${candy.up}px`,
            '--down': `${candy.down}px`,
            '--spin': `${candy.spin}deg`,
            '--delay': `${candy.delay}ms`,
            '--c': candy.color,
          })}
        />
      ))}
    </div>
  );
}

/** Five judges behind a table raise their scores one by one; the last one hesitates, then gives a ten. */
function Judges() {
  const [judges] = useState(() => {
    const shirts = ['#2f6fed', '#2f9e44', '#7048e8', '#e8590c', '#c2255c'];
    const skins = ['#ffd8a8', '#e8b98a', '#c68642', '#ffe0bd', '#a86b3c'];
    return shirts.map((shirt, i) => ({
      shirt,
      skin: skins[i],
      score: i === 4 ? '10' : pickFrom([5.8, 5.9, 6, 6]).toLocaleString(lang),
      delay: i === 4 ? 2300 : 450 + i * 320,
    }));
  });
  return (
    <div className="ex-celebrate ex-judges" aria-hidden data-no-translate>
      <div className="ex-judges-panel">
        <div className="ex-judges-row">
          {judges.map((judge, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list made once.
              key={i}
              className="ex-judges-judge"
              style={vars({ '--c': judge.shirt, '--skin': judge.skin, '--delay': `${judge.delay}ms` })}
            >
              <div className="ex-judges-card">{judge.score}</div>
              <div className="ex-judges-head" />
              <div className="ex-judges-body" />
            </div>
          ))}
        </div>
        <div className="ex-judges-table" />
      </div>
    </div>
  );
}

/** The lights go down and a golden statuette rises between two spotlights, among camera flashes. */
function Statuette() {
  const [look] = useState(() => ({
    title: pickFrom(t('exercise.awardTitles').split('|')),
    flashes: Array.from({ length: 10 }, (_, i) => ({
      x: i * 10 + between(0, 8),
      y: between(8, 80),
      size: between(14, 28),
      delay: between(700, 2300),
    })),
  }));
  return (
    <div className="ex-celebrate ex-oscar" aria-hidden data-no-translate>
      <span className="ex-oscar-beam ex-oscar-beam-left" />
      <span className="ex-oscar-beam ex-oscar-beam-right" />
      <div className="ex-oscar-prize">
        <div className="ex-oscar-figure">
          <div className="ex-oscar-head" />
          <div className="ex-oscar-torso" />
          <div className="ex-oscar-legs" />
          <div className="ex-oscar-foot" />
        </div>
        <div className="ex-oscar-plaque">{look.title}</div>
      </div>
      {look.flashes.map((flash, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list made once.
          key={i}
          className="ex-oscar-flash"
          style={vars({
            '--x': `${flash.x}%`,
            '--y': `${flash.y}%`,
            '--s': `${flash.size}px`,
            '--delay': `${flash.delay}ms`,
          })}
        />
      ))}
    </div>
  );
}

/** A newspaper spins in, as in an old film, with the news on its front page. */
function Newspaper() {
  const [headline] = useState(() => pickFrom(t('exercise.newsHeadlines').split('|')));
  return (
    <div className="ex-celebrate ex-news" aria-hidden data-no-translate>
      <div className="ex-news-paper">
        <div className="ex-news-name">{t('exercise.newsName')}</div>
        <div className="ex-news-headline">{headline}</div>
        <div className="ex-news-columns">
          <div className="ex-news-text" />
          <div className="ex-news-photo">★</div>
          <div className="ex-news-text" />
        </div>
      </div>
    </div>
  );
}
