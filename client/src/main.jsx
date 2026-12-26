import {createRoot} from 'react-dom/client';
import {useEffect, useRef, useState} from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {createPeer, inbox, sendFiles, receiveFiles, chooseTarget} from './transfer.js';
import {usePage, Nav, Hero, HowTo, Features, Faq, Page, Footer} from './site.jsx';
import {Dashboard} from './dashboard.jsx';
import {Gate, SITE_KEY} from './gate.jsx';
import {Anim} from './anim.jsx';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import {SendScreen, QrScreen, Incoming, Success} from './screens.jsx';
import {Icon, CodeInput, Status, State} from './extra.jsx';
import {createRelay} from './relay.js';
import {Countdown, Burst} from './fx.jsx';
import './styles.css';

const MAX = Number(import.meta.env.VITE_MAX_FILE_SIZE_GB || 3) * 1024 ** 3;
const size = n => { const i = n ? Math.min(3, Math.floor(Math.log(n) / Math.log(1024))) : 0; return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${['B', 'KB', 'MB', 'GB'][i]}`; };
const CHUNK_SIZE = Math.min(255, Math.max(16, Number(import.meta.env.VITE_CHUNK_SIZE_KB) || 64)) * 1024;
const total = files => files.reduce((s, f) => s + f.size, 0);

function Scanner({onFound, onError}) {
  const video = useRef();
  useEffect(() => {
    let stream, frame, timer, stopped = false;
    const canvas = document.createElement('canvas');
    const scan = () => {
      const v = video.current;
      if (v.videoWidth) {
        canvas.width = v.videoWidth; canvas.height = v.videoHeight;
        const g = canvas.getContext('2d', {willReadFrequently: true});
        g.drawImage(v, 0, 0);
        const hit = jsQR(g.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        if (hit?.data.startsWith(location.origin + '/#')) {
          v.pause(); v.parentElement.classList.add('found'); navigator.vibrate?.(80);
          timer = setTimeout(() => onFound(new URL(hit.data).hash), 500);
          return;
        }
      }
      frame = requestAnimationFrame(scan);
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}});
        if (stopped) return stream.getTracks().forEach(t => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        scan();
      } catch { if (!stopped) onError('Camera unavailable. Allow access (HTTPS required) or type the code.'); }
    })();
    return () => { stopped = true; cancelAnimationFrame(frame); clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, []);
  return <div className="scanner"><video ref={video} muted playsInline /><i /><b /></div>;
}

function App() {
  const [view, setView] = useState('home');
  const [files, setFiles] = useState([]);
  const [room, setRoom] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [request, setRequest] = useState('');
  const [offer, setOffer] = useState(null);
  const [progress, setProgress] = useState(null);
  const [downloads, setDownloads] = useState([]);
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [now, setNow] = useState(Date.now());
  const link = useRef({});
  const [burst, setBurst] = useState(false);
  const celebrate = () => { setBurst(true); setTimeout(() => setBurst(false), 2000); };
  const [network, setNetwork] = useState('');
  const [gate, setGate] = useState(null);
  const requestJoin = message => SITE_KEY ? setGate(message) : connect(message);
  const [paused, setPaused] = useState(false);
  const [peer, setPeer] = useState('');
  const pause = useRef({on: false, since: 0, total: 0});
  const applyPause = on => {
    const p = pause.current;
    if (p.on === on) return;
    if (on) p.since = Date.now(); else p.total += Date.now() - p.since;
    p.on = on; setPaused(on);
  };
  const togglePause = () => {
    const channel = link.current.channel, on = !pause.current.on;
    if (channel?.readyState !== 'open') return;
    channel.send(JSON.stringify({ctl: on ? 'pause' : 'resume'}));
    applyPause(on);
  };
  const control = ctl => applyPause(ctl === 'pause');
  const [page, setPage] = usePage();
  useEffect(() => { const n = page.split('/')[0]; document.title = n ? `${n[0].toUpperCase()}${n.slice(1)} | FileGram` : 'FileGram: move files between devices'; }, [page]);
  useEffect(() => { if (page) setScanning(false); }, [page]);
  const showApp = () => { history.replaceState(null, '', '/'); setPage(''); };

  const stop = () => { const l = link.current; clearTimeout(l.timer); link.current = {}; l.channel?.close(); l.pc?.close(); l.ws?.close(); };
  const reset = () => { link.current.dir?.discard?.(); stop(); downloads.forEach(d => URL.revokeObjectURL(d.url)); setView('home'); setFiles([]); setRoom(null); setStatus(''); setError(''); setRequest(''); setOffer(null); setProgress(null); setDownloads([]); setScanning(false); setGate(null); setPeer(''); setPaused(false); pause.current = {on: false, since: 0, total: 0}; showApp(); };

  const tracker = items => {
    const sizeTotal = total(items), meta = items.map(f => ({name: f.name, size: f.size}));
    const start = Date.now();
    return (bytes, name) => {
      const speed = bytes / Math.max(1, (Date.now() - start - pause.current.total) / 1000);
      setProgress({bytes, name, files: meta, speed, total: sizeTotal, left: Math.ceil((sizeTotal - bytes) / (speed || 1))});
    };
  };
  const fail = (l, e) => { if (link.current === l && !l.finished) { setError(e.message); setStatus(''); setOffer(null); stop(); } };
  // Wait for the on-screen counter to reach 100% before showing the success screen.
  const finish = l => { l.finished = true; setTimeout(() => { if (link.current === l) setView('done'); }, 1900); };

  function connect(first) {
    stop(); setError('');
    const l = link.current = {};
    const ws = l.ws = new WebSocket(import.meta.env.VITE_WS_URL || `${location.protocol.replace('http', 'ws')}//${location.host}/ws`);
    const say = m => ws.readyState === 1 && ws.send(JSON.stringify(m));
    const signal = data => say({type: 'signal', data});
    const open = () => l.channel?.readyState === 'open';
    ws.binaryType = 'arraybuffer';
    const useRelay = () => { if (link.current === l && !l.relay) say({type: 'relay'}); };
    const onControl = c => c === 'decline' ? fail(l, new Error('The receiver declined the files.')) : control(c);
    const runHost = (channel, max) => {
      const next = inbox(channel, onControl);
      return () => { setStatus('Device connected successfully. Waiting for the receiver to accept.'); sendFiles(channel, next, files, tracker(files), () => pause.current.on, Math.min(CHUNK_SIZE, max)).then(() => finish(l), e => l.channel === channel && fail(l, e)); };
    };
    const runGuest = async channel => {
      const next = inbox(channel, onControl);
      try { const list = JSON.parse(await next()); setOffer({list, next}); } catch (err) { if (l.channel === channel) fail(l, err); }
    };
    // A dropped path gets 30 seconds to recover. The sender renegotiates (ICE restart).
    let lost;
    const restart = async () => { l.pc.restartIce(); await l.pc.setLocalDescription(); signal({description: l.pc.localDescription}); };
    const watch = () => (l.pc.onconnectionstatechange = () => {
      const state = l.pc.connectionState;
      if (state === 'connected') { clearTimeout(lost); lost = null; setStatus('Device connected successfully.'); return; }
      if (state !== 'disconnected' && state !== 'failed') return;
      if (!open()) { if (state === 'failed') useRelay(); return; }
      setStatus('Connection interrupted. Reconnecting.');
      lost ||= setTimeout(() => fail(l, new Error('Could not reconnect. Start a new transfer.')), 30000);
      if (l.host) restart().catch(e => fail(l, e));
    });
    let chain = Promise.resolve();
    const handle = async m => {
      if (link.current !== l) return;
      if (m.type === 'created') { l.ice = m.ice; setRoom({...m, qr: await QRCode.toDataURL(`${location.origin}/#room=${m.id}&t=${m.token}`, {width: 440, margin: 2})}); setStatus('Waiting for receiving device…'); }
      if (m.type === 'request') { setStatus('Device detected. Waiting for approval…'); setRequest(m.device); setNetwork(m.network); }
      if (m.type === 'left') { setRequest(''); setPeer(''); setStatus('Receiver left. Waiting for receiving device…'); }
      if (m.type === 'pending') setPeer(m.from);
      if (m.type === 'pending') setStatus(`${m.count} file(s), ${size(m.total)}. Waiting for the sender to approve.`);
      if (m.type === 'start') {
        celebrate();
        l.host = true; l.pc = createPeer(l.ice, signal); watch();
        const channel = l.channel = l.pc.createDataChannel('files');
        const begin = runHost(channel, (l.pc.sctp?.maxMessageSize || 65540) - 4);
        channel.onopen = () => { clearTimeout(l.timer); begin(); };
        l.timer = setTimeout(useRelay, 10000);
        await l.pc.setLocalDescription(); signal({description: l.pc.localDescription});
      }
      if (m.type === 'approved') {
        celebrate(); setStatus('Connecting to sender…');
        l.pc = createPeer(m.ice, signal); watch();
        l.pc.ondatachannel = e => { clearTimeout(l.timer); l.channel = e.channel; runGuest(e.channel); };
        l.timer = setTimeout(useRelay, 10000);
      }
      if (m.type === 'relay') {
        clearTimeout(l.timer); clearTimeout(lost);
        setStatus('Direct path blocked. Using the encrypted relay…');
        const relay = await createRelay(ws), old = l.channel;
        l.relay = l.channel = relay;
        old?.close(); l.pc.onconnectionstatechange = null; l.pc.close();
        signal({key: relay.publicKey});
      }
      if (m.type === 'signal') {
        if (m.data.key) {
          await l.relay.accept(m.data.key);
          if (l.host) runHost(l.relay, 65536)(); else runGuest(l.relay);
        }
        else if (l.relay) return;
        else if (m.data.candidate) await l.pc.addIceCandidate(m.data.candidate);
        else { await l.pc.setRemoteDescription(m.data.description); if (m.data.description.type === 'offer') { await l.pc.setLocalDescription(); signal({description: l.pc.localDescription}); } }
      }
      if (m.type === 'closed') l.relay?.close();
      if ((m.type === 'closed' || m.type === 'error') && !open()) fail(l, new Error(m.reason || m.message));
    };
    ws.onopen = () => say(first);
    ws.onmessage = e => { if (typeof e.data !== 'string') return l.relay?.receive(e.data); chain = chain.then(() => handle(JSON.parse(e.data))).catch(err => fail(l, err)); };
    ws.onclose = () => { l.relay?.close(); if (!open()) fail(l, new Error('Can’t reach the FileGram server. Check the terminal for errors and try again.')); };
  }

  const connectCode = () => { setScanning(false); requestJoin({type: 'join', code}); if (!SITE_KEY) setStatus('Verifying code…'); };
  const join = hash => {
    const p = new URLSearchParams(hash.slice(1));
    setView('receive'); setScanning(false); history.replaceState(null, '', '/');
    requestJoin({type: 'join', id: p.get('room'), token: p.get('t')});
  };
  useEffect(() => { if (location.hash.includes('room=')) join(location.hash); return stop; }, []);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const add = list => {
    const picked = [...list], big = picked.filter(f => f.size > MAX);
    setError(big.length ? `Too large (limit ${size(MAX)}): ${big.map(f => f.name).join(', ')}` : '');
    setFiles(old => [...old, ...picked.filter(f => f.size <= MAX)]);
  };
  const accept = async () => {
    const l = link.current;
    try {
      let dir;
      try { dir = await chooseTarget(offer.list); } catch (e) { setError(e.message); return; }
      l.dir = dir; setStatus('Preparing transfer…');
      setOffer(null); setStatus('Receiving files');
      setDownloads(await receiveFiles(l.channel, offer.next, offer.list, dir, tracker(offer.list)));
      finish(l);
    } catch (e) { fail(l, e); }
  };
  const decline = () => { const l = link.current; l.channel.send('{"ctl":"decline"}'); setTimeout(() => { if (link.current === l) reset(); }, 300); };
  const left = room ? Math.max(0, Math.ceil((room.expiresAt - now) / 1000)) : 0;

  return <main>
    <Nav page={page} onHome={() => view === 'done' ? reset() : showApp()} onSend={() => { showApp(); if (view === 'home') setView('send'); }} />
    {page && <Page id={page} />}
    <div hidden={!!page}>
    {view === 'home' && <><Hero><div className="row"><button onClick={() => setView('send')}><Icon d="M12 19V5M6 11l6-6 6 6" />Send files</button><button className="ghost" onClick={() => setView('receive')}><Icon d="M12 5v14M6 13l6 6 6-6" />Receive files</button></div></Hero><HowTo /><Features /><Faq /></>}
    {error && <State icon="bad" tone="bad" title="Something went wrong"><p>{error}</p></State>}
    {view === 'send' && !room && <SendScreen files={files} max={MAX} onAdd={add} onRemove={i => setFiles(files.filter((_, j) => j !== i))} onClear={() => setFiles([])} onCreate={() => connect({type: 'create', files: files.map(f => ({size: f.size}))})} />}
    {view === 'send' && room && !progress && !request && !peer && !error && <QrScreen room={room} left={left} files={files} clock={<Countdown seconds={left} />} />}
    {view === 'send' && room && error && !progress && <div className="row"><button onClick={() => { setRoom(null); setPeer(''); setRequest(''); connect({type: 'create', files: files.map(f => ({size: f.size}))}); }}>Generate new QR code</button></div>}
    {view === 'send' && request && !progress && <State icon="device" step={1} title="Connection request">
      <p className="big">{request}</p><p>{network}</p><p>Approve only if this is your device.</p>
      <div className="row"><button className="yes" onClick={() => { link.current.ws.send('{"type":"approve"}'); setPeer(request); setRequest(''); }}>Approve</button><button className="danger" onClick={() => link.current.ws.send('{"type":"reject"}')}>Reject</button></div>
    </State>}
    {view === 'send' && peer && !request && !progress && !error && <State icon="ok" tone="good" step={2} title="Device paired!"><p className="big">{peer}</p><p>{status}</p></State>}
    {view === 'receive' && status && !progress && !offer && <State icon="wait" step={1} title={status.includes('approve') ? 'Request sent' : 'Connecting…'}><p className="big">{status}</p><p>Keep this page open.</p></State>}
    {view === 'receive' && !gate && !status && !progress && !offer && <section className="center">
      <h2>Enter Pairing Code</h2><p>Enter the 8-character code shown on the sender’s screen to connect your devices.</p>
      <CodeInput value={code} invalid={!!error} onChange={v => { setCode(v); setError(''); }} onSubmit={connectCode} />
      <button disabled={code.length !== 8} onClick={connectCode}>Connect Device</button>
      <p className="or">OR</p>
      {scanning ? <><Scanner onFound={join} onError={m => { setError(m); setScanning(false); }} /><button className="ghost" onClick={() => setScanning(false)}>Stop scanning</button></> : <button onClick={() => setScanning(true)}>Start scanning</button>}
    </section>}
    {gate && !page && <Gate onToken={captcha => { setGate(null); connect({...gate, captcha}); }} />}
    {offer && <Incoming files={offer.list} sender={peer} onAccept={accept} onDecline={decline} />}
    {view !== 'done' && progress && <Dashboard progress={progress} files={progress.files} paused={paused} failed={!!error} state={status} onPause={togglePause}
      devices={view === 'send' ? {sender: 'This device', receiver: peer || 'Other device'} : {sender: peer || 'Other device', receiver: 'This device'}} />}
    {view === 'done' && progress && <Success files={progress.files} received={downloads} onHome={reset} onAgain={() => { reset(); setView('send'); }} />}
    {status && !progress && view !== 'done' && (offer || (view === 'send' && !request && !peer)) && <Status text={status} />}
    {view !== 'home' && view !== 'done' && <p className="center"><button className="danger" onClick={reset}>Cancel</button></p>}
    </div>
    {burst && <Burst />}
    <Footer />
  </main>;
}
createRoot(document.getElementById('root')).render(<App />);
