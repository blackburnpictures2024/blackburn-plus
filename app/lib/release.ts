// Stage 2: verified viewer accounts are required for full-film playback.
// Keep this flag and the authenticated playback API policy aligned.
export const REQUIRE_VIEWER_ACCOUNT_FOR_PLAYBACK: boolean = true;

// Stage 3 pilot: turn on signed playback for the shortest catalogue film first.
// After end-to-end verification, switch to all films and enable Cloudflare privacy.
export const REQUIRE_SIGNED_STREAM_FOR_ALL = false;
export function requiresSignedPlayback(slug: string): boolean {
  return REQUIRE_SIGNED_STREAM_FOR_ALL || slug === "your-neighbourhood";
}
