import {useEffect, useRef} from 'react';

// Plays a local Lottie file. The light player never evaluates expressions from the JSON.
export function Anim({name, loop = true, paused = false, size = 180}) {
  const box = useRef(), player = useRef(), halted = useRef(paused);
  halted.current = paused;
  useEffect(() => {
    let gone = false;
    import('lottie-web/build/player/lottie_light').then(({default: lottie}) => {
      if (gone) return;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const p = player.current = lottie.loadAnimation({container: box.current, renderer: 'svg', loop, autoplay: false, path: `/animations/${name}.json`});
      p.addEventListener('DOMLoaded', () => still ? p.goToAndStop(p.totalFrames - 1, true) : halted.current || p.play());
    }).catch(() => {}); // decorative: the page works without it
    return () => { gone = true; player.current?.destroy(); player.current = null; };
  }, [name, loop]);
  useEffect(() => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) paused ? player.current?.pause() : player.current?.play(); }, [paused]);
  return <div ref={box} aria-hidden="true" style={{width: size, height: size, margin: '0 auto', flexShrink: 0}} />;
}
