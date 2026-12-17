import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';

/**
 * The notice for browsers too old for the app (the plain script in index.html): it goes by the user agent alone, so a
 * slow connection never shows it. The minimum versions are those of README "Supported browsers".
 */

const html = readFileSync(path.join(import.meta.dirname, '../index.html'), 'utf8');
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
const messages = { title: 'old', text: 'update', textIos: 'update iOS', yours: '{browser}' };

/** The texts the script adds to the page for this user agent; none: no notice. */
function noticeFor(userAgent: string): string[] {
  const texts: string[] = [];
  const element = () => ({ style: {}, setAttribute: () => {}, appendChild: () => {} });
  runInNewContext(script.replace('__BROWSER_MESSAGE__', JSON.stringify(messages)), {
    navigator: { userAgent },
    document: {
      getElementById: element,
      createElement: element,
      createTextNode: (text: string) => texts.push(text),
    },
  });
  return texts;
}

const chrome = (v: number) =>
  `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Safari/537.36`;
const firefox = (v: number) => `Mozilla/5.0 (X11; Linux x86_64; rv:${v}.0) Gecko/20100101 Firefox/${v}.0`;
const safari = (v: string) =>
  `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v} Safari/605.1.15`;
const iphone = (v: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS ${v} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148`;

describe('the notice for old browsers', () => {
  it('is shown below the minimum version and not from it', () => {
    for (const [old, fine] of [
      [chrome(110), chrome(111)],
      [firefox(113), firefox(114)],
      [safari('16.3'), safari('16.4')],
      [iphone('16_3'), iphone('16_4')],
    ]) {
      assert.notDeepEqual(noticeFor(old), [], old);
      assert.deepEqual(noticeFor(fine), [], fine);
    }
  });

  it('asks an iPhone to update iOS, and leaves an unknown browser alone', () => {
    assert.ok(noticeFor(iphone('15_7')).includes('update iOS'));
    assert.deepEqual(noticeFor('SomethingElse/1.0'), []);
  });

  it('is old JavaScript, which an old browser can read', () => {
    assert.doesNotMatch(script.replace(/\/\/.*$/gm, ''), /=>|`|\b(const|let)\b/);
  });
});
