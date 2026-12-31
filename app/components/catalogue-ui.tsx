"use client";
import Link from "next/link";
import { useState } from "react";
import type { Film, Filter } from "../lib/types";
import { collectionLabel, filterLabels, kindLabel, matchesFilter, imagePath, validStream } from "../lib/types";
import { useCatalogue } from "../lib/catalogue";
import { REQUIRE_VIEWER_ACCOUNT_FOR_PLAYBACK, requiresSignedPlayback } from "../lib/release";
import { signedPlayback } from "../lib/playback";
import { Player, type PlayerSource } from "./player";
import SiteHeader from "./header";
import {useViewer,resumePosition,loginHref,type Progress} from "./viewer";

export function FilmCard({film,progress}: {film: Film;progress?:Progress}) {
  return <Link className="film-card" href={"/film/"+encodeURIComponent(film.slug)}>
    <div className="card-image">{imagePath(film.thumbnail) ? <img src={imagePath(film.thumbnail)} alt="" loading="lazy"/> : <div className="missing-art"/>}<span className="card-badge">{film.status==="coming_soon" ? "COMING SOON" : film.is_free ? "FREE" : "PLUS"}</span><span className="card-play" aria-hidden="true">▶</span></div>
    {progress&&resumePosition(progress)>0&&<div className="resume-track" aria-label="Viewing progress"><div style={{width:Math.min(100,progress.position_seconds/progress.duration_seconds*100)+"%"}}/></div>}<div className="card-info"><h3>{film.title}</h3><p>{collectionLabel(film)}{film.year ? " · "+film.year : ""}</p></div>
  </Link>;
}
function Shelf({title,films,href,progress}:{title:string;films:Film[];href?:string;progress?:Progress[]}) {
  if(!films.length)return null;
  return <section className="shelf section-wrap"><div className="section-heading"><h2>{title}</h2>{href&&<Link className="text-link" href={href}>View all →</Link>}</div><div className="film-row">{films.map(f=><FilmCard key={f.slug} film={f} progress={progress?.find(p=>p.slug===f.slug)}/>)}</div></section>;
}
function CatalogueStatus({loading,error,retry}:{loading:boolean;error:string;retry:()=>void}) {
  if(loading) return <div className="notice" role="status">Loading catalogue…</div>;
  if(error) return <div className="notice" role="alert">{error} <button className="secondary-button" onClick={retry}>Try again</button></div>;
  return null;
}
function playable(film:Film) {return film.status==="published" && film.is_free && validStream(film.stream_url);}
function WatchActions({film,onWatch}:{film:Film;onWatch:(source:PlayerSource)=>void}){
 const v=useViewer();const [busy,setBusy]=useState(false),[watchBusy,setWatchBusy]=useState(false),[error,setError]=useState("");const start=resumePosition(v.progress.find(p=>p.slug===film.slug));const saved=v.list.includes(film.slug);
 async function watch(at:number){
   if(watchBusy)return;
   const ownerId=v.user?.id;
   if(!requiresSignedPlayback(film.slug)){onWatch({title:film.title,url:film.stream_url,slug:film.slug,ownerId,startAt:at});return;}
   if(!ownerId){setError("Please sign in to watch.");return;}
   setWatchBusy(true);setError("");
   try{const url=await signedPlayback(film.slug,ownerId);onWatch({title:film.title,url,slug:film.slug,ownerId,startAt:at});}
   catch(e){setError(e instanceof Error && e.name === "Error" ? e.message : "Secure playback is temporarily unavailable. Please try again.");}
   finally{setWatchBusy(false);}
 }
 async function toggle(){setBusy(true);setError("");try{await v.toggleList(film.slug);}catch{setError("Could not update My List. Please try again.");}finally{setBusy(false);}}
 return <>{film.status==="published"&&film.is_free?(v.ready&&REQUIRE_VIEWER_ACCOUNT_FOR_PLAYBACK&&!v.user?<Link className="primary-button" href={loginHref(film.slug)}>▶ Sign in to watch</Link>:v.ready&&(!REQUIRE_VIEWER_ACCOUNT_FOR_PLAYBACK||!!v.user)&&playable(film)?<><button className="primary-button" disabled={watchBusy} onClick={()=>watch(start)}>{watchBusy?"Preparing playback…":start?"▶ Continue watching":"▶ Watch now"}</button>{start>0&&<button className="secondary-button" disabled={watchBusy} onClick={()=>watch(0)}>Start from beginning</button>}</>:<span className="availability">{v.ready?"Playback unavailable":"Checking account…"}</span>):<span className="availability">{film.status==="coming_soon"?"Coming soon":"PLUS membership is not yet available"}</span>}
 {v.user?<button className="secondary-button" aria-pressed={saved} disabled={busy||!v.loaded||!!v.error} onClick={toggle}>{saved?"✓ In My List":"+ My List"}</button>:v.ready?<Link className="secondary-button" href={loginHref(film.slug)}>+ My List</Link>:null}{error&&<span className="watch-error" role="alert">{error}</span>}</>;
}
export function HomePage() {
  const {films,loading,error,retry}=useCatalogue();
  const viewer=useViewer();
  const [watching,setWatching]=useState<PlayerSource|null>(null);
  const published=films.filter(f=>f.status==="published");
  const featured=published.find(f=>f.featured)||published[0];
  const selectedHero=featured ? imagePath(featured.backdrop||featured.thumbnail) : "";
  return <div className="public-shell"><SiteHeader/>
    <main>
      {featured ? <section className="hero"><div className="hero-media">{selectedHero&&<img src={selectedHero} alt="" fetchPriority="high"/>}</div><div className="hero-gradient"/><div className="hero-content"><p className="eyebrow">{collectionLabel(featured)}</p><h1>{featured.title}</h1><div className="film-meta"><span>{kindLabel[featured.kind]}</span>{featured.year&&<span>{featured.year}</span>}{featured.language&&<span>{featured.language}</span>}<span className="hero-free">{featured.is_free?"Free":"PLUS"}</span></div>{featured.synopsis&&<p className="hero-synopsis">{featured.synopsis}</p>}<div className="actions"><WatchActions film={featured} onWatch={setWatching}/><Link className="secondary-button" href={"/film/"+featured.slug}>Film details</Link></div></div></section> :
      <section className="hero hero-empty"><div className="hero-media"><img src="/hero-banner.jpeg" alt=""/></div><div className="hero-gradient"/><div className="hero-content"><h1>BLACKBURN+</h1><p>Stories from South Africa and beyond.</p><Link className="primary-button" href="/browse">Explore films</Link></div></section>}
      <div className="section-wrap collection-strip"><Link href="/browse">All titles</Link><Link href="/feature-films">Feature films</Link><Link href="/short-films">Short films</Link><Link href="/browse?type=series">Series</Link><Link href="/doccies">Documentaries</Link><Link href="/waterloo-film-festival">Waterloo Film Festival</Link></div>
      <CatalogueStatus {...{loading,error,retry}}/>
      {!loading&&!error&&<>
        {viewer.user&&<Shelf title="Continue Watching" films={viewer.progress.filter(p=>resumePosition(p)>0).map(p=>published.find(f=>f.slug===p.slug&&f.is_free)).filter((f):f is Film=>!!f)} progress={viewer.progress} href="/my-list"/>}
        {viewer.user&&<Shelf title="My List" films={viewer.list.map(slug=>films.find(f=>f.slug===slug)).filter((f):f is Film=>!!f)} href="/my-list"/>}
        <Shelf title="BLACKBURN+ Originals" films={published.filter(f=>f.collection==="original")} href="/browse?type=original"/>
        <Shelf title="Waterloo Film Festival selections" films={published.filter(f=>f.collection==="festival")} href="/waterloo-film-festival"/>
        <Shelf title="Explore the catalogue" films={published} href="/browse"/>
        <Shelf title="Coming soon" films={films.filter(f=>f.status==="coming_soon")} href="/browse?type=coming_soon"/>
      </>}
      <section className="section-wrap platform-promo"><div><p className="eyebrow">BLACKBURN+</p><h2>Your home for independent cinema.</h2><p>Watch, discover and celebrate stories from our filmmakers.</p><button className="secondary-button" onClick={()=>setWatching({title:"BLACKBURN+ trailer",url:"/hero.mp4",local:true})}>▶ Watch platform trailer</button></div><img src="/hero-banner.jpeg" alt="BLACKBURN+ promotional artwork" loading="lazy"/></section>
    </main>
    {watching&&(!watching.ownerId||viewer.user?.id===watching.ownerId)&&<Player key={watching.url} source={watching} onClose={()=>setWatching(null)}/>}
  </div>;
}

const browseFilters:Filter[]=["all","film","feature","short","series","documentary","original","festival","podcast","reality","animation","coming_soon"];
export function BrowsePage({initialFilter="all",initialQuery=""}:{initialFilter?:Filter;initialQuery?:string}) {
  const {films,loading,error,retry}=useCatalogue();
  const [filter,setFilter]=useState<Filter>(initialFilter);
  const [query,setQuery]=useState(initialQuery);
  const [sort,setSort]=useState("featured");
  const matches=films.filter(f=>matchesFilter(f,filter)&&[f.title,f.synopsis,f.director,f.cast,f.language,collectionLabel(f),kindLabel[f.kind]].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  if(sort==="a-z")matches.sort((a,b)=>a.title.localeCompare(b.title));
  if(sort==="year")matches.sort((a,b)=>(b.year||0)-(a.year||0));
  return <div className="public-shell"><SiteHeader/><main className="section-wrap browse-page"><div className="browse-title"><div><p className="eyebrow">EXPLORE BLACKBURN+</p><h1>{filterLabels[filter]}</h1></div><label className="sort-label">Sort by <select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Catalogue order</option><option value="a-z">Title A–Z</option><option value="year">Release year</option></select></label></div>
    <label className="browse-search"><span>Search titles, cast or directors</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search films…"/></label>
    <div className="filter-list" aria-label="Filter titles">{browseFilters.map(f=><button type="button" key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{filterLabels[f]}</button>)}</div>
    <CatalogueStatus {...{loading,error,retry}}/>
    {!loading&&!error&&<><p className="results-count">{matches.length} {matches.length===1?"title":"titles"}</p>{matches.length?<div className="catalogue-grid">{matches.map(f=><FilmCard key={f.slug} film={f}/>)}</div>:<div className="notice"><h2>No titles found.</h2><p>{query.trim()?"Try another search or clear your filters.":"There are no published titles in this category yet."}</p><button className="secondary-button" onClick={()=>{setFilter("all");setQuery("");}}>Browse all titles</button></div>}</>}
  </main></div>;
}
export function FilmDetails({slug}:{slug:string}) {
  const {films,loading,error,retry}=useCatalogue();
  const viewer=useViewer();
  const [watching,setWatching]=useState<PlayerSource|null>(null);
  const film=films.find(f=>f.slug===slug);
  const fields=film?[["Director",film.director],["Cast",film.cast],["Language",film.language],["Subtitles",film.subtitle_languages],["Age classification",film.age_rating]]:[], currentFields=fields.filter(([,value])=>value);
  if(!film)return <div className="public-shell"><SiteHeader/><main className="section-wrap browse-page"><CatalogueStatus {...{loading,error,retry}}/>{!loading&&!error&&<div className="notice"><h1>Title not available</h1><p>This title may no longer be in the catalogue.</p><Link className="primary-button" href="/browse">Browse films</Link></div>}</main></div>;
  return <div className="public-shell"><SiteHeader/><main><section className="hero detail-hero"><div className="hero-media">{imagePath(film.backdrop||film.thumbnail)&&<img src={imagePath(film.backdrop||film.thumbnail)} alt=""/>}</div><div className="hero-gradient"/><div className="hero-content"><Link className="breadcrumb" href="/browse">← Browse catalogue</Link><p className="eyebrow">{collectionLabel(film)}</p><h1>{film.title}</h1><div className="film-meta"><span>{kindLabel[film.kind]}</span>{film.year&&<span>{film.year}</span>}{film.runtime_minutes&&<span>{film.runtime_minutes} min</span>}{film.age_rating&&<span>{film.age_rating}</span>}<span>{film.status==="coming_soon"?"Coming soon":film.is_free?"Free":"PLUS"}</span></div>{film.synopsis&&<p className="hero-synopsis">{film.synopsis}</p>}<div className="actions"><WatchActions film={film} onWatch={setWatching}/>{validStream(film.trailer_url)&&<button className="secondary-button" onClick={()=>setWatching({title:film.title+" · Trailer",url:film.trailer_url})}>▶ Watch trailer</button>}</div></div></section>
    {!!currentFields.length&&<section className="section-wrap film-information"><h2>Film information</h2><dl>{currentFields.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>}
    <Shelf title="More to discover" films={films.filter(f=>f.slug!==film.slug&&f.status==="published")} href="/browse"/></main>{watching&&(!watching.ownerId||viewer.user?.id===watching.ownerId)&&<Player source={watching} key={watching.url} onClose={()=>setWatching(null)}/>}</div>;
}
