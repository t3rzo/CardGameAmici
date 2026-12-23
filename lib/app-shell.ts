/**
 * Native app-shell viewport, fullscreen, and strict landscape orientation helpers.
 * Pure guards are safe to unit-test in Node; DOM calls are strictly feature-detected.
 */

export type ViewportOrientation = 'landscape' | 'portrait';

export function isPortraitViewport(width: number, height: number): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return false;
  }
  return height > width;
}

export function resolveOrientation(width: number, height: number): ViewportOrientation {
  return isPortraitViewport(width, height) ? 'portrait' : 'landscape';
}

interface FullscreenDoc extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
}

interface FullscreenEl extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface LockableOrientation extends ScreenOrientation {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'any') => Promise<void>;
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  const root = document.documentElement as FullscreenEl;
  return Boolean(
    (doc.fullscreenEnabled || doc.webkitFullscreenEnabled) &&
      (typeof root.requestFullscreen === 'function' || typeof root.webkitRequestFullscreen === 'function'),
  );
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(
    nav.standalone ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches,
  );
}

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(pointer: coarse)').matches ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0),
  );
}

/**
 * Attempts to enter fullscreen and lock the screen orientation to landscape.
 * Must be called inside a user gesture (click/tap) where browsers allow it.
 * Fails silently on browsers that restrict orientation lock (e.g. iOS Safari tabs).
 */
export async function requestLandscapeFullscreen(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  let entered = isFullscreenActive();

  try {
    if (!entered) {
      const root = document.documentElement as FullscreenEl;
      if (typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        entered = true;
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        await root.webkitRequestFullscreen();
        entered = true;
      }
    }
  } catch {
    // Fullscreen may be declined or unsupported (e.g. iOS Safari).
  }

  try {
    const orient = window.screen?.orientation as LockableOrientation | undefined;
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
    }
  } catch {
    // Orientation lock requires fullscreen/PWA on Android and is unsupported on desktop/iOS.
  }

  syncViewportMetrics();
  return entered;
}

export async function toggleAppFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  if (isFullscreenActive()) {
    try {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // Ignore exit errors.
    }
    syncViewportMetrics();
    return false;
  }
  return requestLandscapeFullscreen();
}

/**
 * Keeps `--app-vh` / `--app-vw` synced to the real visible viewport and resets
 * accidental browser page scroll offsets after mobile orientation transitions.
 */
export function syncViewportMetrics(): ViewportOrientation {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return 'landscape';
  }
  const vv = window.visualViewport;
  const width = Math.round(vv?.width || window.innerWidth || document.documentElement.clientWidth || 0);
  const height = Math.round(vv?.height || window.innerHeight || document.documentElement.clientHeight || 0);
  const orientation = resolveOrientation(width, height);
  const root = document.documentElement;

  if (width > 0 && height > 0) {
    root.style.setProperty('--app-vw', `${width}px`);
    root.style.setProperty('--app-vh', `${height}px`);
  }
  root.dataset.orientation = orientation;
  root.dataset.standalone = String(isStandaloneApp());

  if (window.scrollX !== 0 || window.scrollY !== 0) {
    window.scrollTo(0, 0);
  }
  return orientation;
}
