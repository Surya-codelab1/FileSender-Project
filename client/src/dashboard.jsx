import {useEffect, useState} from 'react';
import {Art} from './extra.jsx';

// Counts up towards the bytes really transferred (never past them), so quick transfers stay visible.
function useCounting(target, total) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now(), step = total * (now - last) / 1500;
      last = now;
      setShown(value => Math.min(target, value + step));
    }, 40);
    return () => clearInterval(timer);
  }, [target, total]);
  return shown;
}

const size = n => { const i = n ? Math.min(3, Math.floor(Math.log(n) / Math.log(1024))) : 0; return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${['B', 'KB', 'MB', 'GB'][i]}`; };

export function Dashboard({progress, files, devices, paused, failed, state, onPause}) {
  const {total, speed, left} = progress;
  const bytes = useCounting(progress.bytes, total);
  let before = 0;
  const current = files.findIndex(f => (before += f.size) > bytes);
  const index = current < 0 ? files.length - 1 : current;
  let start = 0;
  return <section className="dash">
    <h2>{failed ? 'Transfer failed' : paused ? 'Paused' : `${devices.sender === 'This device' ? 'Sending' : 'Receiving'} your files (${index + 1} of ${files.length})`}</h2>
    {!failed && <div className={paused ? 'flow stop' : 'flow'}>
      <Art /><div className="ring" style={{'--p': `${Math.floor(bytes / (total || 1) * 100)}%`}}><b>{Math.floor(bytes / (total || 1) * 100)}%</b></div>
    </div>}
    <div className="devices"><span><small>Sender</small>{devices.sender}</span><i className={paused || failed ? '' : 'live'} /><span><small>Receiver</small>{devices.receiver}</span></div>
    <progress value={bytes} max={total || 1} aria-label="Total progress" />
    <p>{Math.floor(bytes / (total || 1) * 100)}%, {size(bytes)} of {size(total)}, {size(total - bytes)} left</p>
    {!failed && <p>{paused ? 'Speed and time resume with the transfer' : `${size(speed)}/s, about ${left}s remaining`}. {state}</p>}
    <ul>{files.map((f, i) => {
      const sent = Math.min(f.size, Math.max(0, bytes - start)); start += f.size;
      return <li key={i}><span>{f.name}<progress value={sent} max={f.size || 1} aria-label={f.name} /></span><small>{size(sent)} / {size(f.size)} · {sent >= f.size ? 'Done' : sent ? 'In progress' : 'Pending'}</small></li>;
    })}</ul>
    {!failed && <div className="row"><button onClick={onPause}>{paused ? 'Resume' : 'Pause'}</button></div>}
  </section>;
}

