export function Countdown({seconds}) {
  const SEG = ['M4 2h12', 'M18 4v12', 'M18 20v12', 'M4 34h12', 'M2 20v12', 'M2 4v12', 'M4 18h12'];
  const ON = ['012345', '12', '01643', '01623', '5612', '05623', '056432', '012', '0123456', '012356'];
  const text = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  return <div className={seconds < 60 ? 'clock low' : 'clock'} aria-label={`Code expires in ${text}`} role="timer">
    {[...text].map((c, i) => c === ':' ? <b key={i}>:</b> : <svg key={i} viewBox="0 0 20 36">{SEG.map((d, s) => <path key={s} d={d} className={ON[c].includes(s) ? 'lit' : ''} />)}</svg>)}
  </div>;
}

export const Burst = () => <div className="burst" role="status">
  {Array.from({length: 36}, (_, i) => <i key={i} style={{'--r': `${i * 10}deg`, '--d': `${120 + (i % 4) * 45}px`, background: ['#3b82f6', '#22c55e', '#f59e0b', '#ec4899'][i % 4]}} />)}
  <div className="card"><b aria-hidden="true">✓</b><strong>Device connected</strong><span>Getting your transfer ready</span></div>
</div>;
