import data from "./studies.json"
export const silk=data.groups.find(g=>g.id==="silk")!
export const silkDeck={fps:silk.fpsNum/silk.fpsDen,count:silk.frames,cols:silk.cols}
export const silkTime=silkDeck.fps.toFixed(3)+"fps ・ "+silk.frames+"f ・ "+(silk.frames/silkDeck.fps).toFixed(5)+"秒"
export function silkSettings(row= silk.rows[0]){
 const p=row.params
 if(!("sourceMM" in p))throw Error("SILK parameters")
 return silk.fpsNum+"/"+silk.fpsDen+" fps ・ "+p.exposure+"°。silk.json / look.json（320幅） 光源幅"+p.sourceMM+"mm × 板から絹"+p.gapMM+"mm ÷ 光源から板"+p.distanceMM+"mm → 半影（光の境目）"+p.edge+"px。F9–35の影の端 x = "+p.origin+(p.sign<0?" − ":" ＋ ")+p.travel+" × ((f−9)/26)^"+p.power+" px。F35残光 x="+p.center35.toFixed(2)+" → F36左主光重心 x="+p.center36.toFixed(2)+"。透過係数"+p.transmission+"。基準はCPU描画 film.py。Blender 6パス合成は同一圧縮時に丸め等で最大平均0.045階調のRGB差。"
}
export const aeSilk="AE標準手順　①背景をCurvesで整える　②絹にTritone　③遮光板シェイプをルミナンスマットにしてFast Box Blurで縁を調整　④左縁に透過リムを加算　⑤調整レイヤーのCurvesで明部を抑える。"

type Props={legacy:boolean;at:number;ready:string;seek:(f:number)=>void;swap:()=>void;replay:()=>void}
export function SilkPanel({legacy,at,ready,seek,swap,replay}:Props){
 const row=silk.rows[0], last=silk.frames-1
 const btn="rounded px-3 py-2 bg-white/10"
 return <section data-silk="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
 <div className="flex flex-wrap justify-between gap-2">
 <strong>{legacy?"旧版　灰色球と水平縞":"SILK　影の行き先と透過光"} ・ F{at}</strong>
 <span className="text-amber-200">{legacy?"30fps ・ 60f ・ 2秒":silkTime}</span></div>
 <div className="flex flex-wrap items-center gap-2">
 <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
 <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy?"SILKへ戻る":"旧版に切替"}</button>
 <span role="status">{ready==="failed"?"画像の読み込み失敗":ready!=="ready"?"準備中":at===(legacy?59:last)?"終了 ・ 次は先頭から":"単発再生"}</span>
 </div>
 {legacy?<p>同じコマ番号で切り替えます。F54以降から戻すとF{last}で停止します。</p>:
 <><div className="flex gap-1 flex-wrap">{silk.cues.map((n,i)=><button type="button" key={n} data-stop={n} aria-pressed={n===at} className={n===at?"rounded bg-amber-200 text-black px-2 py-2":btn} onClick={()=>seek(n)}>F{n} {["入り","始動","絞り","残光","全景","終端"][i]}</button>)}</div>
 <p>Y278　F35の左残光からF36の蜜色の輪郭を追います。</p></>}
 <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
 <p>{silkSettings()}</p><p>{silk.template}</p><p>{aeSilk}</p><p>{silk.notes}</p><p>look.json　{"look.json" in row.sources && row.sources["look.json"]}</p>
 <p>silk.json　{"silk.json" in row.sources && row.sources["silk.json"]}</p><p>{row.id}.webp　{row.webp}</p>
 </details></section>
}
