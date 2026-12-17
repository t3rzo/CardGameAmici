export const DEFAULT_BATTLE_2D_CDN_URL: string;
export interface PullWebOptions {
  cdnUrl?: string;
  fetchImpl?: typeof fetch;
  dryRun?: boolean;
  force?: boolean;
  log?: (message: string) => void;
}
export interface PullWebResult {
  id: string;
  cdnBase: string;
  downloaded: number;
  skipped: number;
  downloadedBytes: number;
}
export function pullWebBinaries(destination: string, options?: PullWebOptions): Promise<PullWebResult>;
