import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Client, emitAck, type RecordingSocket, signIn, startServer, type TestServer, wait } from '../helpers';

/**
 * Watching a student's answers outside a class (the review of a homework): the teacher's page says `watch`, and the
 * student's saved answers of that lesson come as `answer` events, for that student only, until `unwatch`.
 */
describe('watching answers (the review of a homework)', () => {
  let server: TestServer;
  let teacher: Client;
  let ana: Client;
  let ben: Client;
  let watcher: RecordingSocket;
  let studentSocket: RecordingSocket;

  const answers = (socket: RecordingSocket) =>
    socket.events
      .filter((e) => e.name === 'answer')
      .map((e) => e.data as { lessonId: number; studentId: number; blockId: string; state: unknown });
  const save = (client: Client, blockId: string, value: string, lessonId = server.lessonId) =>
    client.call('PUT', `/api/lessons/${lessonId}/states/${blockId}`, { state: { values: [value] } });
  const settle = () => wait(250);

  before(async () => {
    server = await startServer();
    teacher = await signIn(server, 'teacher');
    ana = await signIn(server, 'ana');
    ben = await signIn(server, 'ben');
    await teacher.call('PUT', `/api/lessons/${server.lessonId}/access`, {
      studentIds: [server.users.ana, server.users.ben],
    });
    watcher = await teacher.connect();
    studentSocket = await ana.connect();
  });
  after(async () => {
    for (const client of [teacher, ana, ben]) client.close();
    await server.stop();
  });

  it('nothing comes before watching, with no class on', async () => {
    await save(ana, 'ex-un-una-gaps', 'a');
    await settle();
    assert.equal(answers(watcher).length, 0);
  });

  it('a watched student’s answers come, with the lesson, as they are saved', async () => {
    assert.equal(await emitAck(watcher, 'watch', { lessonId: server.lessonId, studentId: server.users.ana }), true);
    await save(ana, 'ex-un-una-gaps', 'b');
    await until(() => answers(watcher).length === 1);
    assert.deepEqual(answers(watcher)[0], {
      lessonId: server.lessonId,
      studentId: server.users.ana,
      blockId: 'ex-un-una-gaps',
      state: { values: ['b'] },
    });
  });

  it('another student’s answers do not come', async () => {
    await save(ben, 'ex-un-una-gaps', 'x');
    await settle();
    assert.equal(answers(watcher).length, 1);
  });

  it('watching another student replaces the first one', async () => {
    assert.equal(await emitAck(watcher, 'watch', { lessonId: server.lessonId, studentId: server.users.ben }), true);
    await save(ana, 'ex-un-una-gaps', 'c');
    await save(ben, 'ex-un-una-gaps', 'y');
    await until(() => answers(watcher).length === 2);
    await settle();
    assert.deepEqual(
      answers(watcher).map((a) => a.studentId),
      [server.users.ana, server.users.ben],
      'ana’s new answer did not come, ben’s did',
    );
  });

  it('unwatch ends it', async () => {
    watcher.emit('unwatch');
    await settle();
    await save(ben, 'ex-un-una-gaps', 'z');
    await settle();
    assert.equal(answers(watcher).length, 2);
  });

  it('a socket that is closed is not watching any more (and a new one has to ask again)', async () => {
    const closing = await teacher.connect();
    assert.equal(await emitAck(closing, 'watch', { lessonId: server.lessonId, studentId: server.users.ana }), true);
    closing.close();
    const fresh = await teacher.connect();
    await save(ana, 'ex-un-una-gaps', 'd');
    await settle();
    assert.equal(answers(fresh).length, 0, 'a new socket has not asked');
    assert.equal(answers(closing).length, 0);
    fresh.close();
  });

  it('only a teacher may watch, and only an existing student in an existing lesson', async () => {
    const answered = answers(studentSocket).length;
    studentSocket.emit('watch', { lessonId: server.lessonId, studentId: server.users.ana });
    await save(ana, 'ex-un-una-gaps', 'e');
    await settle();
    assert.equal(
      answers(studentSocket).length,
      answered,
      'a student gets nothing: not even their own answers, through watch',
    );

    const bad = [
      { lessonId: 999999, studentId: server.users.ana },
      { lessonId: server.lessonId, studentId: server.users.teacher },
      { lessonId: server.lessonId, studentId: 999999 },
      { lessonId: 'x', studentId: server.users.ana },
      {},
      null,
    ];
    for (const payload of bad) {
      assert.equal(await emitAck(watcher, 'watch', payload), false, JSON.stringify(payload));
    }
  });

  it('a class on the same lesson and a watch give the teacher one event, not two', async () => {
    assert.equal(await emitAck(watcher, 'watch', { lessonId: server.lessonId, studentId: server.users.ana }), true);
    const started = await teacher.call('POST', '/api/classes', {
      lessonId: server.lessonId,
      studentId: server.users.ana,
    });
    assert.equal(started.status, 201);
    const before = answers(watcher).length;
    await save(ana, 'ex-un-una-gaps', 'f');
    await until(() => answers(watcher).length > before);
    await settle();
    assert.equal(answers(watcher).length, before + 1);
    await teacher.call('POST', `/api/classes/${started.body.id}/end`);
  });

  async function until(condition: () => boolean, ms = 3000) {
    const end = Date.now() + ms;
    while (!condition()) {
      if (Date.now() > end) throw new Error('timeout');
      await wait(20);
    }
  }
});
