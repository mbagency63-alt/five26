// FIVE26 — app installable + notifications push.
import { SUPABASE_URL, SUPABASE_ANON_KEY, getKey, rpc } from './supa.js';

const VAPID = 'BGTRzGFAPLEujGswoOGamGgrT-yXN8QIhAokWZeG7ECg1vvrQJQBQBFIeORTWVq-0a1RNNAMukIVJCCp0ALmTQI'; // clé publique
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, ch => ch.charCodeAt(0)); };

// État affiché dans MOI : install | unsupported | denied | on | off
export async function pushState() {
  const ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!ok) return ios() && !standalone() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try { const r = await navigator.serviceWorker.getRegistration(); const s = r && await r.pushManager.getSubscription(); return s ? 'on' : 'off'; } catch { return 'off'; }
}

export async function enablePush(club) {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw Object.assign(new Error('perm'), { code: perm === 'denied' ? 'denied-perm' : 'dismissed' });
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) });
  await rpc('five_push_sub', { k: getKey(club), c: club, sub: sub.toJSON() });
  await testPush(club);
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription();
  if (!sub) return;
  try { await rpc('five_push_unsub', { endpoint: sub.endpoint }); } catch { /* rien */ }
  await sub.unsubscribe();
}

export async function testPush(club) {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/five-push`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ test: true, k: getKey(club), c: club }) });
  if (!r.ok) throw Object.assign(new Error('test'), { code: r.status === 403 ? 'denied' : 'unavailable' });
  return r.json();
}
