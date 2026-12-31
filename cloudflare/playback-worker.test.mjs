import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./playback-worker.mjs";

const origin = "https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com";
const uid = "a".repeat(32);
const token = "header.payload.signature";
const auth = "Bearer viewer.test.signature";
const verified = { id: "test-viewer", is_anonymous:false, email_confirmed_at:"2026-12-31T00:00:00Z" };
function req(body = {slug:"your-neighbourhood"}, authorization = auth) {
  return new Request("https://worker.example/playback", {method:"POST",headers:{"Content-Type":"application/json",Authorization:authorization},body:JSON.stringify(body)});
}
function mocks(t, {user=verified, authStatus=200, titles=[{slug:"your-neighbourhood",status:"published",is_free:true}], rows=[{stream_url:origin+"/"+uid+"/iframe"}], signed=token}={}) {
  const called=[]; let signing=0;
  t.mock.method(globalThis,"fetch",async (url,opts)=>{
    assert.equal(opts.headers.Authorization,auth);
    assert.equal(opts.redirect,"error");
    called.push(url);
    if(url.includes("/auth/v1/user"))return Response.json(user,{status:authStatus});
    if(url.includes("/bb_titles?"))return Response.json(titles);
    if(url.includes("/bb_playback?"))return Response.json(rows);
    throw Error("Unexpected request");
  });
  const env={STREAM:{video(id){assert.equal(id,uid);return {async generateToken(options){signing++;assert.equal(options.downloadable,false);assert.ok(options.expiresAt.getTime() >= Date.now()+14399000);return signed;}};}}};
  return {env,called,signCount:()=>signing};
}
test("guest is denied before any Supabase or Stream call",async t=>{
  const m=mocks(t);
  const r=await worker.fetch(req(undefined,""),m.env);
  assert.equal(r.status,401);assert.equal(m.called.length,0);assert.equal(m.signCount(),0);
});
test("invalid/expired JWT does not sign",async t=>{
  const m=mocks(t,{authStatus:401});
  assert.equal((await worker.fetch(req(),m.env)).status,401);assert.equal(m.called.length,1);assert.equal(m.signCount(),0);
});
test("unverified viewer denied",async t=>{
  const m=mocks(t,{user:{...verified,email_confirmed_at:null}});
  assert.equal((await worker.fetch(req(),m.env)).status,403);assert.equal(m.signCount(),0);
});
test("anonymous viewer denied",async t=>{
  const m=mocks(t,{user:{...verified,is_anonymous:true}});
  assert.equal((await worker.fetch(req(),m.env)).status,403);assert.equal(m.signCount(),0);
});
test("non-free, unpublished and missing titles denied",async t=>{
  const m=mocks(t,{titles:[{slug:"your-neighbourhood",status:"draft",is_free:false}]});
  assert.equal((await worker.fetch(req(),m.env)).status,404);assert.equal(m.signCount(),0);
});
test("foreign customer URL is refused",async t=>{
  const m=mocks(t,{rows:[{stream_url:"https://customer-other.cloudflarestream.com/"+uid+"/iframe"}]});
  assert.equal((await worker.fetch(req(),m.env)).status,404);assert.equal(m.signCount(),0);
});
test("valid verified viewer receives only a signed four-hour URL",async t=>{
  const m=mocks(t);
  const r=await worker.fetch(req(),m.env);
  assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"private, no-store");
  assert.equal((await r.json()).url,origin+"/"+token+"/iframe");
  assert.equal(m.signCount(),1);
  assert.ok(m.called[1].includes("status=eq.published&is_free=eq.true"));
});
test("token signing failure never returns a raw URL",async t=>{
  const m=mocks(t,{signed:"not-a-token"});
  const r=await worker.fetch(req(),m.env);
  assert.equal(r.status,503);assert.ok(!("url" in await r.json()));
});
test("arbitrary UID is not accepted as a substitute for a slug lookup",async t=>{
  const m=mocks(t,{titles:[]});
  assert.equal((await worker.fetch(req({slug:uid}),m.env)).status,404);
  assert.equal(m.signCount(),0);
});
