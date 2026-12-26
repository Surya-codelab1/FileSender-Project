import {useEffect, useRef, useState} from 'react';

export const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

export function Gate({onToken}) {
  const box = useRef();
  const [error, setError] = useState('');
  useEffect(() => {
    let id, script = document.getElementById('turnstile');
    const render = () => { id = window.turnstile.render(box.current, {sitekey: SITE_KEY, callback: onToken, 'error-callback': () => setError('Verification failed. Reload and try again.')}); };
    if (window.turnstile) render();
    else {
      if (!script) {
        script = Object.assign(document.createElement('script'), {id: 'turnstile', src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'});
        document.head.append(script);
      }
      script.addEventListener('load', render);
      script.onerror = () => { script.remove(); setError('Verification couldn’t load. Check your connection and reload.'); };
    }
    return () => { script?.removeEventListener('load', render); if (id !== undefined) window.turnstile.remove(id); };
  }, []);
  return <section className="center"><h2>Verify to send your join request</h2><div ref={box} />{error && <p className="error">{error}</p>}</section>;
}
