import React from "react";
import data from "./studies.json"
export const press=data.groups.find(g=>g.id==="press")!
export const pressDeck={fps:press.fpsNum/press.fpsDen,count:press.frames,cols:press.cols}
export const pressTime=pressDeck.fps+"fps ・ "+press.frames+"f ・ "+(press.frames/pressDeck.fps).toFixed(3)+"秒"
export function pressSettings(row=press.rows[0]){
 const p=row.params
 if(!("pressGap" in p))throw Error("PRESS")
 return "press.json　320pxで行間"+p.pressGap+"px。中央罫 y=90 から上下に"+p.pressGap/2+"px。D766は28px、U685は4px。字高と移動量は各42px。960pxでは寸法を3倍。F6〜24に同時始動・着地、F47まで静止。"
}
export const aePress="AE標準　紙・1px罫・見当印と上下の文字を分離。二つの文字プリコンポを固定シェイプトラックマットかLinear Wipe（フェザー0）で切る。t=(F−6)/18を0〜1に制限し、42×[1−(1−t)³]pxだけ上下へ単一減速。各層0〜2FX、Drop Shadow OFF。AE実機一致は未実測。"
type Props={legacy:boolean;at:number;ready:string;seek:(f:number)=>void;swap:()=>void;replay:()=>void}
export function PressPanel({legacy,at,ready,seek,swap,replay}:Props){
 const row=press.rows[0], last=press.frames-1
 const btn="rounded px-3 py-2 bg-white/10"
 return <section data-press="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
 <div className="flex flex-wrap justify-between gap-2">
 <strong>{legacy?"旧版　文字のマスクスライド":"PRESS　見出しと中央罫の余白"} ・ F{at}</strong>
 <span className="text-amber-200">{legacy?"30fps ・ 60f ・ 2秒":pressTime}</span></div>
 <div className="flex flex-wrap items-center gap-2">
 <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
 <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy?"PRESSへ戻る":"旧版に切替"}</button>
 <span role="status">{ready==="failed"?"画像の読み込み失敗":ready!=="ready"?"準備中":at===(legacy?59:last)?"終了 ・ 次は先頭から":"単発再生"}</span>
 </div>
 {legacy?<p>同じコマ番号で切り替えます。F48以降から戻すとF{last}で停止します。</p>:
 <><div className="flex gap-1 flex-wrap">{press.cues.map((n,i)=><button type="button" key={n} data-stop={n} aria-pressed={n===at} className={n===at?"rounded bg-amber-200 text-black px-2 py-2":btn} onClick={()=>seek(n)}>F{n} {["入り","始動","罫","出現","文字","着地","終端"][i]}</button>)}</div>
 <p>{press.notes}</p></>}
 <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
 <p>{pressSettings()}</p><p>{press.template}</p><p>{aePress}</p><p>{press.notes}</p>
 <p>press.json　{"press.json" in row.sources && row.sources["press.json"]}</p><p>{row.id}.webp　{row.webp}</p>
 </details></section>
}
