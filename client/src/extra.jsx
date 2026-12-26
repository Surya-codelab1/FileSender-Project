import {useEffect, useState} from 'react';
export const Icon = ({d}) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

export const Art = () => <svg className="art-hero" viewBox="0 -8 360 254" role="img" aria-label="Files moving from a laptop to a phone">
  <defs><linearGradient id="ag" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#3b82f6" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs>
  <circle className="halo" cx="180" cy="130" r="112" />
  <rect className="screenfill" x="14" y="70" width="160" height="104" rx="12" /><path d="M4 188h180" />
  <g className="file"><path className="doc" d="M70 92h34l18 18v46a5 5 0 01-5 5H70a5 5 0 01-5-5V97a5 5 0 015-5z" /><path className="fold" d="M104 92v18h18" /><path className="ink" d="M77 122h32M77 133h32M77 144h18" /><circle className="up" cx="121" cy="154" r="14" /><path className="ink" d="M121 161v-13M115 154l6-6 6 6" /></g>
  <rect className="screenfill" x="262" y="48" width="82" height="164" rx="18" /><path d="M290 196h26" />
  <path className="path" d="M150 70C190 4 245 12 280 60" />
  {['#f59e0b', '#ec4899', '#22c55e'].map((c, i) => <g key={c} className="fly" style={{animationDelay: `${i}s`}}><path style={{fill: c, stroke: c}} d="M178 92h20l8 8v26h-28z" /><path style={{stroke: '#fff'}} d="M184 108h14M184 116h14" /></g>)}
  <g className="ok"><circle cx="303" cy="124" r="22" /><path d="M293 124l7 7 13-14" /></g>
  <g className="wave"><path d="M78 52q16-14 32 0" /><path d="M68 40q26-24 52 0" /><path d="M58 28q36-32 72 0" /></g>
  <g className="chip" style={{animationDelay: '-1s'}}><rect x="296" y="4" width="38" height="32" rx="8" /><path d="M310 13l13 7-13 7z" /></g>
  <g className="chip" style={{animationDelay: '-2s'}}><rect x="190" y="150" width="36" height="34" rx="8" /><path d="M200 166h16v11h-16zM203 166v-4a5 5 0 0110 0v4" /></g>
</svg>;

export function CodeInput({value, onChange, onSubmit, invalid}) {
  return <label className={invalid ? 'otp bad' : 'otp'}>
    <input aria-label="8-character pairing code" aria-invalid={invalid} maxLength={8} value={value} autoCapitalize="characters" autoComplete="one-time-code" spellCheck={false}
      onChange={e => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} onKeyDown={e => e.key === 'Enter' && value.length === 8 && onSubmit()}
      onPaste={e => { e.preventDefault(); onChange(e.clipboardData.getData('text').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)); }} />
    {Array.from({length: 8}, (_, i) => <span key={i} aria-hidden="true" className={i === Math.min(value.length, 7) ? 'at' : value[i] ? 'full' : ''}>{value[i]}</span>)}
  </label>;
}

export const FAQS = [
  ['What is FileGram?', 'FileGram is a browser-based tool for moving files between two devices. There is nothing to install: one device sends, the other receives, and a QR code or 8-character code links them.'],
  ['Is FileGram free to use?', 'The app has no payment step. The person who hosts it pays for hosting and any relayed bandwidth, and may set a relay size limit.'],
  ['Do I need to create an account?', 'No. There are no accounts, passwords or profiles. Each transfer uses a short-lived session that ends when you finish or cancel.'],
  ['How do I send files between devices?', 'Press Send files, choose your files and create the QR code. On the other device scan it or enter the code. Approve the request on the sender, then press Accept and Receive on the receiver.'],
  ['How do I scan the QR code?', 'Open your phone camera and point it at the code, then tap the link. You can also open Receive files and press Start scanning. Camera access needs an https address.'],
  ['Can I use Google Lens?', 'Yes. Point Google Lens at the code and open the link it shows. It opens FileGram ready to join that session.'],
  ['How do I enter the pairing code manually?', 'Open Receive files on the second device, type or paste the 8 characters shown by the sender, and press Connect Device.'],
  ['Can multiple devices connect to one session?', 'No. The server gives the session to the first receiver and turns others away. Create a new session for another device.'],
  ['What happens if the pairing code expires?', 'The session is removed and the old code stops working. Press Generate new QR code on the sender.'],
  ['How do I approve incoming files?', 'The sender first approves the device that asks to join. The receiver then reviews names and sizes and accepts or declines.'],
  ['Where are received files saved?', 'They are first held in temporary browser storage. Use Download or Save to Device to keep a copy before leaving the page.'],
  ['What is the difference between Download and Save to Device?', 'Download places the file in your usual downloads location. Save to Device opens a file picker so you choose the folder, in browsers that support it.'],
  ['Can I transfer multiple files?', 'Yes. Select several files together. Progress is shown for each file and for the whole batch.'],
  ['What happens if the connection is interrupted?', 'FileGram tries to reconnect a direct connection for 30 seconds. If that fails, or a relayed transfer drops, start a new session.'],
  ['Why is my QR code not working?', 'It may have expired or already been claimed. Check screen brightness and lens, or use the manual code.'],
  ['My network blocks device connections. Will it still work?', 'If a direct connection cannot be made in about 10 seconds, FileGram sends the files through its server, encrypted between your two browsers. This may be slower and can have a size limit.'],
  ['Which browsers and devices are supported?', 'Current browsers with WebRTC and Web Crypto. Test your own devices, especially for very large files.'],
];

const list = text => text.trim().split('\n').map(l => l.split('|'));
export const PRIVACY = list(`
Introduction|FileGram lets you move files from one device to another. This policy explains what information is handled when you use it, why, for how long, and what choices you have.
No account needed|You do not create an account or password. We do not ask for your name, phone number or email address to send or receive files.
Information used for pairing|To connect two devices the server handles the number and sizes of your files, your IP address and the browser and system name of each device. The approving device is told whether both are on the same internet connection.
Your files and file names|Where the network allows it, files and names travel directly between the two devices over an encrypted WebRTC connection. They are not uploaded to storage on the server.
Relayed transfers|If your network blocks a direct connection, the data passes through a TURN relay or the FileGram server. Your browsers encrypt it and the server does not write it to disk. This protects against logging, but you still have to trust the server that delivers the website, which controls how the keys are exchanged.
Files on the receiving device|Received files are first held in your browser's private storage or in memory. Leaving the finished screen with its buttons removes the temporary copy. If you close the tab instead, a later transfer removes copies older than one day. Clearing site data removes them too. Copies you download or save are yours and are not removed.
Camera use|The camera is used only when you press Start scanning. Pictures are read inside your browser to find the QR code and are not uploaded.
How long data is kept|Pairing sessions are held in server memory. Unused codes expire after a few minutes and approved sessions end after six hours at most. Expired codes are remembered for ten minutes to show a clear message, and abuse-limit records for about a minute. The service that hosts FileGram may keep its own technical logs.
Cookies and local storage|FileGram stores your light or night mode choice in your browser. It adds no advertising or analytics cookies.
Contact form|The name, email, subject and message you enter are sent to Web3Forms, which forwards them by email to FileGram. Do not include passwords or pairing codes.
Security|Transfers are encrypted in transit, only one receiver can join a session, the sender must approve it and received data is checked for corruption. Files are not scanned for viruses, and no online system is completely secure.
Your rights and choices|You can cancel at any time and clear site data in your browser. Depending on where you live, you may ask to access, correct or delete information you sent us.
Children|The service is not designed for children.
Changes and contact|Updates to this policy appear on this page. Questions can be sent through the Contact page. FileGram answers them by email.`);
export const TERMS = list(`
Accepting these terms|By using FileGram you agree to these terms and the Privacy Policy. If you do not agree, please do not use the service.
What FileGram does|FileGram pairs two browsers using a QR code or short code so that files can move between them. It is a transfer tool, not cloud storage or backup.
Who may use it|You may use it for lawful purposes.
Your responsibilities|Keep your pairing code private, approve only devices you recognise, keep your own backups and check that received files are complete and safe before relying on them.
Files you may share|Send only files that you own or have permission to share. You remain fully responsible for their content.
Prohibited activities|Do not share unlawful or harmful content or malware, infringe the rights of others, harass anyone, try to access another person's session, overload the service or get around its limits.
Sessions and pairing|Each session allows one receiving device. It ends on completion, cancellation, expiry or disconnection, after which a new session is needed.
Availability and limits|Some networks, browsers and devices may not work. Very large files and relayed transfers may be limited. The service may change, pause or stop without notice.
Downloading and saving|Save received files before leaving the page. Available saving options depend on your browser.
Other services|Hosting, relay, email and security providers have their own terms.
Ownership|You keep all rights in your files. The FileGram name and design belong to FileGram.
No warranty|The service is provided as is, without a promise that it will be uninterrupted, error free or suitable for a particular purpose.
Limitation of liability|To the extent the law allows, the operator is not liable for lost data, lost profit or indirect loss arising from use of the service.
Suspension|Access may be limited or blocked to stop abuse or protect the service.
Changes to these terms|Updated terms appear on this page.
Contact|Use the Contact page for questions about these terms.`);

export const ScanFx = () => <div className="scanfx" aria-hidden="true"><Icon d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" /><i /></div>;

// Types each new status out, with a blinking LIVE badge once the devices are paired.
export function Status({text}) {
  const [n, setN] = useState(0);
  useEffect(() => { setN(0); const t = setInterval(() => setN(v => v + 1), 28); return () => clearInterval(t); }, [text]);
  const paired = text.startsWith('Device connected');
  return <p role="status" aria-label={text} className={paired ? 'status paired' : 'status'}><i />{paired && <b>LIVE</b>}<span aria-hidden="true">{text.slice(0, n)}</span></p>;
}

const ICONS = {device: 'M7 2h10v20H7zM11 18h2', ok: 'M5 12l5 5 9-10', bad: 'M12 8v5M12 17h.01M12 3l10 18H2z', wait: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 3'};
export const State = ({icon, tone = '', step, title, children}) => <section className={`state ${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>
  {step && <ol className="track">{['Pair request', 'Approve', 'Transfer'].map((t, i) => <li key={t} className={i < step ? 'on' : ''}>{i + 1}. {t}</li>)}</ol>}
  <div className="badge"><Icon d={ICONS[icon]} /></div><h2>{title}</h2>{children}
</section>;
