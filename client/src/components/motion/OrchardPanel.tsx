import data from "./studies.json"
export const orchard=data.groups.find(g=>g.id==="orchard")!
export const orchardDeck={fps:orchard.fpsNum/orchard.fpsDen,count:orchard.frames,cols:orchard.cols}
export const orchardTime=orchardDeck.fps.toFixed(3)+"fps ・ "+orchard.frames+"f ・ "+(orchard.frames/orchardDeck.fps).toFixed(5)+"秒"
export function orchardSettings(){
 const p=orchard.rows[0].params
 if(!("windowB" in p)) throw Error("ORCHARD setup")
 return orchard.fpsNum+"/"+orchard.fpsDen+" fps ・ "+orchard.frames+"f ・ F"+p.anchor+"で同一構図。320px幅で左へ、遠景 "+p.backgroundSpeed.toFixed(2)+"、窓A "+p.windowA.toFixed(2)+"、窓B "+orchard.rows.map(r=>r.id+" "+("windowB" in r.params?r.params.windowB.toFixed(2):"")).join(" ／ ")+"、葉 "+p.leaf+" px/f。960px幅は3倍。露光間シフト方式で、窓Bは露光と露光の間に位置をずらします。"+p.exposure+"°シャッターの積分幅（露光中の移動量）は両案とも "+p.blur+"px（320px幅）。"
}
type Props={legacy:boolean;at:number;ready:string;seek:(f:number)=>void;swap:()=>void;replay:()=>void}
export function OrchardPanel({legacy,at,ready,seek,swap,replay}:Props){
 const row=orchard.rows[0], last=orchard.frames-1
 const btn="rounded px-3 py-2 bg-white/10"
 return <section data-orchard="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
 <div className="flex flex-wrap justify-between gap-2">
 <strong>{legacy?"旧版　図形とグリッド":"ORCHARD　4層の奥行き"} ・ F{at}</strong>
 <span className="text-amber-200">{legacy?"30fps ・ 60f ・ 2秒":orchardTime}</span></div>
 <div className="flex flex-wrap items-center gap-2">
 <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
 <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy?"ORCHARDへ戻る":"旧版に切替"}</button>
 <span role="status">{ready==="failed"?"画像の読み込み失敗":ready!=="ready"?"準備中":at===(legacy?59:last)?"終了 ・ 次は先頭から":"単発再生"}</span>
 </div>
 {legacy?<p>同じコマ番号で切り替えます。F54以降から戻すとF{last}で停止します。</p>:
 <><div className="flex gap-1 flex-wrap">{orchard.cues.map((n,i)=><button type="button" key={n} data-stop={n} aria-pressed={n===at} className={n===at?"rounded bg-amber-200 text-black px-2 py-2":btn} onClick={()=>seek(n)}>F{n} {["入り","葉と縁","同一構図","離れ","終端"][i]}</button>)}</div>
 <p>葉の向こうにある赤い窓の左端と、上の青い窓との間隔を追います。</p></>}
 <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
 <p>{orchardSettings()}</p><p>{orchard.template}</p>
 <p>space.json　{"space.json" in row.sources && row.sources["space.json"]}</p><p>{row.id}.webp　{row.webp}</p>
 </details></section>
}
