import {BATCH_STUDIES,BATCH_BY_ID,batchSettings} from "./BatchStudyPanel"
import {countSettings,countTime,aeCount} from "./CountPanel"
import {levelSettings,levelTime,aeLevel} from "./LevelPanel"
import {relaySettings,relayTime,aeRelay} from "./RelayPanel"
import {mimiSettings,mimiTime,aeMimi} from "./MimiPanel"
import {playersSettings,playersTime,aePlayers} from "./PlayersPanel"
import {lumaSettings,lumaTime,aeLuma} from "./LumaPanel"
import {queueSettings,queueTime,aeQueue} from "./QueuePanel"
import {formSettings,formTime,aeForm} from "./FormPanel"
import {inoutSettings,inoutTime,aeInOut} from "./InOutPanel"
import {threadSettings,threadTime,aeThread} from "./ThreadPanel"
import {flipSettings,flipTime,aeFlip} from "./FlipSidePanel"
import {doneSettings,doneTime,aeDone} from "./DonePanel"
import {transitSettings,transitTime,aeTransit} from "./TransitPanel"
import {echoSettings,echoTime,aeEcho} from "./EchoPanel"
import {convergeSettings,convergeTime,aeConverge} from "./ConvergePanel"
import {dartSettings,dartTime,aeDart} from "./DartPanel"
import {pressSettings,pressTime,aePress} from "./PressPanel"
import {driftSettings,driftTime,aeDrift} from "./DriftPanel"
import {silkSettings,silkTime,aeSilk} from "./SilkPanel"
import {orchardSettings,orchardTime} from "./OrchardPanel"
import {vaultSettings,clockLabel} from "./VaultPanel"
import React,{useEffect,useLayoutEffect,useState,useRef} from "react"
import catalog from "./studies.json"
const groups=catalog.groups
type Study=typeof groups[number]
type Example=Study["rows"][number]
export function findStudies(q:string){
 return groups.filter(g=>q.toLowerCase().trim().split(/\s+/).every(t=>[g.id,g.title,g.tags,g.tech,...g.rows.map(r=>r.id+" "+r.label)].join(" ").toLowerCase().includes(t)))
}
function settings(row:Example, studyId?:string){
 const _bs = studyId ? batchSettings(studyId, row as {label:string;txt:string;params:Record<string,unknown>}) : null;
 if(_bs) return _bs;
 const p=row.params, a=p.start
 if("count_mode" in p)return countSettings(row)
 if("level_mode" in p)return levelSettings(row)
 if("relay_mode" in p)return relaySettings(row)
 if("mimi_mode" in p)return mimiSettings(row)
 if("players_mode" in p)return playersSettings(row)
 if("luma_mode" in p)return lumaSettings(row)
 if("queue_mode" in p)return queueSettings(row)
 if("form_mode" in p)return formSettings(row)
 if("inout_mode" in p)return inoutSettings(row)
 if("thread_mode" in p)return threadSettings(row)
 if("flip_mode" in p)return flipSettings(row)
 if("done_mode" in p)return doneSettings(row)
 if("dy_320" in p)return transitSettings(row)
 if("lambda" in p)return echoSettings(row)
 if("midpoints" in p)return convergeSettings(row)
 if("holdFrames" in p)return dartSettings(row)
 if("pressGap" in p)return pressSettings(row)
 if("sigma" in p)return driftSettings(row)
 if("sourceMM" in p)return silkSettings(row)
 if("windowB" in p)return orchardSettings()+" この案の窓Bは "+p.windowB.toFixed(2)+" px/f。"
 if("lens" in p)return vaultSettings()+" この案は F"+p.onset+" 点灯、立ち上がり52%・86%・100%。F47まで維持。"
 if("delay" in p)return "縦画・曲線・横画の始動 F"+a.join(" / ")+" → 完成 F"+p.end+"。時差 "+p.delay+"f。回転・反発なし。"
 if("flight" in p)return "始動 F"+a.join(" / ")+" → 初着地 F"+a.map(f=>f+p.flight!).join(" / ")+"。初回 "+p.flight+"f、最高 "+p.height+"px（960幅）、反発係数 "+p.rebound+"。高さ "+p.cutoff+"px 以下で打切り。回転なし。"
 if("keys" in p)return "始動 F"+a.join(" / ")+" → 静止 F"+a.map(f=>f+p.keys![p.keys!.length-1][0]).join(" / ")+"。始動からの時刻と角度 "+p.keys.map(([t,v])=>"+"+t+"f "+v+"°").join(" → ")+"。+2f の接線 "+p.tangent+"°/f。"
 return "始動 F"+a.join(" / ")+" → 停止 F"+a.map(f=>f+p.duration!).join(" / ")+"。初期 "+p.initial+"°、時計回り "+p.turn+"°、反発なし。水平 "+p.fov+"° / F"+p.aperture+" / "+p.planes?.join("・")+"m。焦点 F"+p.focus?.join("→")+"（"+p.lead+"f先行）、曲線 "+p.curve?.join(" / ")
}
function Pair({g,openTech,jump}:{g:Study;openTech:(id:string)=>void;jump:(id:string)=>void}){
 const fps=g.fpsNum/g.fpsDen, last=g.frames-1
 const [at,seek]=useState(g.cues[0]),[rate,play]=useState(0),[ready,set]=useState("")
 const refs=useRef<HTMLCanvasElement[]>([]),ims=useRef<HTMLImageElement[]>([])
 useEffect(()=>{
  let live=true
  const imgs=g.rows.map(r=>{const img=new Image();img.src="/passage/"+r.id+".webp";return img})
  Promise.all(imgs.map(i=>i.decode())).then(()=>{if(live){ims.current=imgs;set("ok")}}).catch(()=>{if(live)set("error")})
  return ()=>{live=false}
 },[g])
 useLayoutEffect(()=>{if(ready==="ok")refs.current.forEach((c,j)=>c.getContext("2d")?.drawImage(ims.current[j],at%g.cols*320,Math.floor(at/g.cols)*180,320,180,0,0,320,180))},[ready,at])
 useEffect(()=>{
  if(!rate)return
  let token=0; const origin=performance.now()
  const tick=(t:number)=>{const f=Math.max(0,Math.floor((t-origin)*rate*fps/1000));seek(Math.min(last,f));if(f>last)play(0);else token=requestAnimationFrame(tick)}
  token=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(token)
 },[rate,last,fps])
 const cls="rounded px-3 py-2 bg-white/10 hover:bg-white/20"
 return <article id={g.id} data-use={g.id} className="mt-3 space-y-3 text-sm">
  <div className="flex items-center gap-3 flex-wrap"><strong>{g.title}</strong><span className="text-xs text-white/70">{BATCH_BY_ID.has(g.id)?BATCH_BY_ID.get(g.id)!.timeLabel+" ・ F0–74 ・ 単発再生":g.id==="count"?countTime+" ・ F0–74 ・ 単発再生":g.id==="level"?levelTime+" ・ F0–74 ・ 単発再生":g.id==="relay"?relayTime+" ・ F0–74 ・ 単発再生":g.id==="mimi"?mimiTime+" ・ F0–74 ・ 単発再生":g.id==="players"?playersTime+" ・ F0–74 ・ 単発再生":g.id==="luma"?lumaTime+" ・ F0–74 ・ 単発再生":g.id==="queue"?queueTime+" ・ F0–74 ・ 単発再生":g.id==="form"?formTime+" ・ F0–74 ・ 単発再生":g.id==="inout"?inoutTime+" ・ F0–74 ・ 単発再生":g.id==="thread"?threadTime+" ・ F0–74 ・ 単発再生":g.id==="flipside"?flipTime+" ・ F0–74 ・ 単発再生":g.id==="done"?doneTime+" ・ F0–74 ・ 単発再生":g.id==="transit"?transitTime+" ・ F0–74 ・ 単発再生":g.id==="echo"?echoTime+" ・ F0–74 ・ 単発再生":g.id==="converge"?convergeTime+" ・ F0–74 ・ 単発再生":g.id==="dart"?dartTime+" ・ F0–47 ・ 単発再生":g.id==="press"?pressTime+" ・ F0–47 ・ 単発再生":g.id==="drift"?driftTime+" ・ F0–47 ・ 単発再生":g.id==="silk"?silkTime+" ・ F0–53 ・ 単発再生":g.id==="orchard"?orchardTime+" ・ F0–53 ・ 単発再生":g.id==="vault"?clockLabel+" ・ F0–47":"2秒 ・ 30fps ・ F0–59"}</span>
  {["chain","folio"].includes(g.id)&&<button type="button" data-other="" className="text-amber-200 underline text-xs" onClick={()=>jump(g.id==="chain"?"folio":"chain")}>{g.id==="chain"?"五球から FOLIO へ":"五球へ戻る"}</button>}</div>
  <div className="grid gap-3 md:grid-cols-2 max-w-3xl">{g.rows.map((r,j)=><div key={r.id} className="space-y-1 min-w-0">
    <b className="text-xs text-amber-200">{r.id}　{r.label}</b>
    <canvas className="block rounded-lg max-w-full h-auto" ref={c=>{if(c)refs.current[j]=c}} width="320" height="180" aria-label={r.id}/>
    <p className="text-xs text-white/80">{r.txt}</p>
  </div>)}</div>
  {ready!=="ok"&&<p role="status">{ready==="error"?"比較画像を読み込めません。":"準備中"}</p>}
  <div className="flex flex-wrap gap-2 items-center text-xs">
  {[1,.5].map(v=><button type="button" key={v} className={cls} disabled={ready!=="ok"} data-speed={v} onClick={()=>{if(rate===v)play(0);else{seek(0);play(v)}}}>{rate===v?"停止":v===1?"先頭から同期再生":"先頭から半速"}</button>)}
  {g.cues.map(f=><button type="button" key={f} data-cue={f} className={at===f?"rounded bg-amber-200 text-black px-3 py-2":cls} onClick={()=>{play(0);seek(f)}}>F{f}</button>)}
  <input aria-label={g.id+" 比較フレーム"} type="range" min="0" max={last} value={at} onChange={e=>{play(0);seek(+e.target.value)}}/><b>F{at}{at===last?" 終了":""}</b></div>
  <p className="text-white/85 text-xs leading-relaxed">{g.notes}</p>
  <details><summary className="text-amber-200 cursor-pointer">再現設定 ・ 既定値との差 ・ SHA-256</summary>
    <p className="text-xs mt-3">{g.template}</p>{BATCH_BY_ID.has(g.id)&&<p className="text-xs mt-2">{BATCH_BY_ID.get(g.id)!.aeNote}</p>}{g.id==="count"&&<p className="text-xs mt-2">{aeCount}</p>}{g.id==="level"&&<p className="text-xs mt-2">{aeLevel}</p>}{g.id==="relay"&&<p className="text-xs mt-2">{aeRelay}</p>}{g.id==="mimi"&&<p className="text-xs mt-2">{aeMimi}</p>}{g.id==="players"&&<p className="text-xs mt-2">{aePlayers}</p>}{g.id==="luma"&&<p className="text-xs mt-2">{aeLuma}</p>}{g.id==="queue"&&<p className="text-xs mt-2">{aeQueue}</p>}{g.id==="form"&&<p className="text-xs mt-2">{aeForm}</p>}{g.id==="inout"&&<p className="text-xs mt-2">{aeInOut}</p>}{g.id==="thread"&&<p className="text-xs mt-2">{aeThread}</p>}{g.id==="flipside"&&<p className="text-xs mt-2">{aeFlip}</p>}{g.id==="done"&&<p className="text-xs mt-2">{aeDone}</p>}{g.id==="transit"&&<p className="text-xs mt-2">{aeTransit}</p>}{g.id==="echo"&&<p className="text-xs mt-2">{aeEcho}</p>}{g.id==="converge"&&<p className="text-xs mt-2">{aeConverge}</p>}{g.id==="dart"&&<><p className="text-xs">{aeDart}</p><p className="text-xs">{g.notes}</p></>}{g.id==="press"&&<><p className="text-xs">{aePress}</p><p className="text-xs">{g.notes}</p></>}{g.id==="drift"&&<><p className="text-xs">{aeDrift}</p><p className="text-xs">{g.notes}</p></>}{g.id==="silk"&&<><p className="text-xs">{aeSilk}</p><p className="text-xs">{g.notes}</p></>}
    {g.rows.map(r=><div key={r.id} className="text-xs mt-3 space-y-1"><p><b>{r.id}</b>　{settings(r, g.id)}</p>
    <details><summary className="cursor-pointer">出典と照合値</summary>{Object.entries({...r.sources,[r.id+".webp"]:r.webp}).map(([file,h])=><div key={file} className="font-mono break-all text-white/75">{file}　{h}</div>)}</details>
    </div>)}
  </details>
  {BATCH_BY_ID.get(g.id)?.combo&&<a className="text-xs text-teal-200 underline mr-4" href={"?combo="+BATCH_BY_ID.get(g.id)!.combo}>複合演出へ</a>}{g.id==="count"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.b1.05">複合演出へ</a>}{g.id==="level"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.b1.06">複合演出へ</a>}{g.id==="relay"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.b1.03">複合演出へ</a>}{g.id==="mimi"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.b1.02">複合演出へ</a>}{g.id==="players"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.p3a.05">複合演出へ</a>}{g.id==="luma"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.p3a.11">複合演出へ</a>}{g.id==="queue"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.b1.04">複合演出へ</a>}{g.id==="form"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.b1.01">複合演出へ</a>}{g.id==="inout"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.p3a.10">複合演出へ</a>}{g.id==="thread"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.p3a.04">複合演出へ</a>}{g.id==="flipside"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.p2s.10">複合演出へ</a>}{g.id==="done"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.p3a.18">複合演出へ</a>}{g.id==="transit"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.p2s.04">複合演出へ</a>}{g.id==="echo"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.p2s.15">複合演出へ</a>}{g.id==="converge"&&<a className="text-xs text-teal-200 underline mr-4" href="?combo=combo.p3a.07">複合演出へ</a>}
  <button type="button" data-related="" className="text-xs underline" onClick={()=>{play(0);openTech(g.tech)}}>関連技法へ　{g.tech}</button>
 </article>
}
function Shelf({hits,query,openTech}:{hits:Study[];query:string;openTech:(id:string)=>void}){
 const [id,jump]=useState(hits[0].id)
 const g=groups.find(x=>x.id===id)!
 return <section data-studies="" className="p-3 rounded-xl border border-white/15 bg-black/20">
 <div className="flex flex-wrap gap-2 items-center text-xs"><b>応用比較　{hits.length}組</b>{hits.map(x=><button type="button" aria-pressed={x.id===id} data-pair={x.id} key={x.id} onClick={()=>jump(x.id)} className={x.id===id?"bg-amber-200 rounded px-3 py-2 text-black":"bg-white/10 rounded px-3 py-2"}>{x.title.split("　")[0]}</button>)}</div>
 <Pair key={id} g={g} openTech={openTech} jump={jump}/></section>
}
export function Studies(props:{hits:Study[];query:string;openTech:(id:string)=>void}){
 const [expanded,set]=useState(false)
 if(!props.hits.length)return null
 if(!props.query.trim()&&!expanded)return <button type="button" className="text-amber-200 text-xs py-2" data-expand="" onClick={()=>set(true)}>応用比較を開く　TIDE ・ 五球 ・ FOLIO ・ HARBOR ・ VAULT ・ ORCHARD ・ SILK ・ DRIFT ・ PRESS ・ DART ・ CONVERGE ・ ECHO ・ TRANSIT ・ DONE ・ FLIP SIDE ・ THREAD ・ IN → OUT ・ FORM ・ QUEUE ・ LUMA ・ PLAYERS ・ MIMI ・ RELAY ・ LEVEL ・ COUNT ・ {BATCH_STUDIES.map(b=>b.titleShort).join(" ・ ")}</button>
 return <Shelf key={props.query} {...props}/>
}
