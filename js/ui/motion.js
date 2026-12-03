// FIVE26 — motion & retours tactiles. Animations courtes (120–300 ms), transform/opacity, mouvement réduit respecté.
export const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Retour haptique : vibration quand elle existe, sinon l'interrupteur natif d'iOS 18 (silencieux ailleurs).
export function haptic(kind = 'light') {
  try {
    if (navigator.vibrate) { navigator.vibrate(kind === 'success' ? [10, 40, 18] : kind === 'heavy' ? 18 : 8); return; }
    const l = document.getElementById('hx'); if (l) l.click();
  } catch { /* indisponible */ }
}

// Compteur animé (chiffres de performance)
export function countUp(el, to, { from = 0, dur = 700, dec = 0, suffix = '' } = {}) {
  if (!el) return;
  const fmt = v => (dec ? v.toFixed(dec).replace('.', ',') : String(Math.round(v))) + suffix;
  if (reduced()) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
  el.textContent = fmt(from); requestAnimationFrame(step);
}
const timers = new Set();
export function runCounters(root) {
  root.querySelectorAll('[data-count]').forEach(el => {
    const go = () => countUp(el, Number(el.dataset.count), { from: Number(el.dataset.from || 0), dur: Number(el.dataset.dur || 700), dec: Number(el.dataset.dec || 0), suffix: el.dataset.suffix || '' });
    const dl = Number(el.dataset.delay || 0);
    if (dl && !reduced()) { const t = setTimeout(() => { timers.delete(t); if (el.isConnected) go(); }, dl); timers.add(t); } else go();
  });
}

// Confettis réservés aux moments exceptionnels (MVP, TOTW, record)
export function confetti(host, colors = ['#C6FF35', '#8C7CFF', '#F5F5F0', '#E8C15A']) {
  if (!host || reduced()) return;
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  let html = '';
  for (let i = 0; i < 46; i++) {
    const x = (Math.random() * 2 - 1) * 46, y = -(40 + Math.random() * 60), r = Math.random() * 720 - 360, d = 0.9 + Math.random() * 0.7;
    html += `<i style="--x:${x}vw;--y:${y}vh;--r:${r}deg;--d:${d}s;--dl:${Math.random() * 0.12}s;background:${colors[i % colors.length]}"></i>`;
  }
  box.innerHTML = html; host.appendChild(box); setTimeout(() => box.remove(), 2200);
}

// Profondeur subtile des cartes au doigt / à la souris
export function bindTilt(root) {
  if (reduced()) return;
  root.querySelectorAll('[data-tilt]').forEach(el => {
    let raf = 0;
    const set = (px, py) => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { el.style.setProperty('--rx', `${(0.5 - py) * 10}deg`); el.style.setProperty('--ry', `${(px - 0.5) * 12}deg`); el.style.setProperty('--mx', `${px * 100}%`); el.style.setProperty('--my', `${py * 100}%`); }); };
    const move = e => { const r = el.getBoundingClientRect(), pt = e.touches ? e.touches[0] : e; set((pt.clientX - r.left) / r.width, (pt.clientY - r.top) / r.height); };
    const leave = () => { cancelAnimationFrame(raf); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.style.setProperty('--mx', '30%'); el.style.setProperty('--my', '0%'); };
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('touchmove', move, { passive: true });
    el.addEventListener('pointerleave', leave); el.addEventListener('touchend', leave);
  });
}

// Transition entre écrans (View Transitions quand le navigateur sait faire)
export function transition(fn, dir = 'fwd') {
  if (reduced() || typeof document.startViewTransition !== 'function') { fn(); return; }
  document.documentElement.dataset.nav = dir;
  try { document.startViewTransition(() => fn()); } catch { fn(); }
}
