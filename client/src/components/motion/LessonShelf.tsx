import React, { useState, useEffect, useRef } from "react";
import rows from "./lessonIndex.json";

type Lesson = (typeof rows)[number];
const media = (id:string) => (location.protocol === "file:" ? "./" : "/") + "motion-lessons/" + id;
const normalize = (s:string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export function searchLessons(q:string, domain:string) {
  const keys = normalize(q).trim().split(/\s+/);
  return rows.filter(r => (domain==="ALL" || r.domains.includes(domain)) &&
    keys.every(k => normalize([r.id,r.name,r.series,r.aim,r.motion,r.avoid,r.perception,r.tags,r.reference,...r.existing].join(" ")).includes(k)));
}

export default function LessonShelf({hits,openTech}:{hits:Lesson[],openTech:(s:string)=>void}) {
  const [item,show] = useState<Lesson|null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [frame,seek] = useState(0);
  const [running,play] = useState(false);
  const [native,size] = useState(true);
  const track=item?.group==="track", pulse=item?.group==="type";
  const n=track?8:5;
  useEffect(()=>{
    if (!item) return;
    const d=dialog.current!;
    d.showModal();
    return ()=>d.close();
  },[item]);
  useEffect(()=>{
    if(!running || !item) return;
    const timer=window.setInterval(()=>seek(f=>(f+1)%n),180);
    return ()=>clearInterval(timer);
  },[running,item,n]);
  const close=()=>{play(false);show(null)};
  const groups = Array.from(new Set(hits.map(h=>h.group)));
  if(!hits.length) return null;
  return <div className="lesson-shelf" aria-label="制作事例">
    <style>{`
    .lesson-shelf{margin:14px 0;color:#f3f3f4;font-size:13px;text-align:left}
    .lesson-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,255px),1fr));gap:12px}
    .lesson-shelf button,.lesson-shelf a{cursor:pointer;color:#efedeb;text-align:left}
    .lesson-shelf button:hover,.lesson-shelf a:hover{color:#ffd095;border-color:#d79863}
    .lesson-shelf small{color:#b7b8bf;font-size:12px;line-height:1.55}
    .lesson-shelf strong{font-size:15px}
    .lesson-shelf .piece{display:flex;align-items:center;gap:12px;border:1px solid #ffffff20;background:#18181c;border-radius:10px;padding:10px;min-width:0}
    .lesson-shelf .piece img{width:30%;max-width:140px;border-radius:5px}
    .lesson-shelf dialog{margin:auto;width:min(96vw,1350px);height:auto;max-height:93dvh;padding:0;border:1px solid #45454b;color:white;background:#101014;border-radius:14px;overscroll-behavior:contain;overflow-y:auto}
    .lesson-shelf dialog::backdrop{background:#020205db}
    .lesson-shelf header,.lesson-shelf .controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px;background:#1c1c21;border-bottom:1px solid #36363a}
    .lesson-shelf .controls{position:sticky;top:0;z-index:2;background:#232329}
    .lesson-shelf .controls input{min-width:100px;max-width:240px;flex:1;accent-color:#ffad79}
    .lesson-shelf dialog button,.lesson-shelf a{border:1px solid #ffffff38;border-radius:6px;padding:5px 8px;font-size:12px}
    .lesson-shelf article{min-width:0;background:#19191e;padding:12px;border-radius:9px;border:1px solid #ffffff17;line-height:1.65}
    .lesson-shelf article p{margin:8px 0;color:#d6d6dc}
    .lesson-shelf article b,.lesson-shelf .accent{color:#ffbf91}
    .lesson-shelf video{display:block;margin:10px auto;width:100%;max-width:640px;background:#09090a}
    .lesson-shelf .crop{overflow:hidden;margin:auto}
    .lesson-shelf .crop img{width:100%;display:block}
    @media(max-width:730px){.lesson-shelf .controls{gap:6px;padding:9px}.lesson-shelf .controls input{max-width:100px}.lesson-shelf .lesson-grid{grid-template-columns:1fr}}
    `}</style>
    <div style={{marginBottom:8}}><b className="accent">制作事例　{hits.length}件</b>　<small>比較教材 {hits.filter(h=>h.group!=="film").length}作例 ・ 作品参照 {hits.filter(h=>h.group==="film").length}本　／　技法数には含みません</small></div>
    <div className="lesson-grid">{groups.map(g=>{
      const matched=hits.filter(h=>h.group===g),h=matched[0];
      return <button type="button" className="piece" key={g} data-example={h.id} onClick={()=>{seek(0);size(true);show(h)}}>
        <img src={media(h.id+".jpg")} alt=""/><span><small>{h.series}　↗</small><br/><strong>{matched.length===1?h.name:h.title}</strong><br/><small>{matched.map(i=>i.id).join(" · ")}</small></span>
      </button>
    })}</div>
    {item && <dialog ref={dialog} onCancel={close} aria-label={item.series} onPlay={e=>dialog.current?.querySelectorAll("video").forEach(v=>{if(v!==e.target)v.pause()})}>
      <header><strong>{item.series}</strong><small>{item.title}</small><button type="button" style={{marginLeft:"auto"}} onClick={close}>閉じる ×</button></header>
      <section>
      {(track||pulse)&&<div className="controls">
        <b>F{(track?40:104)+frame}</b>
        <input aria-label="比較フレーム" type="range" min="0" max={n-1} value={frame} onChange={e=>{play(false);seek(+e.target.value)}}/>
        <button type="button" onClick={()=>play(!running)}>{running?"停止":n+"コマ反復"} ・ 約0.23倍速</button>
        {pulse&&<button type="button" aria-pressed={native} onClick={()=>size(!native)}>{native?"320px 等倍 → 幅に合わせる":"幅に合わせる → 320px 等倍"}</button>}
        <small>{track?"同じ時刻で車輪と路面を比較":"中段の高さを比較"}　／　下の動画は個別再生</small>
      </div>}
      <div className="lesson-grid" style={{padding:12}}>{rows.filter(h=>h.group===item.group).map(h=>
        <article key={h.id} style={{borderColor:h.id===item.id?"#bb845d":undefined}}>
          <strong><b>{h.id}</b>　{h.name}</strong><p>{h.aim}</p>
          <div style={{overflowX:"auto"}}><div style={{width:pulse&&native?320:"100%",margin:"auto"}}>
          {(track||pulse)&&<div className="crop" style={{aspectRatio:track?"850/188":"320/180"}}><img src={media(h.id+".png")} alt={h.name+" 比較コマ"} style={{transform:"translateY(-"+(frame*100/n)+"%)"}}/></div>}
          <video controls playsInline preload="metadata" aria-label={h.name} poster={media(h.id+".jpg")} src={media(h.file)} />
          </div></div>
          <small>{h.reference}</small>
          {track&&<p>前進 {h.advance}px　車輪 {h.wheel_deg_per_frame}°/f　背景 {h.pattern}px/f</p>}
          {pulse&&<p>中段の高さ　{h.height?.[frame]} px</p>}
          <p><b>実装　</b>{h.motion}</p><p><b>観察　</b>{h.perception}</p><p><b>適用の限界　</b>{h.avoid}</p>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}><a href={"?example="+h.id}>この作例を参照</a>
          {h.existing.map((id,i)=><button type="button" key={id} onClick={()=>{close();openTech(id)}}>関連技法　{h.links[i]}</button>)}</div>
        </article>)}</div></section>
    </dialog>}
  </div>
}
