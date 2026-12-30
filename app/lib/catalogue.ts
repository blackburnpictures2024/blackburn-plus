"use client";
import { useEffect, useState } from "react";
import type { Film } from "./types";
import { seedFilms } from "./seed";
import { catalogueConnected, getSupabase } from "./supabase";

export async function readCatalogue(admin = false): Promise<Film[]> {
  const db = getSupabase();
  if (!db) {
    if (admin) throw new Error("Connect Supabase before managing the catalogue.");
    return seedFilms;
  }
  let query = db.from("bb_titles").select("*").order("display_order").order("title");
  if (!admin) query = query.in("status", ["published", "coming_soon"]);
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data || []) as Omit<Film, "stream_url">[];
  const allowedSlugs = rows.filter(f => admin || (f.is_free && f.status === "published")).map(f => f.slug);
  let streams: Record<string, string> = {};
  if (allowedSlugs.length) {
    const result = await db.from("bb_playback").select("slug,stream_url").in("slug", allowedSlugs);
    if (result.error) throw result.error;
    streams = Object.fromEntries((result.data || []).map(r => [r.slug, r.stream_url]));
  }
  return rows.map(f => ({...f, stream_url: streams[f.slug] || ""}));
}

export function useCatalogue() {
  const [films, setFilms] = useState<Film[]>(catalogueConnected ? [] : seedFilms);
  const [loading, setLoading] = useState(catalogueConnected);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!catalogueConnected) return;
    let active = true;
    readCatalogue().then(data => {if(active){setFilms(data);setError("");}}).catch(() => {
      if(active) setError("The catalogue could not be loaded. Please try again.");
    }).finally(() => {if(active)setLoading(false);});
    return () => {active=false;};
  }, [attempt]);
  return { films, loading, error, retry: () => { setLoading(true); setError(""); setAttempt(n => n + 1); } };
}
