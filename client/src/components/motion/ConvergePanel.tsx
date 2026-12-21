import React from "react";
import data from "./studies.json"
export const converge=data.groups.find(g=>g.id==="converge")!
export const convergeDeck={fps:converge.fpsNum/converge.fpsDen,count:converge.frames,cols:converge.cols}
export const convergeTime=convergeDeck.fps+"fps ・ "+converge.frames+"f ・ "+(converge.frames/convergeDeck.fps).toFixed(3)+"秒"
export function convergeSettings(row=converge.rows[0]){
 const p=row.params
 if(!("midpoints" in p))throw Error("CONVERGE")
 return "320幅で左・中央・右の中点 F"+p.midpoints.join(" / F")+"。各面88×126px、左上はx=20・116・212、y=27。"
}
export const aeConverge="AE標準　3面を別プリコンポに。旧絵の上に新絵を置き、横6帯（各21px）へ分割。各層0〜1FX。Linear Wipeを左から右へ、フェザー0。中点Cの3f前から、上から0・0・2・2・3・3f遅らせて各3fで開く。帯の経過÷3を0〜1に収めたuで、露出率はu×(1.75−0.75u)。F40で全コピーを表示。影・ブラーなし。AE実機一致は未実測。"
type Props={close:()=>void;legacy:boolean;at:number;ready:string;seek:(f:number)=>void;swap:()=>void;replay:()=>void}
export function ConvergePanel({close,legacy,at,ready,seek,swap,replay}:Props){
 const row=converge.rows[0], last=converge.frames-1
 const btn="rounded px-3 py-2 bg-white/10"
 return <section data-converge="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
 <div className="flex flex-wrap justify-between gap-2">
 <strong>{legacy?"旧版　カードの連鎖展開":"CONVERGE　3面の時間差収束"} ・ F{at}</strong>
 <span className="text-amber-200">{legacy?"30fps ・ 60f ・ 2秒":convergeTime}</span></div>
 <div className="flex flex-wrap items-center gap-2">
 <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
 <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy?"CONVERGEへ戻る":"旧版に切替"}</button>
 <span role="status">{ready==="failed"?"画像の読み込み失敗":ready!=="ready"?"準備中":at===(legacy?59:last)?"終了 ・ 次は先頭から":"単発再生"}</span>
 </div>
 {legacy?<p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p>:
 <><div className="flex gap-1 flex-wrap">{converge.cues.map((n,i)=><button type="button" key={n} data-stop={n} aria-pressed={n===at} className={n===at?"rounded bg-amber-200 text-black px-2 py-2":btn} onClick={()=>seek(n)}>F{n} {["入り","左","中央","右","結論","終端"][i]}</button>)}</div>
 <p>{converge.notes}</p></>}
 <p>新版F60以降で旧版に切り替えるとF59で停止します。</p><div className="flex flex-wrap gap-3"><a className="text-teal-200 underline" href="?example=B934#converge" onClick={e=>{const pair=document.querySelector('[data-use="converge"]');if(pair){e.preventDefault();close();requestAnimationFrame(()=>pair.scrollIntoView({block:"center"}))}}}>同期比較へ</a><a className="text-teal-200 underline" href="?combo=combo.p3a.07">複合演出へ</a></div><details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
 <p>{convergeSettings()}</p><p>{converge.template}</p><p>{aeConverge}</p><p>{converge.notes}</p>
 <p>panels.json　{"panels.json" in row.sources && row.sources["panels.json"]}</p><p>{row.id}.webp　{row.webp}</p>
 </details></section>
}
