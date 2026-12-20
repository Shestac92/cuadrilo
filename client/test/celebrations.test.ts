import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CELEBRATIONS, CelebrationShow } from '../src/exercises/Exercise';

/**
 * The celebrations are decoration drawn over the lesson: each one renders, takes no clicks, is seen above the word
 * bank, and its CSS names are its own (an animation's class once matched the interface's and moved it).
 */

const src = path.join(import.meta.dirname, '../src');
const css = readFileSync(path.join(src, 'exercises/exercises.css'), 'utf8');

// The celebrations' part of exercises.css: from its heading to the next one.
const from = css.indexOf('/* ----- celebration ');
const to = css.indexOf('\n/* ----- ', from + 1);
const section = css.slice(from, to);
const rest = css.slice(0, from) + css.slice(to);

const markup = CELEBRATIONS.map((kind) => [kind, renderToStaticMarkup(createElement(CelebrationShow, { only: kind }))]);
const classesOf = (html: string) => [...html.matchAll(/class="([^"]*)"/g)].flatMap(([, value]) => value.split(/\s+/));

/** A class or keyframe name as a whole word. */
const mentions = (text: string, name: string) => new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(text);

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
  );

/** The z-index of the first rule whose selectors include `selector`. */
function zIndexOf(selector: string): number {
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const names = selectors.replace(/\/\*[\s\S]*?\*\//g, '').split(',');
    const value = /z-index:\s*(\d+)/.exec(body);
    if (value && names.some((name) => name.trim() === selector)) return Number(value[1]);
  }
  throw new Error(`no z-index for ${selector}`);
}

describe('celebrations', () => {
  it('every one renders its own decoration, hidden from screen readers', () => {
    assert.equal(new Set(markup.map(([, html]) => classesOf(html).join())).size, CELEBRATIONS.length);
    for (const [kind, html] of markup) assert.match(html, /^<div class="ex-[^"]*"[^>]*aria-hidden="true"/, kind);
  });

  it('use class names that are theirs alone', () => {
    const classes = new Set(markup.flatMap(([, html]) => classesOf(html)));
    const others = filesUnder(src)
      .filter((file) => !/Exercise\.tsx$|exercises\.css$/.test(file))
      .map((file) => [path.relative(src, file), readFileSync(file, 'utf8')]);
    for (const name of classes) {
      assert.ok(name.startsWith('ex-'), `${name}: a celebration's class starts with "ex-"`);
      assert.ok(!mentions(rest, name), `${name} is also styled outside the celebrations in exercises.css`);
      for (const [file, text] of others) assert.ok(!mentions(text, name), `${name} is also used in ${file}`);
    }
  });

  it('style nothing but their own elements', () => {
    const rules = section.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
    for (const [, selectors] of rules.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
      // A comma inside :not() or :nth-child() does not occur: every part is a selector of its own.
      for (const selector of selectors.split(',')) assert.match(selector.trim(), /^\.ex-/, selector.trim());
    }
  });

  it('have keyframes no other stylesheet declares again', () => {
    const names = filesUnder(src)
      .filter((file) => file.endsWith('.css'))
      .flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/@keyframes\s+([\w-]+)/g)].map(([, name]) => name));
    assert.deepEqual(
      names.filter((name, i) => names.indexOf(name) !== i),
      [],
    );
  });

  // The star bursts and the stick and the sweets fade: the rope was the one thing left hanging over the exercise.
  it('leave no piñata rope behind', () => {
    assert.match(section, /\.ex-pinata-rope \{[^}]*animation: ex-pinata-rope [^}]*forwards/);
    assert.match(section, /@keyframes ex-pinata-rope \{[\s\S]*?100% \{\s*opacity: 0;/);
  });

  it('are drawn above the word bank and take no clicks', () => {
    const bank = zIndexOf('.ex-drag-gaps .word-bank');
    for (const selector of ['.ex-confetti', '.ex-celebrate']) {
      assert.ok(zIndexOf(selector) > bank, `${selector} is under the word bank`);
      assert.match(section, new RegExp(`\\${selector} \\{[^}]*pointer-events: none`), selector);
    }
  });
});
