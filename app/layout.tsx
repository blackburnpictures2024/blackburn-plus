import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
const geistSans=Geist({variable:"--font-geist-sans",subsets:["latin"]});
const geistMono=Geist_Mono({variable:"--font-geist-mono",subsets:["latin"]});
export const metadata:Metadata={title:"BLACKBURN PLUS | Independent Cinema",description:"Discover BLACKBURN+ Originals and films from the Waterloo Film Festival."};
export default function RootLayout({children}:LayoutProps<"/">){return <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}><body>{children}<footer className="site-footer"><div><img src="/logo.png" alt="BLACKBURN+"/><p>© 2026 Blackburn Plus. All rights reserved.</p></div><div><Link href="/browse">Catalogue</Link><Link href="/admin">Staff access</Link></div></footer></body></html>;}
