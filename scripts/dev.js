// Starts the server and Vite together on Windows, macOS and Linux.
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
const children = [
  [...(existsSync('.env') ? ['--env-file=.env'] : []), '--watch', 'server/server.js'],
  ['node_modules/vite/bin/vite.js'],
].map(args => spawn(process.execPath, args, {stdio: 'inherit'}));
const stop = code => { children.forEach(c => c.kill()); process.exit(code); };
children.forEach(c => c.on('exit', code => stop(code ?? 0)));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => stop(0));
