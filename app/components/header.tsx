"use client";
import Link from "next/link";
import { useState } from "react";
import {useViewer} from "./viewer";
export default function SiteHeader() {
  const [showMembership, setShowMembership]=useState(false);
  const viewer=useViewer();
  return <>
    <header className="site-header">
      <div className="nav-inner">
        <Link className="brand" href="/" aria-label="BLACKBURN PLUS home"><img src="/logo.png" alt="BLACKBURN+"/></Link>
        <nav aria-label="Main navigation" className="primary-nav"><Link href="/">Home</Link><Link href="/browse?type=film">Films</Link><Link href="/browse?type=series">Series</Link><Link href="/browse?type=documentary">Documentaries</Link><Link href="/waterloo-film-festival">Festival</Link></nav>
        <form className="search-form" action="/browse" method="get" role="search"><input name="q" aria-label="Search catalogue" placeholder="Search titles" type="search" required/><button aria-label="Submit search" type="submit">Search</button></form>
        {viewer.ready&&<div className="viewer-nav">{viewer.user?<><Link className="viewer-list-link" href="/my-list">My List</Link><Link className="viewer-profile" href="/account" aria-label="Your profile">{(viewer.name||"V").slice(0,1).toUpperCase()}</Link></>:<Link className="viewer-signin" href="/account">Sign in</Link>}</div>}
        <button className="join-button" onClick={()=>setShowMembership(true)}>PLUS · R49/mo</button>
      </div>
    </header>
    {showMembership && <div className="membership-backdrop" onClick={()=>setShowMembership(false)}><section role="dialog" aria-modal="true" aria-labelledby="membership-title" className="membership-dialog" onClick={e=>e.stopPropagation()}>
      <button className="close-button" onClick={()=>setShowMembership(false)} aria-label="Close membership information">×</button><p className="eyebrow">BLACKBURN+</p><h2 id="membership-title">Membership is coming.</h2><p>Planned membership: R49 per month. During the current testing phase, available films marked Free can be watched without a subscription.</p><p>Free viewer accounts are active during testing. Paid subscriptions are coming later.</p><button className="primary-button" onClick={()=>setShowMembership(false)}>Explore the catalogue</button>
    </section></div>}
  </>;
}
