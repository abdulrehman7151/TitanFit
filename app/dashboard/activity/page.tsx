import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import prisma from "@/lib/prisma";

type Range = "today"|"yesterday"|"7d"|"30d"|"month"|"last-month"|"custom"|"all";
type Type = "all"|"payments"|"members";
const ranges:{value:Range;label:string}[]=[
 {value:"today",label:"Today"},{value:"yesterday",label:"Yesterday"},
 {value:"7d",label:"Last 7 days"},{value:"30d",label:"Last 30 days"},
 {value:"month",label:"This month"},{value:"last-month",label:"Last month"},
 {value:"custom",label:"Custom"},{value:"all",label:"All time"}];
const types:{value:Type;label:string}[]=[
 {value:"all",label:"All activity"},{value:"payments",label:"Payments"},
 {value:"members",label:"New members"}];

function pktParts(d=new Date()){
 const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d);
 const g=(t:string)=>Number(p.find(x=>x.type===t)?.value);
 return {y:g("year"),m:g("month")-1,d:g("day")};
}
function pktStart(y:number,m:number,d:number){return new Date(Date.UTC(y,m,d)-5*3600_000)}
function parseDate(s?:string){
 if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
 const [y,m,d]=s.split("-").map(Number); const dt=pktStart(y,m-1,d);
 return isNaN(dt.getTime())?null:dt;
}
function bounds(range:Range,from?:string,to?:string){
 const {y,m,d}=pktParts(); const today=pktStart(y,m,d), day=86400_000;
 switch(range){
  case "today": return {gte:today,lt:new Date(today.getTime()+day)};
  case "yesterday": return {gte:new Date(today.getTime()-day),lt:today};
  case "7d": return {gte:new Date(today.getTime()-6*day),lt:new Date(today.getTime()+day)};
  case "30d": return {gte:new Date(today.getTime()-29*day),lt:new Date(today.getTime()+day)};
  case "month": return {gte:pktStart(y,m,1),lt:pktStart(y,m+1,1)};
  case "last-month": return {gte:pktStart(y,m-1,1),lt:pktStart(y,m,1)};
  case "custom": {const a=parseDate(from),b=parseDate(to);
    if(a&&b&&a<=b)return{gte:a,lt:new Date(b.getTime()+day)};
    if(a)return{gte:a}; if(b)return{lt:new Date(b.getTime()+day)}; return undefined;}
  default: return undefined;
 }
}
const money=(n:number)=>`Rs. ${n.toLocaleString("en-PK",{maximumFractionDigits:2})}`;
const fmt=(d:Date)=>d.toLocaleString("en-PK",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit",timeZone:"Asia/Karachi"});
const chip=(active:boolean)=>`min-h-11 shrink-0 rounded-full border px-4 py-2.5 text-sm font-medium transition ${active?"border-[#343D4C] bg-[#343D4C] text-white":"border-[#E1E3DE] bg-white text-[#5F6875] hover:border-[#B9C0C8]"}`;

export default async function ActivityPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const user=await getAuthenticatedUser(); if(!user)redirect("/login");
 const sp=await searchParams; const one=(k:string)=>Array.isArray(sp[k])?sp[k][0]:sp[k];
 const range=(ranges.some(r=>r.value===one("range"))?one("range"):"30d") as Range;
 const type=(types.some(t=>t.value===one("type"))?one("type"):"all") as Type;
 const from=one("from")||"",to=one("to")||""; const date=bounds(range,from,to);
 const href=(r:Range,t:Type)=>{const q=new URLSearchParams({range:r,type:t});
   if(r==="custom"){if(from)q.set("from",from);if(to)q.set("to",to)} return `/dashboard/activity?${q}`};
 const [payments,members]=await Promise.all([
  type==="members"?Promise.resolve([]):prisma.gymPayment.findMany({
   where:{gymMember:{is:{gymOwnerId:user.id}},...(date?{paidAt:date}:{})},
   orderBy:{paidAt:"desc"},take:100,
   select:{id:true,amount:true,paidAt:true,gymMember:{select:{name:true}}}}),
  type==="payments"?Promise.resolve([]):prisma.gymMember.findMany({
   where:{gymOwnerId:user.id,...(date?{createdAt:date}:{})},
   orderBy:{createdAt:"desc"},take:100,select:{id:true,name:true,createdAt:true}}),
 ]);
 const total=payments.reduce((s,p)=>s+p.amount.toNumber(),0);
 const activities=[
  ...payments.map(p=>({id:`p-${p.id}`,title:"Payment received",detail:`${p.gymMember.name} paid ${money(p.amount.toNumber())}`,at:p.paidAt,label:"Payment",color:"bg-[#EEF1F7] text-[#485C7B]"})),
  ...members.map(m=>({id:`m-${m.id}`,title:"New member registered",detail:m.name,at:m.createdAt,label:"New member",color:"bg-[#EAF4EF] text-[#37795A]"})),
 ].sort((a,b)=>b.at.getTime()-a.at.getTime()).slice(0,100);

 return <main className="mx-auto max-w-5xl">
  <div className="mb-6"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7B8491]">Gym workspace</p>
   <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Activity</h1>
   <p className="mt-2 text-sm text-[#737B87]">Filter payments and new members by date.</p></div>

  <section aria-label="Activity filters" className="mb-5 rounded-2xl border border-[#E5E6E1] bg-white p-4 shadow-[0_12px_36px_rgba(24,29,37,0.04)] sm:p-5">
   <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#8B929B]">Date</p>
   <div className="flex gap-2 overflow-x-auto pb-1">{ranges.map(r=>
     <Link key={r.value} href={href(r.value,type)} aria-current={range===r.value?"page":undefined} className={chip(range===r.value)}>{r.label}</Link>)}</div>
   {range==="custom"&&<form method="get" className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
     <input type="hidden" name="range" value="custom"/><input type="hidden" name="type" value={type}/>
     <label className="text-sm font-medium text-[#5F6875]">From<input type="date" name="from" defaultValue={from} max={to||undefined} className="mt-1 min-h-11 w-full rounded-xl border border-[#E1E3DE] px-3 text-base"/></label>
     <label className="text-sm font-medium text-[#5F6875]">To<input type="date" name="to" defaultValue={to} min={from||undefined} className="mt-1 min-h-11 w-full rounded-xl border border-[#E1E3DE] px-3 text-base"/></label>
     <button className="min-h-11 rounded-xl bg-[#343D4C] px-5 font-medium text-white">Apply</button></form>}
   <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-[#8B929B]">Type</p>
   <div className="flex flex-wrap gap-2">{types.map(t=>
     <Link key={t.value} href={href(range,t.value)} aria-current={type===t.value?"page":undefined} className={chip(type===t.value)}>{t.label}</Link>)}</div>
   {(range!=="30d"||type!=="all")&&<Link href="/dashboard/activity" className="mt-4 inline-block text-sm font-medium text-[#485C7B] underline">Clear filters</Link>}
  </section>

  <div className="mb-5 grid grid-cols-3 gap-3">
   {[["Results",activities.length],["Payments",`${payments.length} · ${money(total)}`],["New members",members.length]].map(([l,v])=>
    <div key={l} className="rounded-2xl border border-[#E5E6E1] bg-white p-4"><p className="text-xs text-[#8B929B]">{l}</p><p className="mt-1 break-words font-semibold text-[#343D4C]">{v}</p></div>)}
  </div>

  <section aria-label="Filtered gym activity" className="overflow-hidden rounded-2xl border border-[#E5E6E1] bg-white shadow-[0_12px_36px_rgba(24,29,37,0.04)]">
   {activities.length===0?<div className="px-6 py-16 text-center"><p className="font-medium text-[#343D4C]">No activity in this filter.</p>
     <p className="mt-2 text-sm text-[#8B929B]">Try another date range or type.</p></div>
   :<ul className="divide-y divide-[#F0F0ED]">{activities.map(a=>
     <li key={a.id} className="flex items-start gap-3 px-4 py-5 sm:gap-4 sm:px-6">
      <span className={`mt-0.5 shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${a.color}`}>{a.label}</span>
      <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-[#343D4C]">{a.title}</p>
       <p className="mt-1 break-words text-sm text-[#737B87]">{a.detail}</p>
       <time dateTime={a.at.toISOString()} className="mt-1 block text-xs text-[#8B929B] sm:hidden">{fmt(a.at)}</time></div>
      <time dateTime={a.at.toISOString()} className="hidden shrink-0 text-right text-xs text-[#8B929B] sm:block">{fmt(a.at)}</time>
     </li>)}</ul>}
  </section>
 </main>;
}
