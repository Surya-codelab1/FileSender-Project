import test from 'node:test';
import assert from 'node:assert';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import WebSocket from 'ws';

test('pairing: bad token, approval gate, signal relay', async t => {
  const server = spawn(process.execPath, ['server/server.js'], {env: {PORT: '5055'}});
  t.after(() => server.kill());
  await once(server.stdout, 'data');
  const open = async () => { const ws = new WebSocket('ws://localhost:5055/ws'); await once(ws, 'open'); return ws; };
  const next = async ws => JSON.parse((await once(ws, 'message'))[0]);
  const say = (ws, m) => ws.send(JSON.stringify(m));
  const host = await open(), guest = await open();
  say(host, {type: 'create', files: [{size: 10}]});
  const room = await next(host);
  say(guest, {type: 'join', id: room.id, token: 'wrong'});
  assert.equal((await next(guest)).type, 'error');
  const request = next(host);
  say(guest, {type: 'join', id: room.id, token: room.token});
  assert.equal((await next(guest)).type, 'pending');
  assert.equal((await request).type, 'request');
  const approved = next(guest);
  say(host, {type: 'approve'});
  assert.equal((await approved).type, 'approved');
  const relayed = next(guest);
  say(host, {type: 'signal', data: 'x'});
  assert.equal((await relayed).data, 'x');
  host.close(); guest.close();
});

test('with Turnstile on, a join without a token is refused', async t => {
  const server = spawn(process.execPath, ['server/server.js'], {env: {PORT: '5056', TURNSTILE_SECRET_KEY: 'x', VITE_TURNSTILE_SITE_KEY: 'y'}});
  t.after(() => server.kill());
  await once(server.stdout, 'data');
  const ws = new WebSocket('ws://localhost:5056/ws');
  await once(ws, 'open');
  ws.send(JSON.stringify({type: 'join', code: 'AAAAAAAA'}));
  assert.match(JSON.parse((await once(ws, 'message'))[0]).message, /Verification failed/);
  ws.close();
});

test('a second receiver is refused', async t => {
  const server = spawn(process.execPath, ['server/server.js'], {env: {PORT: '5057'}});
  t.after(() => server.kill());
  await once(server.stdout, 'data');
  const open = async () => { const ws = new WebSocket('ws://localhost:5057/ws'); await once(ws, 'open'); return ws; };
  const ask = async (ws, m) => { const reply = once(ws, 'message'); ws.send(JSON.stringify(m)); return JSON.parse((await reply)[0]); };
  const host = await open(), first = await open(), second = await open();
  const {code} = await ask(host, {type: 'create', files: [{size: 1}]});
  assert.equal((await ask(first, {type: 'join', code})).type, 'pending');
  assert.match((await ask(second, {type: 'join', code})).message, /already connected to another device/);
  for (const ws of [host, first, second]) ws.close();
});

test('a receiver that leaves before approval frees the seat', async t => {
  const server = spawn(process.execPath, ['server/server.js'], {env: {PORT: '5058'}});
  t.after(() => server.kill());
  await once(server.stdout, 'data');
  const open = async () => { const ws = new WebSocket('ws://localhost:5058/ws'); await once(ws, 'open'); return ws; };
  const next = async ws => JSON.parse((await once(ws, 'message'))[0]);
  const host = await open(), first = await open();
  host.send(JSON.stringify({type: 'create', files: [{size: 1}]}));
  const {code} = await next(host);
  first.send(JSON.stringify({type: 'join', code}));
  assert.equal((await next(host)).type, 'request');
  const left = next(host);
  first.close();
  assert.equal((await left).type, 'left');
  const second = await open(), reply = next(second);
  second.send(JSON.stringify({type: 'join', code}));
  assert.equal((await reply).type, 'pending');
  host.close(); second.close();
});
