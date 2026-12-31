// Stage 2: verified viewer accounts are required for full-film playback.
// Keep this flag and the authenticated playback API policy aligned.
export const REQUIRE_VIEWER_ACCOUNT_FOR_PLAYBACK: boolean = true;

// Stage 3: the live pilot passed both signed playback and unsigned-link denial.
// All full films must use signed playback. Public trailers remain separate.
export const REQUIRE_SIGNED_STREAM_FOR_ALL = true;
export function requiresSignedPlayback(slug: string): boolean {
  return REQUIRE_SIGNED_STREAM_FOR_ALL || slug === "your-neighbourhood";
}
