import { Suspense } from "react";
import { BrowsePage } from "../components/catalogue-ui";
import { allowedFilters, type Filter } from "../lib/types";
type Params = Promise<{type?:string|string[];q?:string|string[]}>;
async function BrowseRoute({searchParams}:{searchParams:Params}) {
  const p=await searchParams;
  const filter=typeof p.type==="string" && allowedFilters.includes(p.type as Filter) ? p.type as Filter : "all";
  return <BrowsePage key={filter+":"+String(p.q||"")} initialFilter={filter} initialQuery={typeof p.q==="string"?p.q:""}/>;
}
export default function Page({searchParams}:{searchParams:Params}) {return <Suspense fallback={<div className="notice">Loading catalogue…</div>}><BrowseRoute searchParams={searchParams}/></Suspense>;}
