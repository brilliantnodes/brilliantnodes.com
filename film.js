/* Brilliant Nodes: the hero's opening film (own code, no libraries; the video is served from this site).
   The film plays once, muted, behind the title, then fades into the live 3D gem.
   It is skipped when the visitor prefers reduced motion or saves data, on a slow connection, and if autoplay is refused. */
{
  const wrap = document.querySelector('.hero-wrap');
  const v = wrap && wrap.querySelector('.hero-film');
  if (v) start();

  function start() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const c = navigator.connection || {};
    const slow = c.saveData || /(^|-)2g$/.test(c.effectiveType || '');
    const src = v.canPlayType('video/webm; codecs="vp9"') ? v.dataset.webm : v.canPlayType('video/mp4; codecs="avc1.640028"') ? v.dataset.src : '';
    if (reduce || slow || !src) { v.remove(); return; }

    let done = false;
    const finish = () => {
      if (done) return; done = true;
      wrap.classList.add('film-done');
      setTimeout(() => { v.pause(); v.remove(); wrap.classList.remove('film-on', 'film-done'); }, 2800);
    };
    // centre the film's crystal on the gem, so the hand-over lines up on every screen
    const gem = wrap.querySelector('.gem');
    const place = () => {
      if (!gem || !v.isConnected) return;
      const w = wrap.getBoundingClientRect(), g = gem.getBoundingClientRect();
      const gx = g.left - w.left + g.width / 2, gy = g.top - w.top + g.height / 2;
      if (window.innerWidth <= 760) {
        const vw = Math.min(w.width * 1.7, 900), vh = vw * 9 / 16;
        v.classList.add('film-box');
        Object.assign(v.style, { left: (gx - vw / 2) + 'px', top: (gy - vh / 2) + 'px', width: vw + 'px', height: vh + 'px', transform: '' });
      } else {
        v.classList.remove('film-box');
        Object.assign(v.style, { left: '', top: '', width: '', height: '', transform: 'translate(' + (gx - w.width / 2) + 'px,' + (gy - w.height / 2) * 0.5 + 'px) scale(1.06)' });
      }
    };
    place(); window.addEventListener('resize', place);
    wrap.classList.add('film-on');
    v.muted = true; v.playsInline = true;
    v.src = src;
    const p = v.play();
    if (p && p.catch) p.catch(finish);                       // autoplay refused: go straight to the gem
    v.addEventListener('timeupdate', () => { if (v.duration && v.currentTime > v.duration - 2.4) finish(); });
    v.addEventListener('ended', finish);
    v.addEventListener('error', finish);
    setTimeout(finish, 14000);                                  // never hold the page on a stalled film
    const pause = document.getElementById('pause');           // the hero's pause button ends the film at once
    if (pause) pause.addEventListener('click', finish);
    document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
  }
}
