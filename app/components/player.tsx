"use client";
import { useEffect, useRef } from "react";
import { validStream } from "../lib/types";
export type PlayerSource = { title: string; url: string; local?: boolean };
export function Player({ source, onClose }: {source: PlayerSource; onClose: () => void}) {
  const dialogRef=useRef<HTMLDialogElement>(null);
  const allowed=source.local ? source.url==="/hero.mp4" : validStream(source.url);
  const playerUrl=allowed && !source.local ? new URL(source.url) : null;
  if (playerUrl) playerUrl.searchParams.set("autoplay","true");
  useEffect(()=>{
    const dialog=dialogRef.current;
    if(!dialog)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    dialog.showModal();
    return ()=>{dialog.close();document.body.style.overflow=previous;};
  }, []);
  return <dialog className="player-dialog" aria-labelledby="player-title" ref={dialogRef} onCancel={e=>{e.preventDefault();onClose();}}>
    <div className="player-inner">
      <header className="player-header"><button className="secondary-button" type="button" onClick={onClose} aria-label="Close playback">← Back</button><div><span className="wordmark-small">BLACKBURN+</span><h2 id="player-title">{source.title}</h2></div></header>
      <div className="player-stage">
        {!allowed ? <p role="alert">This video is not available.</p> : source.local ? <video src={source.url} controls autoPlay playsInline aria-label={source.title}/> : <iframe title={"Watch "+source.title} src={playerUrl!.toString()} allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>}
      </div>
    </div>
  </dialog>;
}
