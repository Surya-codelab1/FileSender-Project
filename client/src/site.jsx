import {Icon, Art, FAQS, PRIVACY, TERMS} from './extra.jsx';
import {useEffect, useState} from 'react';

const LINKS = [['', 'Home'], ['how', 'How it works'], ['features', 'Features'], ['contact', 'Contact']];

export function usePage() {
  const read = () => location.hash.includes('=') ? '' : location.hash.slice(1);
  const [page, setPage] = useState(read);
  useEffect(() => {
    const change = () => { setPage(read()); scrollTo(0, 0); };
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);
  return [page, setPage];
}

// The tile stays still; only the plane and its trails move inside it.
export const Logo = () => <span className="logo">
  <svg className="mark" viewBox="0 0 512 512" aria-hidden="true">
    <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#1e3a8a" /><stop offset=".5" stopColor="#2563eb" /><stop offset="1" stopColor="#06b6d4" /></linearGradient></defs>
    <rect width="512" height="512" rx="130" fill="url(#lg)" />
    <g className="plane"><path fill="#fff" d="M130 236L440 96 346 400 268 310z" /><path fill="#bae6fd" d="M268 310L440 96 222 274l8 98z" /></g>
    <path className="trail" d="M70 344l88-44M100 420l96-50" />
  </svg><span>File<em>Gram</em></span></span>;

const SUN = 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19';
const MOON = 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z';

const MENU_ICONS = {'': 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6', how: 'M12 3a9 9 0 100 18 9 9 0 000-18zM10 8l6 4-6 4z', features: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', contact: 'M3 6h18v12H3zM3 7l9 7 9-7'};

export function Nav({page, onHome, onSend}) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('fg-mode') || 'light'; } catch { return 'light'; } });
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('fg-mode', theme); } catch {} }, [theme]);
  useEffect(() => {
    if (!open) return;
    const key = e => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, [open]);
  const go = id => { setOpen(false); if (id) location.hash = id; else onHome(); };
  return <nav>
    <button className="plain" onClick={() => go('')}><Logo /></button>
    <button className="icon theme" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><Icon key={theme} d={theme === 'dark' ? SUN : MOON} /></button>
    <button className="ghost burger" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Icon d="M4 7h16M4 12h16M4 17h16" /></button>
    {open && <div className="overlay" onClick={() => setOpen(false)} />}
    <div className={open ? 'menu open' : 'menu'}>
      <div className="head"><button className="ghost close" aria-label="Close menu" onClick={() => setOpen(false)}><Icon d="M6 6l12 12M18 6L6 18" /></button></div>
      {LINKS.map(([id, label]) => <button key={label} className="plain" aria-current={(id ? page.split('/')[0] === id : !page) ? 'page' : undefined} onClick={() => go(id)}><Icon d={MENU_ICONS[id]} />{label}</button>)}
      <p className="love">Made with <Icon d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11z" /> FileGram</p>
    </div>
  </nav>;
}

export const Hero = ({children}) => <section className="hero">
  <div>
   <h1>Move files <em>between<br className="mb" /> devices.</em><br className="mb" /> Simply.</h1>s
    <p>Send photos, videos and documents with one QR scan. No cables, no sign-up.</p>
    {children}
    <p className="safe"><Icon d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5" /><span><b>Secure transfer</b><small> · Encrypted, and you approve every device</small></span></p>
  </div>
  <Art />
</section>;

const STEPS = [
  ['Choose Files', 'On the device that has the files, press Send files. Drag in or browse for photos, videos and documents, check the list and sizes, and remove anything you do not want.', 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6'],
  ['Scan QR Code', 'Press Create QR Code. Then follow any one way on the other device: scan it with the camera or Google Lens, or open Receive files and type the 8-character code.', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z'],
  ['Approve Connection', 'The sender sees the browser and system asking to join. Approve only your own device. The receiver then reviews the files and presses Accept & Receive.', 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5'],
  ['Transfer & Save', 'Keep both screens on. Watch live percentage and speed, pause if needed, then use Download or Save to Device on the receiver.', 'M12 4v11M7 10l5 5 5-5M5 20h14'],
];
const HOW_ART = [
  <><rect className="a2" x="34" y="20" width="56" height="70" rx="9" transform="rotate(-8 62 55)" /><rect className="a1" x="60" y="14" width="58" height="74" rx="9" /><path className="ln" d="M72 36h34M72 50h34M72 64h20" /><circle className="ok" cx="118" cy="78" r="15" /><path className="ln" d="M118 71v14M111 78h14" /></>,
  <><rect className="a1" x="44" y="8" width="72" height="90" rx="14" /><rect className="paper" x="56" y="22" width="48" height="48" rx="6" /><path className="qr" d="M62 28h12v12H62zM86 28h12v12H86zM62 52h12v12H62zM86 52h5v5h-5zM93 59h5v5h-5z" /><path className="scan" d="M50 46h60" /><path className="ln" d="M70 84h20" /></>,
  <><rect className="a2" x="14" y="26" width="58" height="44" rx="7" /><path className="st" d="M8 78h70" /><rect className="a2" x="108" y="18" width="34" height="66" rx="9" /><path className="a1" d="M82 26l24 9v18c0 16-11 25-24 30-13-5-24-14-24-30V35z" /><path className="ln" d="M71 53l8 8 15-16" /></>,
  <><rect className="a2" x="30" y="66" width="100" height="24" rx="9" /><path className="a1" d="M70 10h20v28h16L80 64 54 38h16z" /><circle className="ok" cx="122" cy="34" r="14" /><path className="ln" d="M115 34l5 5 9-10M46 78h68" /></>,
];

export const HowTo = () => <section className="howto">
  <h2>How FileGram Works</h2><p className="sub">Transfer files in four simple steps.</p>
  <ol className="how-grid">{STEPS.map(([title, text], i) => <li className="how-card" key={title}>
    <span className="how-num">Step {i + 1}</span>
    <svg className="how-art" viewBox="0 0 160 100" aria-hidden="true">{HOW_ART[i]}</svg>
    <h3>{title}</h3><p>{text}</p>
  </li>)}</ol>
</section>;

export const Faq = () => <section className="faq">
  <h2>Frequently Asked Questions</h2>
  {FAQS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
</section>;

const FEATURES = [
  ['No Account Required', 'Open the page and start. There is no sign-up form, password or profile to manage.', 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6'],
  ['QR Code Pairing', 'Scan once to link a phone and computer. Each QR belongs to one short-lived session.', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
  ['Manual Pairing Code', 'No camera or it will not focus? Type or paste the 8 characters instead.', 'M3 6h18v12H3zM7 10h.01M12 10h.01M17 10h.01M8 14h8'],
  ['Multiple File Transfers', 'Pick many files together. Each one shows its own progress and is checked on arrival.', 'M8 8h11v13H8zM5 17H4V3h11v2'],
  ['Single Receiver', 'The server lets only one receiver join, so a second device is turned away.', 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4'],
  ['Live Progress', 'Percentage, speed and time left come from the bytes actually received. Pause and resume any time.', 'M4 19V9M10 19V5M16 19v-7M22 19H2'],
  ['Download and Save', 'Download to your usual folder, or choose the exact location in browsers that support it.', 'M12 4v11M7 10l5 5 5-5M5 20h14'],
  ['Cross-Device', 'Phone to computer, computer to phone, or between two of the same kind, in current browsers.', 'M3 5h13v10H3zM2 19h11M17 9h5v11h-5z'],
  ['Session Expiration', 'An unused code expires after a few minutes. Generate a new one with a single tap.', 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 3'],
  ['Simple Experience', 'Four clear steps from choosing files to saving them, on any screen size.', 'M5 12l5 5 9-10'],
];
export const Features = () => <section className="features"><h2>Why use FileGram</h2><Cards items={FEATURES} /></section>;

function Contact() {
  const [state, setState] = useState('idle');
  const [reason, setReason] = useState('');
  const key = (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY || '').replace(/["'\s]/g, '');

  const submit = async event => {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    if (!key) { setReason('the form key is missing on the server'); return setState('failed'); }
    setState('sending');
    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', body: data, referrerPolicy: 'origin', signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.message || `status ${response.status}`);
      form.reset();
      setState('sent');
    } catch (error) {
      setReason(error instanceof TypeError ? 'the browser blocked the request' : error.message);
      setState('failed');
    }
  };

  if (state === 'sent') return <div className="mail thanks" role="status">
    <h2>Thank you!</h2><p>Your message was sent.</p>
    <button onClick={() => setState('idle')}>Send another message</button>
  </div>;

  return <form className="mail" onSubmit={submit} action="https://api.web3forms.com/submit" method="POST" target="_blank">
    <input type="hidden" name="access_key" value={key} />
    <h2>Send us a message</h2>
    <label>Name<input name="name" required maxLength={80} autoComplete="name" /></label>
    <label>Email<input type="email" name="email" required maxLength={120} autoComplete="email" /></label>
    <label>Subject<input name="subject" required maxLength={120} /></label>
    <label>Message<textarea name="message" required minLength={10} maxLength={3000} rows={5} /></label>
    <input type="checkbox" name="botcheck" hidden tabIndex={-1} />
    <button disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send message'}</button>
    <p role="status">{state === 'failed' && `Your message wasn’t sent: ${reason}`}</p>
    {state === 'failed' && <button type="button" onClick={e => { const f = e.currentTarget.form; if (f.reportValidity()) f.submit(); }}>Send in a new tab instead</button>}
  </form>;
}
const Cards = ({items, ordered}) => { const List = ordered ? 'ol' : 'ul'; return <List className={ordered ? 'cards steps' : 'cards'}>{items.map(([title, text, d]) => <li key={title}>{d && <div className="art"><Icon d={d} /></div>}<h3>{title}</h3><p>{text}</p></li>)}</List>; };

const Legal = ({title, parts}) => <section className="legal"><h2>{title}</h2>{parts.map(([h, t]) => <div key={h}><h3>{h}</h3><p>{t}</p></div>)}</section>;

export function Page({id}) {
  if (id === 'faq') return <Faq />;
  if (id === 'how') return <><HowTo /><Faq /></>;
  if (id === 'features') return <Features />;
  if (id === 'contact') return <section className="contact"><div className="talk"><i><Icon d="M3 6h18v12H3zM3 7l9 7 9-7" /></i><h1>Let’s <em>talk</em></h1><p>Feedback or a question? Write to us and we’ll reply soon.</p>
    <h3>What is it about?</h3>
    <div className="topics">{['Feedback', 'A problem', 'New idea'].map(t => <button key={t} type="button" onClick={() => { const f = document.querySelector('form.mail'); if (!f?.subject) return; f.subject.value = t; f.message.focus(); }}>{t}</button>)}</div>
    <ol className="after"><li><b>1</b>Send your message</li><li><b>2</b>We read it</li><li><b>3</b>We reply by email</li></ol>
    <a className="helps" href="#faq">Need a quick answer? Read the FAQ →</a></div><Contact /></section>;
  if (id === 'privacy') return <Legal title="Privacy policy" parts={PRIVACY} />;
  if (id === 'terms') return <Legal title="Terms of service" parts={TERMS} />;
  return <section><h2>Page not found</h2><a href="#">Go home</a></section>;
}

export const Footer = () => <footer>
  <Logo /><p>Made for effortless sharing. Built to keep your files moving.</p>
  <div className="row">{[...LINKS, ['faq', 'FAQ'], ['privacy', 'Privacy Policy'], ['terms', 'Terms of Service']].map(([id, label]) => <a key={id} className="plain" href={`#${id}`}>{label}</a>)}</div>
  <p>© {new Date().getFullYear()} FileGram. All rights reserved.</p>
</footer>;
