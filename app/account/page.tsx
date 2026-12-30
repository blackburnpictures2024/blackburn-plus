import type {Metadata} from "next";
import {Suspense} from "react";
import {AccountPage} from "../components/account-ui";

export const metadata:Metadata={title:"Your account | BLACKBURN+"};
type AccountParams=Promise<{next?:string|string[];mode?:string|string[]}>;

async function AccountRoute({searchParams}:{searchParams:AccountParams}){
  const p=await searchParams;
  const next=typeof p.next==="string"&&(/^\/film\/[a-z0-9-]+$/.test(p.next)||p.next==="/my-list"||p.next==="/browse")?p.next:"/";
  const mode=p.mode==="reset"?"reset":"login";
  return <AccountPage key={mode+":"+next} next={next} initialMode={mode}/>;
}
export default function Page({searchParams}:{searchParams:AccountParams}){
  return <Suspense fallback={<main className="section-wrap account-page"><p className="notice" role="status">Loading your account…</p></main>}>
    <AccountRoute searchParams={searchParams}/>
  </Suspense>;
}
