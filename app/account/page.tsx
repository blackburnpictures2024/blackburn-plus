import type {Metadata} from "next";
import {AccountPage} from "../components/account-ui";
export const metadata:Metadata={title:"Your account | BLACKBURN+"};
export default async function Page({searchParams}:{searchParams:Promise<{next?:string;mode?:string}>}){const p=await searchParams;const next=typeof p.next==="string"&&(/^\/film\/[a-z0-9-]+$/.test(p.next)||p.next==="/my-list"||p.next==="/browse")?p.next:"/";return <AccountPage next={next} initialMode={p.mode==="reset"?"reset":"login"}/>;}
