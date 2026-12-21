import React from "react";
import data from "./studies.json"
export const dart=data.groups.find(g=>g.id==="dart")!
export const dartDeck={fps:dart.fpsNum/dart.fpsDen,count:dart.frames,cols:dart.cols}
export const dartTime=dartDeck.fps+"fps ・ "+dart.frames+"f ・ "+(dart.frames/dartDeck.fps).toFixed(3)+"秒"
export function dartSettings(row=dart.rows[0]){
 const p=row.params
 if(!("holdFrames" in p))throw Error("DART")
 return "dart.json　鳥の保持間隔 "+p.holdFrames+"f。参照コマは h×floor(F/h)。F6〜34で t を0〜1へ正規化し、s=4t³−3t⁴。320幅の中心は(55+210s, 50+80s)、翼は−35°→10°。"
}
export const aeDart="AE標準　空と水面線を分離し、鳥の移動と各部の変形を単一透明プリコンポ内に配置。鳥のみにPosterize Timeを24または12fpsで適用。各層0〜1FX。Drop Shadow・ブラー・フレームブレンド OFF。AE実機一致は未実測。"
type Props={legacy:boolean;at:number;ready:string;seek:(f:number)=>void;swap:()=>void;replay:()=>void}
export function DartPanel({legacy,at,ready,seek,swap,replay}:Props){
 const row=dart.rows[0], last=dart.frames-1
 const btn="rounded px-3 py-2 bg-white/10"
 return <section data-dart="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
 <div className="flex flex-wrap justify-between gap-2">
 <strong>{legacy?"旧版　2球の比較":"DART　カワセミの急降下"} ・ F{at}</strong>
 <span className="text-amber-200">{legacy?"30fps ・ 60f ・ 2秒":dartTime}</span></div>
 <div className="flex flex-wrap items-center gap-2">
 <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
 <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy?"DARTへ戻る":"旧版に切替"}</button>
 <span role="status">{ready==="failed"?"画像の読み込み失敗":ready!=="ready"?"準備中":at===(legacy?59:last)?"終了 ・ 次は先頭から":"単発再生"}</span>
 </div>
 {legacy?<p>同じコマ番号で切り替えます。F48以降から戻すとF{last}で停止します。</p>:
 <><div className="flex gap-1 flex-wrap">{dart.cues.map((n,i)=><button type="button" key={n} data-stop={n} aria-pressed={n===at} className={n===at?"rounded bg-amber-200 text-black px-2 py-2":btn} onClick={()=>seek(n)}>F{n} {["入り","始動","加速","直前","保持","更新","静止","終端"][i]}</button>)}</div>
 <p>{dart.notes}</p></>}
 <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
 <p>{dartSettings()}</p><p>{dart.template}</p><p>{aeDart}</p><p>{dart.notes}</p>
 <p>dart.json　{"dart.json" in row.sources && row.sources["dart.json"]}</p><p>{row.id}.webp　{row.webp}</p>
 </details></section>
}
