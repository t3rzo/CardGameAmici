const ALLOWED_CDN_ORIGIN = /^(https:\/\/[^/?#]+|http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?)$/i;

/**
 * Normalizes NEXT_PUBLIC_BATTLE_2D_CDN_URL into a safe origin/prefix without trailing slashes.
 * Only https:// origins (and http://localhost / http://127.0.0.1 for local QA) are accepted.
 */
export function normalizeBattle2dCdnUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_CDN_ORIGIN.test(parsed.origin)) return '';
    if (parsed.search || parsed.hash) return '';
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return '';
  }
}

/**
 * Builds the same-origin iframe URL for the Godot battle shell.
 * When a CDN base URL is configured, passes it via `?cdn=...` so the shell routes
 * heavy `.wasm` and `.pck` fetches directly to external object storage (e.g. Cloudflare R2)
 * while keeping `location.origin`, `postMessage`, and AudioWorklet same-origin.
 */
export function buildBattle2dIframeSrc(
  entry: string,
  token: string,
  cdnUrl: string | undefined | null = process.env.NEXT_PUBLIC_BATTLE_2D_CDN_URL,
): string {
  const normalized = normalizeBattle2dCdnUrl(cdnUrl);
  const query = normalized ? `?cdn=${encodeURIComponent(normalized)}` : '';
  return `${entry}${query}#${encodeURIComponent(token)}`;
}

/**
 * Resolves a heavy static media path (`/sounds/...`, `/gif/...`, `/images/hub/*-hover.mp4`)
 * against the configured static CDN in production while staying local-first when unset.
 */
export function publicMediaUrl(
  localPath: string,
  cdnUrl: string | undefined | null = process.env.NEXT_PUBLIC_BATTLE_2D_CDN_URL,
): string {
  if (!localPath) return localPath;
  const normalized = normalizeBattle2dCdnUrl(cdnUrl);
  if (!normalized) return localPath;
  const cleanPath = localPath.startsWith('/') ? localPath : `/${localPath}`;
  return `${normalized}${cleanPath}`;
}
