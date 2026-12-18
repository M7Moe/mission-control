// Local notifications: structured so push can be added later. No server push yet.
// Today this only shows notifications while the app/service worker is alive (where supported);
// on iOS, Web Push needs a server + the app installed to the Home Screen (iOS 16.4+).
// To add real push later: subscribe via registration.pushManager.subscribe({ applicationServerKey })
// and handle 'push' in sw.js. Callers keep using notify() and scheduleReminder() unchanged.
import * as store from './store.js';

export const supported = () => 'Notification' in window;
export const permission = () => (supported() ? Notification.permission : 'unsupported');

export async function requestPermission() {
  if (!supported()) return 'unsupported';
  const p = await Notification.requestPermission();
  store.setSetting('notifications', p === 'granted');
  return p;
}

export async function notify(title, body, { tag = 'mc', url = './#/today' } = {}) {
  if (!supported() || Notification.permission !== 'granted' || !store.setting('notifications')) return false;
  const reg = await navigator.serviceWorker?.getRegistration?.();
  const opts = { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url } };
  if (reg?.showNotification) await reg.showNotification(title, opts);
  else new Notification(title, opts);
  return true;
}

const timers = new Map();
/** In-session reminder (fires only while the app is open). Returns a cancel fn. */
export function scheduleReminder(id, atTs, title, body) {
  clearTimeout(timers.get(id));
  const ms = atTs - Date.now();
  if (ms <= 0 || ms > 2 ** 31 - 1) return () => {};
  timers.set(id, setTimeout(() => notify(title, body, { tag: id }), ms));
  return () => clearTimeout(timers.get(id));
}
