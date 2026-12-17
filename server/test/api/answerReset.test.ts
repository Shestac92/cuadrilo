import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Client, lastEvent, type RecordingSocket, signIn, startServer, type TestServer, until } from '../helpers';

/** The teacher's emergency reset of one student's answer to a block. */
describe('answer reset', () => {
  let server: TestServer;
  let teacher: Client;
  let ana: Client;
  let ben: Client;
  let anaSocket: RecordingSocket;
  const BLOCK = 'ex-cocina-essay';
  const url = () => `/api/lessons/${server.lessonId}`;
  const save = (client: Client, text: string) => client.call('PUT', `${url()}/states/${BLOCK}`, { state: { text } });
  const reset = (client: Client, blockId = BLOCK) =>
    client.call('DELETE', `${url()}/students/${server.users.ana}/states/${blockId}`);
  const own = async (client: Client) =>
    (await client.call('GET', `${url()}/states`)).body as Record<string, { state: unknown }>;

  before(async () => {
    server = await startServer();
    teacher = await signIn(server, 'teacher');
    ana = await signIn(server, 'ana');
    ben = await signIn(server, 'ben');
    await teacher.call('PUT', `${url()}/access`, { studentIds: [server.users.ana, server.users.ben] });
    anaSocket = await ana.connect();
  });
  after(() => {
    teacher.close();
    ana.close();
    ben.close();
    return server.stop();
  });

  it('only the teacher resets, and only answer blocks', async () => {
    assert.equal((await reset(ana)).status, 403);
    assert.equal((await reset(teacher, 'no-such-block')).status, 404);
  });

  it('deletes that student’s answer with its highlights, keeps the comment and tells the student', async () => {
    await save(ana, 'Hola');
    await save(ben, 'Adiós');
    const marks = `${url()}/students/${server.users.ana}`;
    await teacher.call('POST', `${marks}/highlights/${BLOCK}`, {
      paint: { start: 0, end: 4, quote: 'Hola', color: 'red' },
    });
    await teacher.call('PUT', `${marks}/comments/${BLOCK}`, { text: 'Mira.' });

    assert.equal((await reset(teacher)).status, 204);

    assert.equal((await own(ana))[BLOCK], undefined);
    assert.deepEqual((await own(ben))[BLOCK].state, { text: 'Adiós' });
    assert.deepEqual((await ana.call('GET', `${url()}/highlights`)).body, {});
    assert.deepEqual((await ana.call('GET', `${url()}/comments`)).body, { [BLOCK]: 'Mira.' });
    await until(() => !!lastEvent(anaSocket, 'answerReset'));
    assert.deepEqual(lastEvent(anaSocket, 'answerReset'), {
      lessonId: server.lessonId,
      studentId: server.users.ana,
      blockId: BLOCK,
    });
  });
});
