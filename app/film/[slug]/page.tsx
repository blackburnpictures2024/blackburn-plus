import { Suspense } from "react";
import { FilmDetails } from "../../components/catalogue-ui";
import { seedFilms } from "../../lib/seed";
export function generateStaticParams(){return seedFilms.map(f=>({slug:f.slug}));}
async function FilmRoute({params}:{params:Promise<{slug:string}>}){const {slug}=await params;return <FilmDetails key={slug} slug={slug}/>;}
export default function Page({params}:{params:Promise<{slug:string}>}){return <Suspense fallback={<div className="notice">Loading film…</div>}><FilmRoute params={params}/></Suspense>;}
