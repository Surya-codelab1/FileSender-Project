import {createSHA256} from 'hash-wasm';
const CHUNK = 64 * 1024, WINDOW = 8 * 1024 * 1024, MEMORY_LIMIT = 500 * 1024 * 1024;

export function createPeer(ice, signal) {
  const pc = new RTCPeerConnection({iceServers: ice});
  pc.onicecandidate = e => e.candidate && signal({candidate: e.candidate});
  return pc;
}

// Turns channel messages into a queue that can be awaited in order.
export function inbox(channel, onControl) {
  const queue = [], waiting = [];
  let dead = null;
  channel.binaryType = 'arraybuffer';
  channel.onmessage = e => {
    // Pause and resume messages bypass the data queue so they act immediately.
    if (typeof e.data === 'string' && e.data.startsWith('{"ctl"')) return onControl?.(JSON.parse(e.data).ctl);
    waiting.length ? waiting.shift().resolve(e.data) : queue.push(e.data);
  };
  channel.onclose = () => { dead = new Error('Transfer stopped: the connection closed or was cancelled.'); waiting.splice(0).forEach(w => w.reject(dead)); };
  return () => queue.length ? Promise.resolve(queue.shift())
    : dead ? Promise.reject(dead) : new Promise((resolve, reject) => waiting.push({resolve, reject}));
}
const json = async next => JSON.parse(await next());

export async function sendFiles(channel, next, files, onProgress, isPaused = () => false, chunkSize = CHUNK) {
  channel.send(JSON.stringify(files.map(f => ({name: f.name, size: f.size}))));
  await json(next); // receiver accepted
  let done = 0;
  onProgress(0, files[0].name); // show the dashboard on the sender straight away
  for (const file of files) {
    for (let verified = false; !verified;) {
      const hash = await createSHA256();
      let sent = 0, written = 0, sequence = 0;
      const readAck = async () => { written = (await json(next)).written; onProgress(done + written, file.name); };
      while (sent < file.size) {
        while (isPaused() && channel.readyState === 'open') await new Promise(r => setTimeout(r, 100));
        const chunk = new Uint8Array(await file.slice(sent, sent + chunkSize).arrayBuffer());
        hash.update(chunk);
        // Each packet is a 4-byte sequence number followed by file data.
        const packet = new Uint8Array(4 + chunk.length);
        new DataView(packet.buffer).setUint32(0, sequence++);
        packet.set(chunk, 4);
        channel.send(packet);
        sent += chunk.length;
        // Backpressure: never run more than WINDOW bytes ahead of the receiver's disk.
        while (sent - written >= WINDOW) await readAck();
      }
      channel.send(JSON.stringify({hash: hash.digest()}));
      let reply;
      while ((reply = await json(next)).ok === undefined) onProgress(done + reply.written, file.name);
      if (!reply.ok && !reply.retry) throw new Error(`${file.name} failed the integrity check.`);
      verified = reply.ok;
    }
    done += file.size;
    onProgress(done, file.name);
  }
}

async function freeName(dir, name) {
  const clean = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '') || 'file';
  const dot = clean.lastIndexOf('.'), stem = dot > 0 ? clean.slice(0, dot) : clean, ext = dot > 0 ? clean.slice(dot) : '';
  for (let i = 0; ; i++) {
    const candidate = i ? `${stem} (${i})${ext}` : clean;
    try { await dir.getFileHandle(candidate); }
    catch (e) { if (e.name === 'NotFoundError') return candidate; if (e.name !== 'TypeMismatchError') throw e; }
  }
}

// Incoming files are streamed into private browser storage, so they stay off the heap
// until the person chooses Download or Save. Falls back to memory where unsupported.
export async function chooseTarget(files) {
  const need = files.reduce((s, f) => s + f.size, 0);
  try {
    const root = await navigator.storage.getDirectory();
    for await (const key of root.keys()) if (Date.now() - Number(key.split('-')[1]) > 864e5) await root.removeEntry(key, {recursive: true}).catch(() => {});
    const {quota, usage} = await navigator.storage.estimate();
    const name = `fg-${Date.now()}`, dir = await root.getDirectoryHandle(name, {create: true});
    const probe = await (await dir.getFileHandle('probe', {create: true})).createWritable();
    await probe.close(); await dir.removeEntry('probe');
    if (need < (quota - usage) * 0.9) { dir.discard = () => root.removeEntry(name, {recursive: true}).catch(() => {}); return dir; }
    await root.removeEntry(name);
  } catch {}
  if (need > MEMORY_LIMIT) throw new Error('This browser doesn’t have room for these files. Free up space, use Chrome or Edge on a computer, or send fewer files.');
  return null;
}

export async function receiveFiles(channel, next, files, dir, onProgress) {
  channel.send(JSON.stringify({accept: true}));
  const downloads = [];
  let done = 0;
  onProgress(0, files[0].name);
  for (const file of files) {
    for (let attempt = 1, verified = false; !verified; attempt++) {
      const hash = await createSHA256(), parts = [];
      const name = dir && await freeName(dir, file.name);
      const out = dir && await (await dir.getFileHandle(name, {create: true})).createWritable();
      const discard = async () => { if (out) { await out.abort().catch(() => {}); await dir.removeEntry(name).catch(() => {}); } };
      try {
        let written = 0, acked = 0, sequence = 0, batch = [], batched = 0, shownAt = 0;
        while (written < file.size) {
          const packet = await next();
          if (!(packet instanceof ArrayBuffer) || new DataView(packet).getUint32(0) !== sequence++) throw new Error('Data arrived out of order.');
          const data = new Uint8Array(packet, 4);
          if (written + data.length > file.size) throw new Error('Unexpected data received.');
          hash.update(data);
          written += data.length;
          if (Date.now() - shownAt > 100) { shownAt = Date.now(); onProgress(done + written, file.name); }
          if (out) {
            // Disk writes are batched: one write per 64 KB chunk is very slow.
            batch.push(data); batched += data.length;
            if (batched >= 4 * 1024 * 1024 || written === file.size) { await out.write(new Blob(batch)); batch = []; batched = 0; }
          } else parts.push(data);
          if (!batched && written - acked >= 1024 * 1024) { acked = written; channel.send(JSON.stringify({written})); onProgress(done + written, file.name); }
        }
        verified = (await json(next)).hash === hash.digest();
        if (verified) {
          if (out) await out.close();
          const blob = out ? await (await dir.getFileHandle(name)).getFile() : new Blob(parts);
          downloads.push({name: name || file.name, blob, url: URL.createObjectURL(blob)});
        } else await discard();
      } catch (e) { await discard(); throw e; }
      // A file that fails verification is sent again, up to three attempts in total.
      channel.send(JSON.stringify({ok: verified, retry: !verified && attempt < 3}));
      if (!verified && attempt >= 3) throw new Error(`${file.name} is corrupted and was not saved.`);
    }
    done += file.size;
    onProgress(done, file.name);
  }
  return downloads;
}
