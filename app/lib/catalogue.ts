"use client";
import {useEffect,useState} from "react";
import type {Film} from "./types";
import {getSupabase} from "./supabase";
import {useViewer} from "../components/viewer";
import { REQUIRE_VIEWER_ACCOUNT_FOR_PLAYBACK } from "./release";
export async function readCatalogue(admin=false,includePlayback=true):Promise<Film[]>{
 const db=getSupabase();if(!db)throw Error("Catalogue connection unavailable.");
 let query=db.from("bb_titles").select("*").order("display_order").order("title");if(!admin)query=query.in("status",["published","coming_soon"]);
 const {data,error}=await query;if(error)throw error;const rows=(data||[]) as Omit<Film,"stream_url">[];
 const slugs=rows.filter(f=>admin||(includePlayback&&f.is_free&&f.status==="published")).map(f=>f.slug);let streams:Record<string,string>={};
 if(slugs.length){const result=await db.from("bb_playback").select("slug,stream_url").in("slug",slugs);if(result.error)throw result.error;streams=Object.fromEntries((result.data||[]).map(r=>[r.slug,r.stream_url]));}
 return rows.map(f=>({...f,stream_url:streams[f.slug]||""}));
}
export function useCatalogue(){const {ready,user}=useViewer();const [films,setFilms]=useState<Film[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);const id=user?.id||"";
 useEffect(()=>{if(!ready)return;let active=true;setLoading(true);setError("");setFilms([]);readCatalogue(false,!REQUIRE_VIEWER_ACCOUNT_FOR_PLAYBACK||!!id).then(f=>{if(active)setFilms(f);}).catch(()=>{if(active)setError("The catalogue could not be loaded. Please try again.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[ready,id,attempt]);
 return {films,loading,error,retry:()=>setAttempt(n=>n+1)};
}
