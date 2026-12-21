import data from "./studies.json"
export const drift=data.groups.find(g=>g.id==="drift")!
export const driftDeck={fps:drift.fpsNum/drift.fpsDen,count:drift.frames,cols:drift.cols}
export const driftTime=driftDeck.fps+"fps ・ "+drift.frames+"f ・ "+(drift.frames/driftDeck.fps).toFixed(3)+"秒"
export function driftSettings(row=drift.rows[0]){
 const p=row.params
 if(!("sigma" in p))throw Error("DRIFT")
 return "drift.json　320px幅で光の広がりσ="+drift.rows.map(r=>r.id+" "+("sigma" in r.params?r.params.sigma:"")+"px").join(" ／ ")+"。この例は"+p.sigma+"px。芯幅"+p.width+"px固定。外周の総光量を曲線長あたり"+p.energy+"×倍率に正規化。触腕の巻き込みは"+p.lag+"f遅れ、露光"+p.exposure+"°。"
}
export const aeDrift="AE標準　①藍の海を作る　②ベジェ曲線で傘と触腕を描き、巻き込みを2f遅らせる　③4pxの芯を保持しGlowで光のみ抽出　④Fast Box Blurで拡散し、芯を除いて加算　⑤調整レイヤーのCurvesで整える。GlowやBlurの半径はσと直接等置せず、断面と総量で照合する。"

type Props={legacy:boolean;at:number;ready:string;seek:(f:number)=>void;swap:()=>void;replay:()=>void}
export function DriftPanel({legacy,at,ready,seek,swap,replay}:Props){
 const row=drift.rows[0], last=drift.frames-1
 const btn="rounded px-3 py-2 bg-white/10"
 return <section data-drift="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
 <div className="flex flex-wrap justify-between gap-2">
 <strong>{legacy?"旧版　灰色球と左右の直線":"DRIFT　輪郭と光の滲み"} ・ F{at}</strong>
 <span className="text-amber-200">{legacy?"30fps ・ 60f ・ 2秒":driftTime}</span></div>
 <div className="flex flex-wrap items-center gap-2">
 <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
 <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy?"DRIFTへ戻る":"旧版に切替"}</button>
 <span role="status">{ready==="failed"?"画像の読み込み失敗":ready!=="ready"?"準備中":at===(legacy?59:last)?"終了 ・ 次は先頭から":"単発再生"}</span>
 </div>
 {legacy?<p>同じコマ番号で切り替えます。F48以降から戻すとF{last}で停止します。</p>:
 <><div className="flex gap-1 flex-wrap">{drift.cues.map((n,i)=><button type="button" key={n} data-stop={n} aria-pressed={n===at} className={n===at?"rounded bg-amber-200 text-black px-2 py-2":btn} onClick={()=>seek(n)}>F{n} {["入り","始動","最接近","解放","終端"][i]}</button>)}</div>
 <p>{drift.notes}</p></>}
 <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
 <p>{driftSettings()}</p><p>{drift.template}</p><p>{aeDrift}</p><p>{drift.notes}</p>
 <p>drift.json　{"drift.json" in row.sources && row.sources["drift.json"]}</p><p>{row.id}.webp　{row.webp}</p>
 </details></section>
}
