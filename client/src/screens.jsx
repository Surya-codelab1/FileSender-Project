import {Icon} from './extra.jsx';
import {useState} from 'react';
import {Anim} from './anim.jsx';

const size = n => { const i = n ? Math.min(3, Math.floor(Math.log(n) / Math.log(1024))) : 0; return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${['B', 'KB', 'MB', 'GB'][i]}`; };
const ext = name => name.includes('.') ? name.split('.').pop().toLowerCase() : 'file';
const sum = files => files.reduce((s, f) => s + f.size, 0);

const Files = ({files, onRemove, children}) => <ul className="files">{files.map((f, i) => <li key={i}>
  <b><Icon d="M7 3h7l5 5v13H7zM14 3v5h5" /></b><span>{f.name}<small>{ext(f.name).toUpperCase()} · {size(f.size)}</small></span>
  {onRemove && <button className="danger" aria-label={`Remove ${f.name}`} onClick={() => onRemove(i)}><Icon d="M6 6l12 12M18 6L6 18" /></button>}{children?.(f, i)}
</li>)}</ul>;

export function SendScreen({files, max, onAdd, onRemove, onClear, onCreate}) {
  const [over, setOver] = useState(false);
  const picked = files.length > 0;
  const drop = <label className={`drop${over ? ' over' : ''}${picked ? ' small' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); onAdd(e.dataTransfer.files); }}>
    {!picked && <Anim name="upload" size={120} />}
    <strong>{picked ? '+ Add more files' : 'Drop your files here'}</strong><span>{picked ? 'Drag them into this box or browse' : 'or browse your device'}</span>
    <span className="browse">Browse files</span>{!picked && <small>Any file type, up to {size(max)} each</small>}
    <input type="file" multiple className="sr" onChange={e => { onAdd(e.target.files); e.target.value = ''; }} />
  </label>;
  return <section className="screen">
    <ol className="track">{['Choose files', 'Create QR code', 'Connect'].map((t, i) => <li key={t} className={i === (picked ? 1 : 0) ? 'on' : ''}>{i + 1}. {t}</li>)}</ol>
    <h2>Send files to another device</h2>
    {!picked ? <><p>Choose your files, connect another device and transfer them in seconds.</p>{drop}</> : <>
      <div className="ready" role="status">
        <p><strong>{files.length} file(s) ready</strong> · {size(sum(files))}</p><p>Next step: press the button below.</p>
        <button className="go" onClick={onCreate}>Create QR Code</button>
      </div>
      <Files files={files} onRemove={onRemove} />{drop}
      <div className="row"><button className="ghost" onClick={onClear}>Clear All</button></div></>}
  </section>;
}

export function QrScreen({room, files, clock}) {
  const [copied, setCopied] = useState('');
  const copy = () => navigator.clipboard?.writeText(room.code).then(() => setCopied('Copied'), () => setCopied('Copy failed, type it instead'));
  return <section className="screen wide">
    <h2>Connect Your Devices</h2><p>Scan with your phone, or enter the code.</p>
    <p className="pick">Follow <mark>any ONE</mark> of the two methods below. You don’t need both.</p>
    <div className="pair">
      <div className="center">
        <div className="qrframe"><div><img className="qr" src={room.qr} alt="Pairing QR code" /></div></div>
        <code>{room.code}</code><button className="ghost" onClick={copy}>{copied || 'Copy Code'}</button>
        {clock}
      </div>
      <div>
        <article><span className="tag">OPTION A · fastest</span><h3>Scan with your camera</h3><ol><li>Open your phone camera or Google Lens.</li><li>Point it at the QR code.</li><li>Tap the FileGram link that appears.</li><li>FileGram opens on your receiving device.</li></ol></article>
        <p className="or">OR</p>
        <article><span className="tag">OPTION B · no camera needed</span><h3>Enter pairing code</h3><ol><li>Open FileGram on the receiving device.</li><li>Tap “Receive files”.</li><li>Enter the 8-character code.</li><li>Tap Connect Device.</li></ol></article>
        </div>
    </div>
    <div className="facts">{[[files.length, 'file(s) ready'], [size(sum(files)), 'total size'], ['1', 'receiver only'], ['Keep open', 'until it finishes']].map(([a, b]) => <p key={b}><strong>{a}</strong>{b}</p>)}</div>
  </section>;
}

export function Incoming({files, sender, onAccept, onDecline}) {
  const [sure, setSure] = useState(false);
  return <section className="screen">
    <h2>Incoming file transfer</h2><p>A device wants to share files with you. Review the details before accepting.</p>
    <p className="pill">From: {sender || 'Unknown device'}</p>
    <Files files={files} /><p><strong>{files.length}</strong> file(s) · total <strong>{size(sum(files))}</strong></p>
    {sure ? <><p>Decline these files? This ends the session.</p><div className="row"><button className="danger" onClick={onDecline}>Yes, decline</button><button className="ghost" onClick={() => setSure(false)}>Go back</button></div></>
      : <div className="row"><button onClick={onAccept}>Accept &amp; Receive</button><button className="danger" onClick={() => setSure(true)}>Decline</button></div>}
  </section>;
}

export function Success({files, received, onAgain, onHome}) {
  const [note, setNote] = useState('');
  const canSave = !!window.showSaveFilePicker;
  const save = async d => {
    try {
      const handle = await window.showSaveFilePicker({suggestedName: d.name});
      setNote(`Saving ${d.name}…`);
      await d.blob.stream().pipeTo(await handle.createWritable());
      setNote(`${d.name} saved.`);
    } catch (e) { if (e.name !== 'AbortError') setNote(`Couldn’t save ${d.name}. Try Download instead.`); }
  };
  const download = d => { Object.assign(document.createElement('a'), {href: d.url, download: d.name}).click(); setNote(`Download started: ${d.name}`); };
  return <section className="screen center">
    <Anim name="success" loop={false} size={180} />
    <h2>{received.length ? 'Your Files Have Arrived' : 'Your files were delivered!'}</h2><p>Your transfer is complete. {received.length ? 'Your files are ready.' : 'They are ready on the receiving device.'}</p>
    <p><strong>{files.length}</strong> file(s) · <strong>{size(sum(files))}</strong> · integrity verified</p>
    {received.length > 0 && <><Files files={received.map(d => ({name: d.name, size: d.blob.size}))}>{(_, i) => <>
      <button onClick={() => download(received[i])}>Download</button>{canSave && <button className="ghost" onClick={() => save(received[i])}>Save to Device</button>}</>}</Files>
      {received.length > 1 && <button className="ghost" onClick={() => received.forEach((d, i) => setTimeout(() => download(d), i * 400))}>Download All (separate files)</button>}
      {!canSave && <p>This browser can’t let you pick a folder, so use Download. Files go to your usual downloads location.</p>}</>}
    <p role="status">{note}</p>
    <div className="row"><button onClick={onAgain}>Transfer another set of files</button><button className="ghost" onClick={onHome}>Back to Home</button></div>
  </section>;
}
