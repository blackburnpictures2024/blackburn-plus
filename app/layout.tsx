import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
const geistSans=Geist({variable:"--font-geist-sans",subsets:["latin"]});
const geistMono=Geist_Mono({variable:"--font-geist-mono",subsets:["latin"]});
export const metadata:Metadata={title:"BLACKBURN PLUS | Independent Cinema",description:"Discover BLACKBURN+ Originals and films from the Waterloo Film Festival."};
// The original BLACKBURN+ ident is shown once on entering the public site.
// Viewer sign-in is not yet active; the trigger can be moved to auth later.
const welcomeBoot="(()=>{try{const root=document.documentElement;if(/^\\/admin(?:\\/|$)/.test(location.pathname)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;if(sessionStorage.getItem('bb-welcome-seen-v1'))return;sessionStorage.setItem('bb-welcome-seen-v1','1');root.setAttribute('data-bb-welcome','show');window.setTimeout(()=>root.setAttribute('data-bb-welcome','seen'),2100);}catch{}})();";
export default function RootLayout({children}:LayoutProps<"/">){return <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:welcomeBoot}}/></head><body><div className="bb-welcome" aria-hidden="true"><img src="/logo.png" alt="" fetchPriority="high"/></div><div id="bb-site-content">{children}<footer className="site-footer"><div><img src="/logo.png" alt="BLACKBURN+"/><p>© 2026 Blackburn Plus. All rights reserved.</p></div><div><Link href="/browse">Catalogue</Link><Link href="/admin">Staff access</Link></div></footer></div></body></html>;}
