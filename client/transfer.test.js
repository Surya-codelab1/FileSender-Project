import test from 'node:test';
import assert from 'node:assert';
import {inbox, sendFiles, receiveFiles} from './src/transfer.js';

test('a corrupted chunk is detected and the file is sent again', async () => {
  let damaged = false;
  const end = () => ({readyState: 'open', send(data) {
    const copy = typeof data === 'string' ? data : data.slice().buffer;
    if (typeof copy !== 'string' && !damaged) { new Uint8Array(copy)[4] ^= 1; damaged = true; }
    queueMicrotask(() => this.other.onmessage({data: copy}));
  }});
  const a = end(), b = end();
  a.other = b; b.other = a;
  const fromReceiver = inbox(a), fromSender = inbox(b);
  const sending = sendFiles(a, fromReceiver, [new File(['hello'], 'a.txt')], () => {});
  const list = JSON.parse(await fromSender());
  const [download] = await receiveFiles(b, fromSender, list, null, () => {});
  await sending;
  assert.equal(damaged, true);
  assert.equal(await (await fetch(download.url)).text(), 'hello');
  URL.revokeObjectURL(download.url);
});

test('two files arrive intact, with pause and resume', async () => {
  const end = () => ({readyState: 'open', send(data) {
    const copy = typeof data === 'string' ? data : data.slice().buffer;
    queueMicrotask(() => this.other.onmessage({data: copy}));
  }});
  const a = end(), b = end();
  a.other = b; b.other = a;
  const files = [new File([new Uint8Array(10 * 1024 * 1024).fill(7)], 'a.bin'), new File(['hello'], 'b.txt')];
  let paused = true, moved = 0;
  setTimeout(() => { assert.equal(moved, 0); paused = false; }, 250);
  const fromReceiver = inbox(a), fromSender = inbox(b);
  const sending = sendFiles(a, fromReceiver, files, n => (moved = n), () => paused);
  const list = JSON.parse(await fromSender());
  const downloads = await receiveFiles(b, fromSender, list, null, () => {});
  await sending;
  for (const [i, d] of downloads.entries()) {
    const got = Buffer.from(await (await fetch(d.url)).arrayBuffer());
    assert.ok(got.equals(Buffer.from(await files[i].arrayBuffer())));
    URL.revokeObjectURL(d.url);
  }
});
