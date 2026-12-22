import React,{useState,useEffect} from "react"
import settings from "../../../../shared/motionDictionary/phase1/phase1_presets_batch1.json"
import combinations from "../../../../shared/motionDictionary/phase1/phase1_combos_batch1.json"
import second from "../../../../shared/motionDictionary/phase1/phase1_presets_batch2.json"
import more from "../../../../shared/motionDictionary/phase1/phase1_combos_batch2.json"
import nextReal from "../../../../shared/motionDictionary/phase2/phase2_s_combos_batch2.json"
import real from "../../../../shared/motionDictionary/phase2/phase2_s_combos_batch1.json"
import work from "../../../../shared/motionDictionary/phase3/phase3_a_combos_batch1.json"
import work2 from "../../../../shared/motionDictionary/phase3/phase3_a_combos_batch2.json"
const terms:Record<string,string>={"combo.p2s.01": "反射帯 回転", "combo.p2s.02": "赤い軸", "combo.p2s.03": "暗転", "combo.p2s.04": "時刻表 交通", "combo.p2s.05": "波", "combo.p2s.06": "紙めくり", "combo.p2s.07": "明暗反転 打音", "combo.p2s.08": "前景紙", "combo.p2s.09": "折り紙 飛翔", "combo.p2s.10": "色面反転 筆記", "combo.p2s.11": "白い余白", "combo.p2s.12": "冷暖 帰還", "combo.p2s.13": "窓 水面反射", "combo.p2s.14": "逆光全景 浮遊", "combo.p2s.15": "固定見出し 背景後退", "combo.p2s.16": "暗い布 回り込み", "combo.p3a.01": "商品列 消失点", "combo.p3a.02": "スポーツ 手元", "combo.p3a.03": "採用動画 握手", "combo.p3a.04": "返信 固定メニュー", "combo.p3a.05": "人数 数値訴求", "combo.p3a.06": "端末 全画面化", "combo.p3a.07": "3面 広告比較", "combo.p3a.08": "インタビュー 立体文字", "combo.p3a.09": "現場 企業告知", "combo.p3a.10": "原因と結果 概念図", "combo.p3a.11": "ロゴアニメ ブランド終止", "combo.p3a.12": "キネティック 長尺タイポ", "combo.p3a.13": "回転展示 質感切替", "combo.p3a.14": "グリッド 織り目", "combo.p3a.15": "紙片 コラージュ", "combo.p3a.16": "色相反転 回想", "combo.p3a.17": "路面標示 経路案内", "combo.p3a.18": "進捗バー 完了画面", "combo.p3a.19": "ジングル 円周文字", "combo.p3a.20": "周年数字 決め止め"}
const ps=[...settings.presets,...second.presets],cs=[...combinations.combos,...more.combos,...real.combos,...nextReal.combos,...work.combos,...work2.combos]
export const normalizeTerm=(s:string)=>s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ")
const groups=["live_j_l_cut_audio_bridge|jカット|lカット|音声先行|残響","audio_riser_silence_drop|無音|ライザー|ドロップ","audio_whoosh_impact_sync|風切り音","cam_dolly_push|ドリー","cam_rack_focus_dof|焦点送り|ラックフォーカス","live_shallow_dof_isolation|浅被写界深度","light_cinematic_rim|リムライト","light_film_halation|ハレーション|グレイン","light_noir_hard_shadow|ハードシャドウ","color_teal_orange_cinema|ティール&オレンジ|寒暖","live_smash_cut_contrast|スマッシュカット","live_action_match_cut|アクションつなぎ","コマ落とし|2コマ打ち|posterize time|ステップ|12fps","罫|マスク|見出し","拍|衝撃|接地","スライド|slide","グリッチ|信号断|shift channels","線画|ラインドロー|trim paths"].map(x=>x.split("|"))
function match(q:string,values:string[]){
 const key=normalizeTerm(q),str=normalizeTerm(values.join(" "))
 return [key,...groups.filter(g=>g.includes(key)).flat()].some(k=>str.includes(k))
}
const isReal=(x:typeof cs[number]):x is typeof real.combos[number]=>"source" in x
const presetHit=(q:string,p:typeof ps[number])=>match(q,[p.title,p.technique_id,p.preset_id,...p.tags,p.apply])
const comboHit=(q:string,c:typeof cs[number])=>match(q,[c.title,c.combo_id,...c.tags,c.apply,...c.technique_ids,...c.preset_refs,...c.ae.steps,...(isReal(c)?[c.source.title,c.observation,c.interaction,terms[c.combo_id]??""]:[])])
export function related(q:string,id:string){
 if(q.startsWith("tech."))return q===id
 return ps.some(p=>p.technique_id===id&&presetHit(q,p))||cs.some(c=>c.technique_ids.includes(id)&&comboHit(q,c))
}
const badge=<span className="inline-block rounded border border-amber-300/30 bg-amber-300/10 px-2 py-1 text-[11px] text-amber-200">候補・未認定／自動推薦対象外</span>
const chip="rounded-md border border-white/15 bg-white/5 px-2.5 py-2 text-left text-xs hover:bg-white/10 break-words"
const ap=(keys:string[])=>keys.map(k=>k+" "+settings.anti_patterns[k as keyof typeof settings.anti_patterns]).join(" ／ ")
function Copy({item}:{item:unknown}){
 const [msg,set]=useState("")
 const str=JSON.stringify(item,null,2)
 return <div><button type="button" data-copy="" className={chip} onClick={async()=>{try{await navigator.clipboard.writeText(str);set("コピー済み")}catch{set("手動コピー")}}}>設定JSONコピー</button> <span aria-live="polite">{msg}</span>{msg==="手動コピー"&&<textarea aria-label="設定JSON" className="w-full text-black" readOnly onFocus={e=>e.target.select()} value={str}/>}</div>
}
export function Proposal({id}:{id:string}){
 const p=ps.find(x=>x.technique_id===id)
 if(!p)return null
 const v=p.proposal,curve=settings.curves[v.curve as keyof typeof settings.curves]
 return <details className="min-w-0 rounded-lg border border-teal-300/30 bg-teal-400/5 p-3 text-xs leading-relaxed [overflow-wrap:anywhere]" data-proposal={p.preset_id}>
 <summary className="cursor-pointer font-semibold">実務設定案（候補）　{badge}</summary>
 <div className="mt-3 space-y-2">
 <p>現行　{p.old.summary}</p><p className="text-teal-200">提案　{p.reason} ・ {v.fps}fps ／ 相対F0〜{v.last_frame}</p>
 <p>{p.preset_id.startsWith("proposal.b2.")?second.units:settings.units}　{"arrival_in_pct" in curve?"影響度　出発 "+curve.departure_out_pct+"% → 到着 "+curve.arrival_in_pct+"%":"保持　"+curve.scope}</p>
 <div className="rounded bg-black/25 p-2">{Object.entries(v.controls).map(([k,x])=><div key={k} className="py-1"><span className="text-white/60">{k}　</span><code>{JSON.stringify(x)}</code></div>)}</div>
 <ol>{v.layers_top_down.map((l,i)=><li key={i}>{i+1}. {l.role}　{l.fx.join(" → ")||"FXなし"}</li>)}</ol>
 <p>適用　{p.apply} ／ 除外　{p.exclude}</p><p>{ap(p.anti_pattern_ids)}</p>
 <p>根拠　{p.source_ids.join(" ・ ")}。集計から設計した試験値です。</p>
 <p>未実測　{p.unmeasured.join(" ／ ")}</p><Copy item={p}/></div></details>
}
export function Shelf({q,open,label}:{label:(t:string)=>string,q:string,open:(id:string)=>void}){
 const [id,set]=useState(()=>new URLSearchParams(location.search).get("combo")||"")
 const section=(key:string)=>key.startsWith("combo.p3a.")?3:key.startsWith("combo.p2s.")?2:key.startsWith("combo.b")?1:0
 const [filter,setFilter]=useState(()=>section(id))
 const hits=cs.filter(c=>comboHit(q,c))
 const active=q?(hits.length&&hits.every(c=>section(c.combo_id)===section(hits[0].combo_id))?section(hits[0].combo_id):0):filter
 const pp=ps.filter(p=>presetHit(q,p)),cc=hits.filter(c=>!active||section(c.combo_id)===active)
 useEffect(()=>{if(q)setFilter(0)},[q])
 const current=cc.find(c=>c.combo_id===id)
 function choose(next:string){
  const u=new URL(location.href)
  if(next)u.searchParams.set("combo",next);else u.searchParams.delete("combo")
  history.replaceState(history.state,"",u);set(next)
 }
 useEffect(()=>{if(id&&cs.some(c=>c.combo_id===id)&&!new URLSearchParams(location.search).has("tech"))document.querySelector("[data-selected]")?.scrollIntoView({block:"center"})},[])
 useEffect(()=>{if(q&&cc.length===1&&cc[0].combo_id!==id)choose(cc[0].combo_id)
 else if(q&&id&&!current)choose("")},[q])
 if(!pp.length&&!cc.length)return null
 return <section id="phase-cards" data-phase="" className="min-w-0 rounded-xl border border-teal-300/25 bg-teal-400/5 p-4 space-y-3 text-xs leading-relaxed [overflow-wrap:anywhere]">
 <div className="flex flex-wrap items-center gap-2"><b className="text-sm">プロ複合演出（候補）{cc.length}組</b>{badge}</div>
 <div data-filters="" className="flex flex-wrap gap-2">{["すべて","Phase 1","S評価","A+/A実務"].map((text,i)=><button type="button" key={text} data-filter={i} aria-pressed={active===i} disabled={!!q} onClick={()=>{setFilter(i);if(id&&i&&section(id)!==i)choose("")}} className={chip+(active===i?" bg-teal-950 text-teal-200 border-teal-300":"")}>{text} ({hits.filter(c=>!i||section(c.combo_id)===i).length})</button>)}</div>
 {!!q&&<p>検索中は一致する区分を自動表示します。絞り込みを変えるには検索欄を空にしてください。</p>}
 {["第1弾　2D・タイポ・転換・拍","第2弾　光・色・カメラ・編集・音","Phase 2　実在S評価作品","Phase 3　実在A+/A実務転用"].map((title,i)=>{
 const group=cc.filter(c=>c.combo_id.startsWith(i===3?"combo.p3a.":i===2?"combo.p2s.":"combo.b"+(i+1)+"."))
 if(!group.length)return null
 return <div key={title}><h4 className="mb-2 font-semibold text-white/80">{title}（{group.length}組）</h4>
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">{group.map(c=><button type="button" key={c.combo_id} data-combo={c.combo_id} aria-pressed={c===current} className={chip+(c===current?" text-teal-200 border-teal-300":"")} onClick={()=>choose(id===c.combo_id?"":c.combo_id)}><span className="text-teal-300">{c.combo_id.slice(-2)}　</span>{c.title}</button>)}</div>
 </div>})}
 {current&&<article key={current.combo_id} data-selected={current.combo_id} className="space-y-2 rounded-lg bg-black/25 p-3">
 <h4 className="font-bold text-sm">{current.title}</h4>{isReal(current)?<div data-source="" className="space-y-2">
 <div className="rounded-md border border-white/15 p-3"><b>出典　{current.source.title}</b><p>評価 {current.source.rating}　原尺 F{current.frame_window.join("〜F")}</p><p>{current.time_window_sec.join("〜")} 秒　{current.observation_basis}</p></div>
 <p><b className="text-teal-200">原尺の観察</b>　{current.observation}</p>
 <p><b className="text-amber-200">演出仮説</b>　{current.interaction}</p>
 <h5 className="font-bold">再現案（作例の先頭をF0とする）</h5></div>:<p>{current.interaction}</p>}
 <div className="flex flex-wrap gap-2">{current.technique_ids.map(t=><button type="button" key={t} className={chip} data-component={t} onClick={()=>open(t)}>{label(t)} ↗</button>)}</div>
 <p>上から　{current.ae.layers_top_down.join(" → ")} ／ {current.ae.fps}fps</p>
 <ol>{current.ae.steps.map((s,i)=><li key={i}>{i+1}. {s}</li>)}</ol>
 {current.combo_id==="combo.p3a.07"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo33="" onClick={()=>open("tech.card_cascade")}>代表デモを見る</button><a data-study33="" className={chip} href="?example=B934#converge">2案を同期比較</a></div>}
 {current.combo_id==="combo.p2s.15"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo35="" onClick={()=>open("tech.cam_dolly_push")}>代表デモを見る</button><a data-study35="" className={chip} href="?example=Z514#echo">2案を同期比較</a></div>}
 {"verification_note" in current && typeof current.verification_note==="string" && <p className="border-l-2 border-amber-300 pl-3 text-amber-100">{current.verification_note}</p>}
 <p>適用　{current.apply} ／ 除外　{current.exclude}</p><p>{ap(current.anti_pattern_ids)}</p>
 <p className="text-teal-200">比較する一点　{current.ab_test}</p>
 <p>根拠　{current.source_ids.join(" ・ ")}　{current.evidence_class}</p>
 <p>未実測　{current.unmeasured.join(" ／ ")}</p><Copy item={current}/></article>}
 {!!pp.length&&<><b className="block">実務設定案（候補）{pp.length}件</b><div className="flex flex-wrap gap-2">{pp.map(p=><button type="button" data-setting={p.preset_id} key={p.preset_id} className={chip} onClick={()=>open(p.technique_id)}>{p.title} ↗</button>)}</div></>}
 </section>
}
