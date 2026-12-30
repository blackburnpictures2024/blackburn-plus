"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { getSupabase } from "../lib/supabase";
import { readCatalogue } from "../lib/catalogue";
import { Film, kinds, kindLabel, collectionLabel, validImage, validStream, streamFromInput, imagePath } from "../lib/types";

const emptyFilm:Film={slug:"",title:"",collection:"independent",kind:"film",year:null,synopsis:"",thumbnail:"",backdrop:"",director:"",cast:"",runtime_minutes:null,age_rating:"",language:"",subtitle_languages:"",trailer_url:"",stream_url:"",is_free:true,status:"draft",featured:false,display_order:100};
const slugify=(title:string)=>title.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,100).replace(/-$/,"");
const errMessage=(e:unknown)=>e&&typeof e==="object"&&"message" in e?String(e.message):"The request could not be completed.";
type AuthState="loading"|"unconfigured"|"signed-out"|"denied"|"authorized";

export default function AdminPage() {
  const [auth,setAuth]=useState<AuthState>("loading");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [userEmail,setUserEmail]=useState("");
  const [films,setFilms]=useState<Film[]>([]);
  const [form,setForm]=useState<Film>({...emptyFilm});
  const [editingSlug,setEditingSlug]=useState("");
  const [filter,setFilter]=useState("");
  const [busy,setBusy]=useState(false);
  const [uploading,setUploading]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [dirty,setDirty]=useState(false);
  const db = getSupabase();

  async function loadStaff() {
    if(!db){setAuth("unconfigured");return;}
    const {data:{user},error:authError}=await db.auth.getUser();
    if(authError||!user){setAuth("signed-out");return;}
    setUserEmail(user.email||"Staff");
    const {data,error:membershipError}=await db.from("bb_admins").select("user_id").eq("user_id",user.id).maybeSingle();
    if(membershipError){setError("Could not verify catalogue access. "+membershipError.message);setAuth("denied");return;}
    if(!data){setAuth("denied");return;}
    try {setFilms(await readCatalogue(true));setAuth("authorized");}
    catch(e){setError("Could not load catalogue: "+errMessage(e));setAuth("denied");}
  }
  useEffect(()=>{
    let active=true;
    // Auth is checked by Supabase; row policies enforce membership on every database write.
    if(active)void loadStaff();
    const sub=db?.auth.onAuthStateChange((event)=>{
      if(event==="SIGNED_OUT"&&active){setAuth("signed-out");setFilms([]);setForm({...emptyFilm});setEditingSlug("");setDirty(false);}
    });
    return ()=>{active=false;sub?.data.subscription.unsubscribe();};
    // The configured client is a stable singleton.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(e:FormEvent) {
    e.preventDefault();
    if(!db||!email.trim()||!password)return;
    setBusy(true);setError("");setMessage("");
    try {
      const {error}=await db.auth.signInWithPassword({email:email.trim(),password});
      if(error)throw error;
      setPassword("");
      await loadStaff();
    } catch(e){setError("Sign-in failed. "+errMessage(e));}
    finally{setBusy(false);}
  }
  async function signOut(){
    if(!db)return;
    setBusy(true);setError("");setMessage("");
    const {error}=await db.auth.signOut();
    if(error)setError(error.message);
    else{setAuth("signed-out");setFilms([]);setForm({...emptyFilm});setEditingSlug("");setDirty(false);setUserEmail("");}
    setBusy(false);
  }
  async function magicLink(){
    if(!db||!email.trim())return;
    setBusy(true);setError("");setMessage("");
    try{
      const {error}=await db.auth.signInWithOtp({email:email.trim(),options:{shouldCreateUser:false,emailRedirectTo:window.location.origin+"/admin"}});
      if(error)throw error;
      setMessage("If this is an existing staff account, check your inbox for a sign-in link.");
    }catch(e){setError("Could not send sign-in link. "+errMessage(e));}
    finally{setBusy(false);}
  }
  function update<K extends keyof Film>(key:K,value:Film[K]){
    setForm(f=>({...f,[key]:value,...(key==="title"&&!editingSlug?{slug:slugify(String(value))}:{})}));
    setDirty(true);setMessage("");
  }
  function openFilm(f:Film|null){
    if(dirty&&!window.confirm("Discard unsaved catalogue changes?"))return;
    setForm(f?{...f}:{...emptyFilm});setEditingSlug(f?.slug||"");setDirty(false);setError("");setMessage("");
  }
  async function upload(file:File|undefined,key:"thumbnail"|"backdrop"){
    if(!file||!db)return;
    if(!["image/jpeg","image/png","image/webp","image/avif"].includes(file.type)||file.size>10*1024*1024){setError("Choose a JPG, PNG, WebP or AVIF image under 10 MB.");return;}
    setUploading(true);setError("");setMessage("");
    try {
      const extensions:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"};
      const ext=extensions[file.type];
      const path=(form.slug||"artwork")+"/"+crypto.randomUUID()+"."+ext;
      const {error}=await db.storage.from("blackburn-artwork").upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});
      if(error)throw error;
      const {data}=db.storage.from("blackburn-artwork").getPublicUrl(path);
      update(key,data.publicUrl);
      setMessage("Artwork uploaded. Save the title to attach it to the catalogue.");
    }catch(e){setError("Artwork upload failed: "+errMessage(e));}
    finally{setUploading(false);}
  }
  async function save(e:FormEvent) {
    e.preventDefault();if(!db)return;
    setError("");setMessage("");
    const cleaned={...form,title:form.title.trim(),slug:form.slug.trim(),thumbnail:form.thumbnail.trim(),backdrop:form.backdrop.trim(),stream_url:streamFromInput(form.stream_url),trailer_url:streamFromInput(form.trailer_url)};
    if(!cleaned.title||!(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(cleaned.slug))){setError("Enter a title and a valid URL slug.");return;}
    if(!editingSlug&&films.some(f=>f.slug===cleaned.slug)){setError("A title already uses that slug. Choose a different one.");return;}
    if(!validImage(cleaned.thumbnail)||!validImage(cleaned.backdrop)){setError("Use an HTTPS image URL, an existing artwork path, or upload an image.");return;}
    if((cleaned.stream_url&&!validStream(cleaned.stream_url))||(cleaned.trailer_url&&!validStream(cleaned.trailer_url))){setError("Use a valid Cloudflare Stream video UID or iframe URL.");return;}
    if(["published","coming_soon"].includes(cleaned.status)&&!cleaned.thumbnail){setError("Upload or enter original artwork before publishing.");return;}
    if(cleaned.status==="published"&&cleaned.is_free&&!cleaned.stream_url){setError("A published free title needs its Cloudflare video.");return;}
    setBusy(true);
    try {
      const {stream_url,...titleData}=cleaned;
      const {error}=await db.rpc("bb_save_title",{p_title:titleData,p_stream_url:stream_url});
      if(error)throw error;
      setFilms(await readCatalogue(true));
      setForm(cleaned);setEditingSlug(cleaned.slug);setDirty(false);setMessage("Saved to the catalogue.");
    }catch(e){setError("Could not save: "+errMessage(e));}
    finally{setBusy(false);}
  }
  const header=<header className="admin-top"><div><Link className="brand" href="/" aria-label="BLACKBURN PLUS home"><img src="/logo.png" alt="BLACKBURN+"/></Link><h1>Catalogue administration</h1></div><div><Link href="/" className="secondary-button">View website</Link>{(auth==="authorized"||auth==="denied")&&<button className="secondary-button" onClick={signOut} disabled={busy}>Sign out</button>}</div></header>;
  const feedback=<>{error&&<p className="admin-status error" role="alert">{error}</p>}{message&&<p className="admin-status" role="status">{message}</p>}</>;
  if(auth!=="authorized")return <main className="admin-shell">{header}<section className="admin-auth">
    {auth==="loading"?<p role="status">Checking staff access…</p>:auth==="unconfigured"?<><h2>Database configuration required</h2><p>This dashboard needs the BLACKBURN+ Supabase project before it can save any films.</p></>:auth==="denied"?<><h2>Catalogue access unavailable</h2><p>{userEmail} is signed in, but an administrator must approve this account or restore database access. Staff access cannot be granted from this page.</p>{feedback}<button className="secondary-button" onClick={()=>void loadStaff()}>Check access again</button></>:<>
      <h2>Staff sign in</h2><p>Access is restricted to approved staff accounts. Viewers manage their accounts separately. Payments are not active.</p><form className="admin-form" onSubmit={login}>
      <label className="admin-field">Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" required/></label>
      <label className="admin-field">Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required/></label>
      <button className="primary-button" disabled={busy} type="submit">{busy?"Signing in…":"Sign in"}</button>
      <button className="secondary-button" disabled={busy||!email.trim()} type="button" onClick={magicLink}>Email sign-in link</button>
      </form>{feedback}
    </>}
  </section></main>;
  const filtered=films.filter(f=>(f.title+" "+f.status+" "+f.slug).toLowerCase().includes(filter.toLowerCase()));
  const statusLabel=(s:Film["status"])=>s==="coming_soon"?"Coming soon":s;
  return <main className="admin-shell">{header}<div className="admin-overview">
    {[["Total titles",films.length],["Published",films.filter(f=>f.status==="published").length],["Coming soon",films.filter(f=>f.status==="coming_soon").length],["Draft / archived",films.filter(f=>f.status==="draft"||f.status==="archived").length]].map(([label,count])=><div className="metric" key={label}><span>{label}</span><strong>{count}</strong></div>)}
    </div><p className="admin-intro">Signed in as {userEmail}. Published changes go straight to the connected catalogue. Save unfinished titles as drafts.</p>{feedback}
    <div className="admin-workspace">
      <section className="admin-panel"><div className="admin-panel-head"><h2>Titles</h2><button type="button" className="primary-button" onClick={()=>openFilm(null)} disabled={busy||uploading}>+ Add title</button></div><input className="admin-search" type="search" value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Search catalogue records" placeholder="Search catalogue…"/><div className="admin-list">
      {filtered.map(f=><button type="button" className="admin-row" key={f.slug} aria-pressed={editingSlug===f.slug} onClick={()=>openFilm(f)} disabled={busy||uploading}>{imagePath(f.thumbnail)?<img src={imagePath(f.thumbnail)} alt=""/>:<div className="admin-art-placeholder"/>}<div><h3>{f.title}</h3><p>{collectionLabel(f)} · {kindLabel[f.kind]}</p></div><span className="status-chip">{statusLabel(f.status)}</span></button>)}
      {!filtered.length&&<p>No titles match this search.</p>}
      </div></section>
      <section className="admin-editor"><h2>{editingSlug?"Edit title":"Add title"}</h2>{imagePath(form.thumbnail)&&<img className="admin-editor-preview" src={imagePath(form.thumbnail)} alt="Selected original artwork"/>}<form className="admin-form" onSubmit={save}><div className="admin-grid">
        <label className="admin-field admin-wide">Title<input required maxLength={250} value={form.title} onChange={e=>update("title",e.target.value)}/></label>
        <label className="admin-field admin-wide">URL slug<input required maxLength={100} disabled={!!editingSlug} value={form.slug} onChange={e=>update("slug",e.target.value)}/><span className="field-help">Permanent film-page URL. Existing title slugs cannot be changed.</span></label>
        <label className="admin-field">Content type<select value={form.kind} onChange={e=>update("kind",e.target.value as Film["kind"])}>{kinds.map(k=><option key={k} value={k}>{kindLabel[k]}</option>)}</select></label>
        <label className="admin-field">Collection<select value={form.collection} onChange={e=>update("collection",e.target.value as Film["collection"])}><option value="independent">Independent cinema</option><option value="original">BLACKBURN+ Original</option><option value="festival">Waterloo Film Festival</option></select></label>
        <label className="admin-field">Release year<input type="number" min={1888} max={2100} value={form.year??""} onChange={e=>update("year",e.target.value?Number(e.target.value):null)}/></label>
        <label className="admin-field">Running time (minutes)<input type="number" min={1} max={1440} value={form.runtime_minutes??""} onChange={e=>update("runtime_minutes",e.target.value?Number(e.target.value):null)}/></label>
        <label className="admin-field">Language<input value={form.language} onChange={e=>update("language",e.target.value)}/></label>
        <label className="admin-field">Subtitle languages<input value={form.subtitle_languages} onChange={e=>update("subtitle_languages",e.target.value)}/></label>
        <label className="admin-field">Age classification<input value={form.age_rating} onChange={e=>update("age_rating",e.target.value)}/></label>
        <label className="admin-field">Display order<input type="number" min={0} max={100000} value={form.display_order} onChange={e=>update("display_order",Number(e.target.value))}/></label>
        <label className="admin-field admin-wide">Synopsis<textarea value={form.synopsis} onChange={e=>update("synopsis",e.target.value)}/></label>
        <label className="admin-field admin-wide">Director<input value={form.director} onChange={e=>update("director",e.target.value)}/></label>
        <label className="admin-field admin-wide">Cast<textarea value={form.cast} onChange={e=>update("cast",e.target.value)}/></label>
        <label className="admin-field admin-wide">Thumbnail / poster URL<input placeholder="/existing-image.jpg or https://…" value={form.thumbnail} onChange={e=>update("thumbnail",e.target.value)}/><span className="field-help">Upload original, licensed artwork only. Uploaded images are publicly accessible by URL.</span><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy||uploading} onChange={e=>{void upload(e.target.files?.[0],"thumbnail");e.target.value="";}}/></label>
        <label className="admin-field admin-wide">Hero / backdrop URL<input placeholder="Optional widescreen still" value={form.backdrop} onChange={e=>update("backdrop",e.target.value)}/><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy||uploading} onChange={e=>{void upload(e.target.files?.[0],"backdrop");e.target.value="";}}/></label>
        <label className="admin-field admin-wide">Cloudflare Stream video UID or iframe URL<input value={form.stream_url} onChange={e=>update("stream_url",e.target.value)} placeholder="Existing Cloudflare Stream UID or iframe URL"/></label>
        <label className="admin-field admin-wide">Trailer UID or iframe URL<input value={form.trailer_url} onChange={e=>update("trailer_url",e.target.value)} placeholder="Optional Cloudflare trailer"/></label>
        <label className="admin-field">Publishing status<select value={form.status} onChange={e=>update("status",e.target.value as Film["status"])}><option value="draft">Draft</option><option value="coming_soon">Coming soon</option><option value="published">Published</option><option value="archived">Archived (unlisted)</option></select></label>
        <label className="admin-field">Access<select value={form.is_free?"free":"plus"} onChange={e=>update("is_free",e.target.value==="free")}><option value="free">Free</option><option value="plus">PLUS (playback disabled)</option></select></label>
        {!form.is_free&&<p className="admin-status admin-wide">Premium playback will remain disabled until subscription verification and signed playback are implemented. Existing public Cloudflare links are not made private by changing this label.</p>}
        <label className="admin-field admin-wide"><span><input type="checkbox" checked={form.featured} onChange={e=>update("featured",e.target.checked)}/> Featured on homepage</span></label>
      </div><div className="admin-actions"><button type="submit" className="primary-button" disabled={busy||uploading}>{busy?"Saving…":uploading?"Uploading…":"Save title"}</button>{editingSlug&&<Link className="secondary-button" href={"/film/"+editingSlug}>View film page</Link>}</div>
      </form></section>
    </div>
  </main>;
}
