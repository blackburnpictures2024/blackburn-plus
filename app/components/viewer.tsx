"use client";
import {createContext,useContext,useEffect,useRef,useState,useCallback,type ReactNode} from "react";
import type {User} from "@supabase/supabase-js";
import {getSupabase} from "../lib/supabase";
export type Progress={slug:string;position_seconds:number;duration_seconds:number;completed:boolean;updated_at:string};
type ViewerData={owner:string;name:string;list:string[];progress:Progress[];loaded:boolean;error:string};
const blank:ViewerData={owner:"",name:"",list:[],progress:[],loaded:false,error:""};
type Viewer={ready:boolean;user:User|null;name:string;list:string[];progress:Progress[];loaded:boolean;error:string;saveName:(name:string)=>Promise<void>;toggleList:(slug:string)=>Promise<void>;saveProgress:(slug:string,position:number,duration:number,ended?:boolean)=>Promise<void>;removeProgress:(slug:string)=>Promise<void>;signOut:()=>Promise<void>;reload:()=>void};
const Context=createContext<Viewer|null>(null);
export function useViewer(){const v=useContext(Context);if(!v)throw Error("Viewer provider missing");return v;}
function registered(user:User|null|undefined):User|null{return user?.email&&user.email_confirmed_at&&!user.is_anonymous?user:null;}
function fallbackName(user:User){const name=typeof user.user_metadata?.display_name==="string"?user.user_metadata.display_name.trim().slice(0,60):"";return name||"Viewer";}
export function ViewerProvider({children}:{children:ReactNode}){
 const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false),[data,setData]=useState<ViewerData>(blank),[attempt,setAttempt]=useState(0);
 const current=useRef(""); const db=getSupabase();
 useEffect(()=>{if(!db){setReady(true);return;}let active=true;function set(next:User|null|undefined){if(!active)return;const viewer=registered(next);current.current=viewer?.id||"";setUser(viewer);setReady(true);if(!viewer)setData(blank);}
 const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>set(session?.user));
 void db.auth.getSession().then(({data,error})=>{if(error)set(null);else set(data.session?.user);}).catch(()=>set(null));
 return()=>{active=false;subscription.unsubscribe();};},[db]);
 const id=user?.id||"";
 useEffect(()=>{if(!id||!user||!db)return;let active=true;setData({...blank,owner:id,name:fallbackName(user)});
 async function fetchViewer(){if(!db||!user)return;try{const [profile,list,progress]=await Promise.all([db.from("bb_viewer_profiles").select("display_name").eq("user_id",id).maybeSingle(),db.from("bb_watchlist").select("slug").eq("user_id",id).order("added_at",{ascending:false}),db.from("bb_view_progress").select("slug,position_seconds,duration_seconds,completed,updated_at").eq("user_id",id).order("updated_at",{ascending:false})]);
 if(profile.error||list.error||progress.error)throw profile.error||list.error||progress.error;let name=profile.data?.display_name||fallbackName(user);
 if(!profile.data){const create=await db.from("bb_viewer_profiles").upsert({user_id:id,display_name:name},{onConflict:"user_id",ignoreDuplicates:true});if(create.error)throw create.error;}
 if(active&&current.current===id)setData({owner:id,name,list:(list.data||[]).map(r=>r.slug),progress:(progress.data||[]) as Progress[],loaded:true,error:""});
 }catch{if(active&&current.current===id)setData(d=>({...d,loaded:true,error:"Your saved activity could not be loaded. Please try again."}));}}
 void fetchViewer();return()=>{active=false;};},[id,attempt,db]); // Profile data is reloaded only when the account changes or user retries.
 const owned=data.owner===id&&!!id?data:blank;
 const checked=()=>{if(!db||!id||current.current!==id)throw Error("Sign in to continue.");return db;};
 async function saveName(value:string){const name=value.trim();if(!name||name.length>60)throw Error("Enter a name between 1 and 60 characters.");const {error}=await checked().from("bb_viewer_profiles").upsert({user_id:id,display_name:name,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error)throw error;if(current.current===id)setData(d=>({...d,name}));}
 async function toggleList(slug:string){if(!owned.loaded||owned.error)throw Error("Reload your saved activity first.");const client=checked();const saved=owned.list.includes(slug);const result=saved?await client.from("bb_watchlist").delete().eq("user_id",id).eq("slug",slug):await client.from("bb_watchlist").upsert({user_id:id,slug},{onConflict:"user_id,slug",ignoreDuplicates:true});if(result.error)throw result.error;if(current.current===id)setData(d=>({...d,list:saved?d.list.filter(s=>s!==slug):[slug,...d.list.filter(s=>s!==slug)]}));}
 const saveProgress=useCallback(async(slug:string,position:number,duration:number,ended=false)=>{if(!db||!id||current.current!==id||!Number.isFinite(position)||!Number.isFinite(duration)||duration<1||duration>86400)return;const length=Math.ceil(duration);const time=Math.max(0,Math.min(length,Math.floor(position)));const row:Progress={slug,position_seconds:time,duration_seconds:length,completed:ended||time/length>=.95,updated_at:new Date().toISOString()};const result=await db.from("bb_view_progress").upsert({user_id:id,...row},{onConflict:"user_id,slug"});if(result.error)throw result.error;if(current.current===id)setData(d=>d.owner===id?({...d,progress:[row,...d.progress.filter(p=>p.slug!==slug)]}):d);},[db,id]);
 async function removeProgress(slug:string){const {error}=await checked().from("bb_view_progress").delete().eq("user_id",id).eq("slug",slug);if(error)throw error;if(current.current===id)setData(d=>({...d,progress:d.progress.filter(p=>p.slug!==slug)}));}
 async function signOut(){const {error}=await checked().auth.signOut();if(error)throw error;}
 return <Context.Provider value={{ready,user,name:owned.name,list:owned.list,progress:owned.progress,loaded:owned.loaded,error:owned.error,saveName,toggleList,saveProgress,removeProgress,signOut,reload:()=>setAttempt(x=>x+1)}}>{children}</Context.Provider>;
}
export function resumePosition(progress:Progress|undefined){return progress&&!progress.completed&&progress.position_seconds>=10&&progress.position_seconds/progress.duration_seconds<.95?progress.position_seconds:0;}
export function loginHref(slug?:string){return "/account"+(slug?"?next="+encodeURIComponent("/film/"+slug):"");}
