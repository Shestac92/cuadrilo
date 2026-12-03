import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';

import { BASELINE_ID, type Migration, migrate } from '../../src/migrations';
import { untouchedShuffledStates } from '../../src/migrations/202612030900_untouched_shuffled_states';
import saved from '../fixtures/oldBlockStates.json';

const memory = () => new DatabaseSync(':memory:');
const applied = (db: DatabaseSync) =>
  (db.prepare('SELECT id FROM schema_migrations ORDER BY id').all() as unknown as { id: string }[]).map((r) => r.id);

describe('migrations', () => {
  it('the baseline is recorded once; the migrations run once, in the order of their ids', () => {
    const db = memory();
    const log: string[] = [];
    // Listed out of order on purpose: the ids decide.
    const list: Migration[] = [
      { id: '202601020000_b', name: 'b', up: () => log.push('b') },
      { id: '202601010000_a', name: 'a', up: () => log.push('a') },
    ];
    assert.equal(migrate(db, list), 2);
    assert.equal(migrate(db, list), 0);
    list.push({ id: '202601030000_c', name: 'c', up: () => log.push('c') });
    assert.equal(migrate(db, list), 1);
    assert.deepEqual(log, ['a', 'b', 'c']);
    assert.deepEqual(applied(db), ['202601010000_a', '202601020000_b', '202601030000_c', BASELINE_ID]);
  });

  it('run on a new database too: the baseline is db.ts, the rest is applied on top of it', () => {
    const db = memory();
    db.exec('CREATE TABLE t (n INTEGER)');
    const list: Migration[] = [{ id: '202601010000_a', name: 'a', up: (d) => d.exec('INSERT INTO t VALUES (1)') }];
    assert.equal(migrate(db, list), 1);
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM t').get() as { n: number }).n, 1);
  });

  it('one that was added with an older id than the applied ones still runs', () => {
    const db = memory();
    const late: Migration = { id: '202601050000_late', name: 'late', up: () => {} };
    migrate(db, [late]);
    const early: Migration = { id: '202601010000_early', name: 'early', up: () => {} };
    assert.equal(migrate(db, [early, late]), 1);
    assert.deepEqual(applied(db), ['202601010000_early', '202601050000_late', BASELINE_ID]);
  });

  it('a failed one is rolled back whole and the next start tries it again', () => {
    const db = memory();
    db.exec('CREATE TABLE t (n INTEGER)');
    let broken = true;
    const list: Migration[] = [
      {
        id: '202601010000_half',
        name: 'half',
        up: (d) => {
          d.exec('INSERT INTO t VALUES (1)');
          if (broken) throw new Error('boom');
        },
      },
    ];
    assert.throws(() => migrate(db, list), /Migration 202601010000_half \(half\) failed: boom/);
    assert.deepEqual(applied(db), [BASELINE_ID]);
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM t').get() as { n: number }).n, 0);
    broken = false;
    assert.equal(migrate(db, list), 1);
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM t').get() as { n: number }).n, 1);
  });

  it('refuse a database from a newer version', () => {
    const db = memory();
    migrate(db, [{ id: '202601010000_a', name: 'a', up: () => {} }]);
    assert.throws(() => migrate(db, []), /newer version[\s\S]*202601010000_a|202601010000_a[\s\S]*newer version/);
  });

  it('refuse duplicate ids', () => {
    const one: Migration = { id: '202601010000_a', name: 'a', up: () => {} };
    assert.throws(() => migrate(memory(), [one, one]), /unique/);
  });
});

describe('untouched states of shuffled exercises', () => {
  it('deletes the states without an answer and keeps the rest', () => {
    const db = memory();
    db.exec(`
      CREATE TABLE lessons (id INTEGER PRIMARY KEY, content TEXT);
      CREATE TABLE block_states (lesson_id INTEGER, user_id INTEGER, block_id TEXT, state TEXT);
    `);
    // Per block type: the state saved on opening, and one with an answer.
    const cases: Record<string, [untouched: object, answered: object]> = {
      'drag-gaps': [{ placed: [null, null] }, { placed: ['w0', null] }],
      match: [{ placed: [null] }, { placed: ['r0'] }],
      sort: [{ placed: {} }, { placed: { '0-0': 1 } }],
      'build-word': [
        { words: [{ placed: [null], result: null }] },
        {
          words: [
            { placed: [null], result: null },
            { placed: ['1-0'], result: null },
          ],
        },
      ],
      order: [{ states: [null, null] }, { states: [null, 'bad'] }],
      sequence: [{ state: null }, { state: 'ok' }],
    };
    const types = Object.keys(cases);
    // A type that is not shuffled is left alone, even without an answer.
    const blocks = [...types, 'gaps'].map((type) => ({ id: type, type }));
    const content = JSON.stringify({ chapters: [{ exercises: [{ blocks }] }] });
    db.prepare('INSERT INTO lessons VALUES (1, ?), (2, NULL)').run(content);
    const insert = db.prepare('INSERT INTO block_states VALUES (1, ?, ?, ?)');
    for (const [type, [untouched, answered]] of Object.entries(cases)) {
      insert.run(1, type, JSON.stringify(untouched));
      insert.run(2, type, JSON.stringify(answered));
    }
    insert.run(1, 'gaps', JSON.stringify({ values: [''], states: [null] }));
    insert.run(1, 'deleted-block', JSON.stringify({ placed: [null] }));

    migrate(db, [untouchedShuffledStates]);

    const left = db
      .prepare('SELECT user_id, block_id FROM block_states ORDER BY block_id, user_id')
      .all()
      .map((row) => `${row.block_id}:${row.user_id}`);
    assert.deepEqual(left, [...types.map((type) => `${type}:2`), 'deleted-block:1', 'gaps:1'].sort());
  });
});

/**
 * The states as version 0.2.0 saved them, taken from its database: `ana` only
 * opened the lesson, `ben` answered, `eva` has answers filled in by the former
 * "show solution" button.
 */
describe('untouched states of shuffled exercises: states saved by version 0.2.0', () => {
  it('removes only what the student who just opened the lesson has in shuffled exercises, and changes nothing', () => {
    const db = memory();
    db.exec(`
      CREATE TABLE lessons (id INTEGER PRIMARY KEY, content TEXT);
      CREATE TABLE block_states (lesson_id INTEGER, user_id TEXT, block_id TEXT, state TEXT);
    `);
    db.prepare('INSERT INTO lessons VALUES (1, ?)').run(
      JSON.stringify({ chapters: [{ exercises: [{ blocks: saved.blocks }] }] }),
    );
    const insert = db.prepare('INSERT INTO block_states VALUES (1, ?, ?, ?)');
    for (const row of saved.states) insert.run(row.student, row.blockId, JSON.stringify(row.state));
    const read = () =>
      new Map(
        db
          .prepare('SELECT user_id, block_id, state FROM block_states')
          .all()
          .map((row) => [`${row.user_id} ${row.block_id}`, row.state as string]),
      );
    const before = read();

    migrate(db, [untouchedShuffledStates]);

    const after = read();
    assert.deepEqual([...before.keys()].filter((key) => !after.has(key)).sort(), [
      'ana ex-build-word',
      'ana ex-dialogo-sequence',
      'ana ex-el-la-drag',
      'ana ex-orden-order',
      'ana ex-pares-match',
      'ana ex-sort',
    ]);
    for (const [key, state] of after) assert.equal(state, before.get(key), key);
  });
});
