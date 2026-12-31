export const kinds = ["film", "feature", "short", "series", "documentary", "podcast", "reality", "animation"] as const;
export type Kind = typeof kinds[number];
export const kindLabel: Record<Kind,string> = {film:"Film",feature:"Feature film",short:"Short film",series:"Series",documentary:"Documentary",podcast:"Podcast",reality:"Reality",animation:"Animation"};
export type Film = {
  slug: string;
  title: string;
  collection: "original" | "festival" | "independent";
  kind: Kind;
  year: number | null;
  synopsis: string;
  thumbnail: string;
  backdrop: string;
  director: string;
  cast: string;
  runtime_minutes: number | null;
  age_rating: string;
  language: string;
  subtitle_languages: string;
  trailer_url: string;
  is_free: boolean;
  status: "draft" | "published" | "coming_soon" | "archived";
  featured: boolean;
  display_order: number;
  stream_url: string;
};

export const collectionLabel = (f: Film) => f.collection === "original" ? "BLACKBURN+ Original" : f.collection === "festival" ? "Waterloo Film Festival" : "Independent cinema";
export const allowedFilters = ["all", "film", "feature", "short", "series", "documentary", "podcast", "reality", "animation", "festival", "original", "coming_soon"] as const;
export type Filter = typeof allowedFilters[number];
export const filterLabels: Record<Filter, string> = {all:"All titles",film:"Films",feature:"Feature films",short:"Short films",series:"Series",documentary:"Documentaries",podcast:"Podcast",reality:"Reality",animation:"Animation",festival:"Waterloo Film Festival",original:"BLACKBURN+ Originals",coming_soon:"Coming soon"};
export function matchesFilter(f: Film, filter: Filter) {
  if (filter === "all") return true;
  if (filter === "film") return f.kind === "film" || f.kind === "feature" || f.kind === "short";
  if (filter === "festival" || filter === "original") return f.collection === filter;
  if (filter === "coming_soon") return f.status === filter;
  return f.kind === filter;
}
export function validStream(value: string) {
  return /^https:\/\/customer-[a-z0-9]+\.cloudflarestream\.com\/[a-f0-9]{32}\/iframe$/.test(value);
}
export function validImage(value: string) {
  return !value || (/^\/(?!\/)[\w.\/-]+\.(?:jpe?g|png|webp|avif)$/i.test(value) && !value.includes("..")) || /^https:\/\/[^\s]+$/i.test(value);
}
export const imagePath = (value: string) => value && validImage(value) ? value : "";
export function streamFromInput(input: string) {
  const v=input.trim();
  if (/^[a-f0-9]{32}$/.test(v)) return "https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com/"+v+"/iframe";
  return v;
}

// Signed URLs must belong to our own Stream account. Never accept arbitrary iframes.
export function validSignedStream(value: unknown): value is string {
  return typeof value === "string" && value.length <= 8192 && /^https:\/\/customer-3i7s1ri7gs1vb7n1\.cloudflarestream\.com\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\/iframe$/.test(value);
}
