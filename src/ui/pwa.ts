/**
 * Mobile app polish: the service worker (works offline, installable), landscape only on phones and tablets, and the
 * Install button in Settings → Game.
 * - Installed, the manifest opens the game full screen and sideways. Some Android phones still keep the hidden status
 *   bar's strip free (black, along the top); then a tap asks for the whole screen as well.
 * - In the browser on a touch screen, the first tap goes full screen and locks landscape where the browser allows it
 *   (Android); where it can't (iPhone Safari), turning the phone upright covers the game with "Turn your phone
 *   sideways".
 */

interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: InstallPrompt | null = null;
let changed: (() => void) | null = null;

const standalone = (): boolean =>
  window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;
const ios = (): boolean => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const touchDevice = (): boolean => window.matchMedia?.('(pointer: coarse)').matches ?? false;

/** Register the service worker (production builds; not in the test build, where a cache would get in the way). */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD || import.meta.env.VITE_E2E) return;
  const go = () => { void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((err) => console.warn('service worker', err)); };
  // The game starts after its assets load, so the page has usually finished loading by now.
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
}

/** Whether the window is smaller than the screen, whichever way round the phone reports itself. */
export const stripLeft = (screenW: number, screenH: number, w: number, h: number): boolean =>
  Math.max(screenW, screenH) - Math.max(w, h) > 8 || Math.min(screenW, screenH) - Math.min(w, h) > 8;

/** Landscape on touch screens: the rotate cover, and full screen + orientation lock on the first tap where allowed. */
export function setupLandscape(): void {
  const cover = document.createElement('div');
  cover.id = 'rotate-cover';
  cover.className = 'ui';
  cover.setAttribute('role', 'alert');
  cover.innerHTML = '<div class="rot-phone" aria-hidden="true"></div><b>Turn your phone sideways</b><span class="muted">Onni town plays in landscape.</span>';
  document.body.appendChild(cover);
  if (!touchDevice()) return;
  const lock = async () => {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    try {
      if ((!standalone() || stripLeft(screen.width, screen.height, innerWidth, innerHeight)) && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      }
      await o?.lock?.('landscape');
    } catch { /* not allowed here (iPhone Safari, a desktop browser): the cover does the job */ }
  };
  // One try, on the first tap (browsers only allow full screen from a gesture). Installed, one more each time you come
  // back to the game: Android drops full screen meanwhile. Not while typing: the keyboard makes the window small too.
  let ready = true;
  window.addEventListener('pointerup', () => {
    if (!ready || document.activeElement instanceof HTMLInputElement) return;
    ready = false;
    void lock();
  }, { capture: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && standalone()) ready = true; });
}

/** Keep the browser's install offer for the Install button. */
export function setupInstall(onChange: () => void): void {
  changed = onChange;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallPrompt; changed?.(); });
  window.addEventListener('appinstalled', () => { deferred = null; changed?.(); });
}

/** Settings → Game: an Install button where the browser offers one; how to on an iPhone; nothing once installed. */
export function installHtml(): string {
  if (standalone()) return '';
  if (deferred) return '<p><button class="btn small" id="install-app">Install Onni town</button> <span class="muted">full screen, sideways, works offline</span></p>';
  if (ios()) return '<p class="muted">To install: tap Share, then <b>Add to Home Screen</b>. It opens full screen.</p>';
  return '';
}

export async function install(): Promise<void> {
  const d = deferred;
  if (!d) return;
  deferred = null;
  await d.prompt();
  await d.userChoice.catch(() => null);
  changed?.();
}
