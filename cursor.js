// A small graphite circle that follows behind the normal mouse pointer.
// Runs on its own, so it works even if the 3D robot can't load.

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (finePointer.matches) {
  const dot = document.createElement('div');
  dot.className = 'cursor-dot';
  dot.setAttribute('aria-hidden', 'true');
  document.body.appendChild(dot);

  const target = { x: -100, y: -100 };
  const pos = { x: -100, y: -100 };
  let seen = false;

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    target.x = e.clientX;
    target.y = e.clientY;
    if (!seen) { pos.x = target.x; pos.y = target.y; seen = true; }
    dot.classList.add('on');
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', () => dot.classList.remove('on'));
  window.addEventListener('blur', () => dot.classList.remove('on'));

  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Trail slightly behind the pointer
    const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 18);
    pos.x += (target.x - pos.x) * k;
    pos.y += (target.y - pos.y) * k;
    dot.style.transform = `translate3d(${pos.x.toFixed(2)}px, ${pos.y.toFixed(2)}px, 0)`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
