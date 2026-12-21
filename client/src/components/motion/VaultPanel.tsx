import data from "./studies.json"
export const vault=data.groups.find(g=>g.id==="vault")!
export const deck={fps:vault.fpsNum!/vault.fpsDen!,count:vault.frames!,cols:vault.cols!}
export const clockLabel=deck.fps.toFixed(3)+"fps ・ "+deck.count+"f ・ "+(deck.count/deck.fps).toFixed(3)+"秒"
export function vaultSettings(){
 const p=vault.rows[0].params
 if(!("lens" in p))throw Error("VAULT setup")
 return p.lens+"mm / "+p.distance.join("m → ")+"m / F"+p.cut+" 切替。左右点灯 "+vault.rows.map(r=>r.id+" F"+r.params.start[0]).join(" ／ ")+"。累積4f差あり。"
}
export function VaultPanel({legacy,at,ready,seek,swap,replay}:{legacy:boolean;at:number;ready:string;seek:(f:number)=>void;swap:()=>void;replay:()=>void}){
 const row=vault.rows[0]
 const btn="rounded px-3 py-2 bg-white/10"
 return <section data-vault="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
 <div className="flex flex-wrap justify-between gap-2">
 <strong>{legacy?"旧版　黒地 → 白地":"VAULT　空間開示"} ・ F{at}</strong>
 <span className="text-amber-200">{legacy?"30fps ・ 60f ・ 2秒":clockLabel}</span></div>
 <div className="flex flex-wrap items-center gap-2">
 <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
 <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy?"VAULTへ戻る":"旧版に切替"}</button>
 <span role="status">{ready==="failed"?"画像の読み込み失敗":ready!=="ready"?"準備中":at===(legacy?59:deck.count-1)?"終了 ・ 次は先頭から":"単発再生"}</span>
 </div>
 {legacy?<p>旧版は F30 で切替。切替時は同じコマ番号で停止し、新版の範囲外は F47 に戻ります。</p>:
 <><div className="flex gap-1 flex-wrap">{vault.cues.map((n,i)=><button type="button" key={n} data-stop={n} aria-pressed={n===at} className={n===at?"rounded bg-amber-200 text-black px-2 py-2":btn} onClick={()=>seek(n)}>F{n} {["寄り","遠景","中央","点灯","全点灯"][i]}</button>)}</div>
 <p>遠景に切り替わった瞬間、中央の開口を探します。4コマ後に両側が光ります。</p></>}
 <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">新版の再現設定 ・ 既定値との差 ・ SHA-256</summary>
 <p>{vaultSettings()} 24000/1001 fps、F0–47。</p><p>{vault.template}</p>
 <p>prelight.json　{"prelight.json" in row.sources && row.sources["prelight.json"]}</p><p>{row.id}.webp　{row.webp}</p>
 </details></section>
}
