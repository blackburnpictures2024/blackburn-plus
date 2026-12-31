import { requiresSignedPlayback } from "../../lib/release";
import { validSignedStream } from "../../lib/types";

const WORKER = "https://blackburn-plus-playback.blackburnpictures2024.workers.dev/playback";
const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });

// Same-origin bridge. The Worker verifies Supabase Auth and viewer-scoped RLS.
// The Authorization bearer is forwarded only to our own fixed Cloudflare Worker.
export async function POST(request: Request) {
  const auth = request.headers.get("Authorization") || "";
  if (auth.length > 8192 || !auth.startsWith("Bearer ") || !JWT.test(auth.slice(7))) return json({ error: "Sign in to watch" }, 401);
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) return json({ error: "JSON required" }, 415);
  let slug: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 1024) return json({ error: "Invalid request" }, 400);
    slug = JSON.parse(raw).slug;
  } catch { return json({ error: "Invalid request" }, 400); }
  if (typeof slug !== "string" || !/^[a-z0-9][a-z0-9-]{0,127}$/.test(slug)) return json({ error: "Invalid film" }, 400);
  if (!requiresSignedPlayback(slug)) return json({ error: "Film unavailable" }, 404);
  try {
    const response = await fetch(WORKER, {
      method: "POST", headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify({ slug }), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000),
    });
    if ([401, 403, 404].includes(response.status)) return json({ error: "Playback not authorised" }, response.status);
    if (!response.ok) return json({ error: "Playback temporarily unavailable" }, 503);
    const data: { url?: unknown; expiresAt?: unknown } = await response.json();
    if (!validSignedStream(data.url) || typeof data.expiresAt !== "string" || !Number.isFinite(Date.parse(data.expiresAt)) || Date.parse(data.expiresAt) <= Date.now()) return json({ error: "Playback temporarily unavailable" }, 503);
    return json({ url: data.url, expiresAt: data.expiresAt });
  } catch { return json({ error: "Playback temporarily unavailable" }, 503); }
}
