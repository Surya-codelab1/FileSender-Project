// Fallback when a network blocks the direct path: same interface as a DataChannel, carried
// over the WebSocket and encrypted with a key the two browsers agree on (ECDH + AES-GCM).
const EC = {name: 'ECDH', namedCurve: 'P-256'};
export async function createRelay(ws) {
  const pair = await crypto.subtle.generateKey(EC, false, ['deriveKey']);
  const publicKey = Array.from(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  let key, out = Promise.resolve(), incoming = Promise.resolve();
  const channel = {
    readyState: 'connecting', publicKey,
    send(data) {
      const text = typeof data === 'string', body = text ? new TextEncoder().encode(data) : data;
      const plain = new Uint8Array(body.length + 1);
      plain[0] = text ? 1 : 0; plain.set(body, 1);
      out = out.then(async () => {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const sealed = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, plain);
        if (ws.readyState === 1) ws.send(new Blob([iv, sealed]));
      }).catch(() => channel.close());
    },
    receive(buffer) {
      incoming = incoming.then(async () => {
        const plain = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: buffer.slice(0, 12)}, key, buffer.slice(12)));
        channel.onmessage?.({data: plain[0] ? new TextDecoder().decode(plain.subarray(1)) : plain.slice(1).buffer});
      }).catch(() => channel.close());
    },
    async accept(raw) {
      const theirs = await crypto.subtle.importKey('raw', new Uint8Array(raw), EC, false, []);
      key = await crypto.subtle.deriveKey({name: 'ECDH', public: theirs}, pair.privateKey, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
      channel.readyState = 'open';
    },
    close() { if (channel.readyState === 'closed') return; channel.readyState = 'closed'; incoming.then(() => channel.onclose?.()); },
  };
  return channel;
}
