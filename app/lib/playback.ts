import { getSupabase } from "./supabase";
import { validSignedStream } from "./types";

export async function signedPlayback(slug: string, expectedViewer: string): Promise<string> {
  const db = getSupabase();
  const auth = await db?.auth.getSession();
  const session = auth?.data.session;
  if (!session || auth?.error || session.user.id !== expectedViewer) throw new Error("Please sign in again to watch.");
  const response = await fetch("/api/playback", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
    body: JSON.stringify({ slug }), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(35000),
  });
  if (response.status === 401 || response.status === 403) throw new Error("Please sign in with a verified account to watch.");
  if (response.status === 404) throw new Error("This film is no longer available.");
  if (!response.ok) throw new Error("Secure playback is temporarily unavailable. Please try again.");
  const data: { url?: unknown } = await response.json();
  if (!validSignedStream(data.url)) throw new Error("Secure playback is temporarily unavailable. Please try again.");
  return data.url;
}
