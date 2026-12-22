import React,{useState,useEffect,useRef} from "react"
import { X, Play, Film, Sparkles, MousePointerClick } from "lucide-react"
import settings from "../../../../shared/motionDictionary/phase1/phase1_presets_batch1.json"
import combinations from "../../../../shared/motionDictionary/phase1/phase1_combos_batch1.json"
import second from "../../../../shared/motionDictionary/phase1/phase1_presets_batch2.json"
import more from "../../../../shared/motionDictionary/phase1/phase1_combos_batch2.json"
import nextReal from "../../../../shared/motionDictionary/phase2/phase2_s_combos_batch2.json"
import real from "../../../../shared/motionDictionary/phase2/phase2_s_combos_batch1.json"
import work from "../../../../shared/motionDictionary/phase3/phase3_a_combos_batch1.json"
import work2 from "../../../../shared/motionDictionary/phase3/phase3_a_combos_batch2.json"
import {
  MOTION_CARDS_BY_ID,
  buildAutoplayEmbedUrl,
  buildVideoThumbnailFallback,
  extractYouTubeId,
  formatTimeSec,
} from "@/lib/motionDictionary"
import type { Video } from "@/lib/types"
import MotionPreviewCanvas, { ImpactPreview } from "./MotionPreviewCanvas"
import ExtendedDomainCanvas from "./ExtendedDomainCanvas"
import YouTubeSegmentLoopEmbed from "./YouTubeSegmentLoopEmbed"
import ComboPreviewCanvas from "./ComboPreviewCanvas"
import { BATCH_STUDIES, BATCH_BY_COMBO } from "./BatchStudyPanel"
import { COMBO_EFFECTS } from "./comboEffects"

const REFRESHED_IMPACT_IDS = new Set([
  "tech.cam_rack_focus_dof",
  "tech.live_smash_cut_contrast",
  "tech.layer_parallax",
  "tech.light_noir_hard_shadow",
  "tech.light_neon_cyber_bloom",
  "tech.text_mask_slide",
  "tech.stepped_motion",
  "tech.card_cascade",
  "tech.cam_dolly_push",
  "tech.stripe_wipe",
  "tech.number_count_up",
  "tech.light_duotone_cross",
  "tech.panel_expand",
  "tech.overshoot_pop_in",
  "tech.line_draw",
  "tech.snap_slide",
  "tech.iris_wipe",
  "tech.zoom_match_cut",
  "tech.line_boil",
  "tech.glitch_hit",
  "tech.char_stagger",
  "tech.beat_pulse",
  "tech.light_sweep",
  "tech.whip_pan",
  "tech.wedge_wipe",
  "tech.radial_burst",
  "tech.vortex_ring",
  "tech.cam_orbit_arc",
  "tech.cam_dolly_zoom",
  "tech.cam_crane_pedestal",
  "tech.cam_whip_z_pass",
  "tech.space_3d_card_flip",
])

const VERIFIED_COMBO_IDS = new Set(["combo.p3a.07", "combo.p2s.15", "combo.p2s.04", "combo.p3a.18", "combo.p2s.10", "combo.p3a.04", "combo.p3a.10", "combo.b1.01", "combo.b1.04", "combo.p3a.11", "combo.p3a.05", "combo.b1.02", "combo.b1.03", "combo.b1.06", "combo.b1.05", "combo.p2s.01", "combo.p2s.02", "combo.p3a.19", "combo.p3a.13", "combo.p2s.06"])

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
const comboHit=(q:string,c:typeof cs[number])=>{
 const eff=COMBO_EFFECTS[c.combo_id]
 return match(q,[c.title,c.combo_id,...c.tags,c.apply,...c.technique_ids,...c.preset_refs,...c.ae.steps,...(eff?[eff.effect,...eff.bestFor]:[]),...(isReal(c)?[c.source.title,c.observation,c.interaction,terms[c.combo_id]??""]:[])])
}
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

function TechSinglePreview({techId}:{techId:string}){
 const card=MOTION_CARDS_BY_ID.get(techId)
 if(REFRESHED_IMPACT_IDS.has(techId)){
  return <div className="w-full aspect-video rounded-lg overflow-hidden bg-black/40 border border-white/10"><ImpactPreview id={techId} playing={true}/></div>
 }
 if(!card){
  return <div className="w-full aspect-video rounded-lg bg-black/40 border border-white/10 flex items-center justify-center text-white/50 text-xs">構成技法デモ（{techId}）</div>
 }
 if(card.domain!=="2d_motion"&&card.domain!=="micro_fx"){
  return <div className="w-full aspect-video rounded-lg overflow-hidden bg-black/40 border border-white/10"><ExtendedDomainCanvas techniqueId={card.id} domain={card.domain} playing={true}/></div>
 }
 return <div className="w-full aspect-video rounded-lg overflow-hidden bg-black/40 border border-white/10"><MotionPreviewCanvas techniqueId={card.id} playing={true}/></div>
}

interface RealRefInfo {
 videoId: string
 title: string
 rating?: string
 startSec: number
 endSec: number
 matchedVideo?: Video
 isFallbackFromTech?: boolean
}

function resolveRealRef(c: typeof cs[number], videosById?: Map<string, Video>): RealRefInfo | null {
 if (isReal(c)) {
  const startSec = Math.max(0, c.time_window_sec[0] ?? 0)
  const endSec = Math.max(startSec + 2.8, Math.min(c.time_window_sec[1] ?? startSec + 4, startSec + 4.8))
  return {
   videoId: c.source.video_id,
   title: c.source.title,
   rating: c.source.rating,
   startSec,
   endSec,
   matchedVideo: videosById?.get(c.source.video_id),
   isFallbackFromTech: false,
  }
 }
 // For Phase 1 (reference book / PRO30 combos), look up a constituent technique's verified real video sample
 for (const t of c.technique_ids) {
  const card = MOTION_CARDS_BY_ID.get(t)
  const p0 = card?.pilotSamples?.[0]
  if (p0) {
   const s = p0.clip_window_sec?.[0] ?? 0
   const e = Math.max(s + 2.8, Math.min(p0.clip_window_sec?.[1] ?? s + 4, s + 4.8))
   return {
    videoId: p0.video_id,
    title: p0.video_title || p0.video_id,
    startSec: s,
    endSec: e,
    matchedVideo: videosById?.get(p0.video_id),
    isFallbackFromTech: true,
   }
  }
  const d0 = card?.dailyCandidates?.[0]
  if (d0) {
   const s = d0.start_sec ?? 0
   const e = Math.max(s + 2.8, Math.min(d0.end_sec ?? s + 4, s + 4.8))
   return {
    videoId: d0.video_id,
    title: d0.video_title || d0.video_id,
    startSec: s,
    endSec: e,
    matchedVideo: videosById?.get(d0.video_id),
    isFallbackFromTech: true,
   }
  }
 }
 return null
}

function ComboRealGridPreview({
 refInfo,
 playing,
 isOnline,
}: {
 refInfo: RealRefInfo
 playing: boolean
 isOnline: boolean
}) {
 const boxRef = useRef<HTMLDivElement | null>(null)
 const [inView, setInView] = useState(false)

 useEffect(() => {
  const el = boxRef.current
  if (!el || typeof IntersectionObserver === "undefined") { setInView(true); return }
  const io = new IntersectionObserver(entries => { if (entries[0]) setInView(entries[0].isIntersecting) }, { rootMargin: "80px", threshold: 0.1 })
  io.observe(el)
  return () => io.disconnect()
 }, [])

 if (!isOnline) {
  return <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black/60 border border-white/10 p-3 flex flex-col justify-center gap-1 text-left">
   <span className="text-[11px] font-bold text-white/90 line-clamp-2">{refInfo.title}</span>
   <span className="text-[10px] font-mono text-amber-300">{formatTimeSec(refInfo.startSec)}〜{formatTimeSec(refInfo.endSec)}</span>
   <span className="text-[10px] text-white/50">オフライン版は外部動画遮断（Web版で実映像再生）</span>
  </div>
 }

 const thumb = buildVideoThumbnailFallback(refInfo.videoId, refInfo.matchedVideo?.thumbnail)
 const ytId = extractYouTubeId(refInfo.videoId, refInfo.matchedVideo?.videoUrl)
 const embedUrl = buildAutoplayEmbedUrl(refInfo.videoId, {
  startSec: refInfo.startSec,
  endSec: refInfo.endSec,
  dbEmbedUrl: refInfo.matchedVideo?.embedUrl,
  dbVideoUrl: refInfo.matchedVideo?.videoUrl,
  backgroundMode: true,
 })
 const isVimeo = Boolean(!ytId && (embedUrl && /vimeo\.com/i.test(embedUrl) || /^\d+$/.test(refInfo.videoId)))
 const shouldPlayYt = Boolean(ytId && playing && inView)

 return <div ref={boxRef} className="relative w-full aspect-video rounded-lg overflow-hidden bg-black border border-white/10 flex items-center justify-center">
  {thumb ? (
   <img src={thumb} alt={refInfo.title} loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-85" />
  ) : (
   <span className="text-[11px] text-white/60 font-mono">{refInfo.videoId}</span>
  )}
  {shouldPlayYt && ytId && (
   <YouTubeSegmentLoopEmbed
    youtubeId={ytId}
    startSec={refInfo.startSec}
    endSec={refInfo.endSec}
    title={refInfo.title}
    backgroundMode
    loopSegment
    className="absolute inset-0 w-full h-full border-0 pointer-events-none scale-[1.06]"
   />
  )}
  <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-2 py-1 flex items-center justify-between text-[10px] pointer-events-none">
   <span className="text-white/95 truncate max-w-[64%] drop-shadow">{refInfo.title}</span>
   <span className="font-mono text-amber-300 flex-shrink-0 drop-shadow">
    {isVimeo ? `Vimeo ${formatTimeSec(refInfo.startSec)}〜` : `🔁 ${formatTimeSec(refInfo.startSec)}-${formatTimeSec(refInfo.endSec)}`}
   </span>
  </div>
 </div>
}

export function Shelf({
 q,
 open,
 label,
 videosById,
 onOpenVideoModal,
 visualMode,
}:{
 label:(t:string)=>string
 q:string
 open:(id:string)=>void
 videosById?:Map<string,Video>
 onOpenVideoModal?:(video:Video,startSec?:number)=>void
 visualMode?:"abstract"|"real"
}){
 const [id,set]=useState(()=>new URLSearchParams(location.search).get("combo")||"")
 const section=(key:string)=>key.startsWith("combo.p3a.")?3:key.startsWith("combo.p2s.")?2:key.startsWith("combo.b")?1:0
 const [filter,setFilter]=useState(()=>section(id))
 const [previewMode,setPreviewMode]=useState<string>("__combo__")
 const [autoPlay,setAutoPlay]=useState(true)
 const [cardMode,setCardMode]=useState<"abstract"|"real">(visualMode??"abstract")
 const [hoverId,setHoverId]=useState("")
 useEffect(()=>{if(visualMode)setCardMode(visualMode)},[visualMode])
 const hits=cs.filter(c=>comboHit(q,c))
 const active=q?(hits.length&&hits.every(c=>section(c.combo_id)===section(hits[0].combo_id))?section(hits[0].combo_id):0):filter
 const pp=ps.filter(p=>presetHit(q,p)),cc=hits.filter(c=>!active||section(c.combo_id)===active)
 useEffect(()=>{if(q)setFilter(0)},[q])
 const current=cc.find(c=>c.combo_id===id)
 useEffect(()=>{setPreviewMode("__combo__")},[current?.combo_id])
 useEffect(()=>{
  if(!current)return
  const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")choose("")}
  window.addEventListener("keydown",onKey)
  return()=>window.removeEventListener("keydown",onKey)
 },[current?.combo_id])
 function choose(next:string){
  const u=new URL(location.href)
  if(next)u.searchParams.set("combo",next);else u.searchParams.delete("combo")
  history.replaceState(history.state,"",u);set(next)
 }
 useEffect(()=>{if(q&&cc.length===1&&cc[0].combo_id!==id)choose(cc[0].combo_id)
 else if(q&&id&&!current)choose("")},[q])
 if(!pp.length&&!cc.length)return null

 const isOnline=!!(videosById&&videosById.size>0)
 const currentReal=current?resolveRealRef(current,videosById):null
 const currentYtId=currentReal&&isOnline?extractYouTubeId(currentReal.videoId,currentReal.matchedVideo?.videoUrl):null
 const currentThumb=currentReal&&isOnline?buildVideoThumbnailFallback(currentReal.videoId,currentReal.matchedVideo?.thumbnail):""
 const currentEffect=current?COMBO_EFFECTS[current.combo_id]:undefined

 return <section id="phase-cards" data-phase="" className="min-w-0 rounded-xl border border-teal-300/25 bg-teal-400/5 p-4 space-y-4 text-xs leading-relaxed [overflow-wrap:anywhere]">
 <div className="flex flex-wrap items-center justify-between gap-3">
  <div className="flex flex-wrap items-center gap-2">
   <b className="text-sm sm:text-base text-white">プロ複合演出（候補）{cc.length}組</b>
   {badge}
  </div>
  <div className="flex flex-wrap items-center gap-2">
   <div data-combo-visual-toggle="" className="inline-flex items-center rounded-lg border border-white/15 bg-black/40 p-0.5 text-[11px]">
    <button type="button" data-combo-mode="abstract" onClick={()=>setCardMode("abstract")} className={"inline-flex items-center gap-1 px-2.5 py-1 rounded-md "+(cardMode==="abstract"?"bg-cinematic-red text-white font-bold":"text-white/65 hover:text-white")}><Sparkles className="w-3 h-3"/>抽象デモ</button>
    <button type="button" data-combo-mode="real" onClick={()=>setCardMode("real")} className={"inline-flex items-center gap-1 px-2.5 py-1 rounded-md "+(cardMode==="real"?"bg-cinematic-red text-white font-bold":"text-white/65 hover:text-white")}><Film className="w-3 h-3"/>プロ実映像</button>
   </div>
   <div className="inline-flex items-center rounded-lg border border-white/15 bg-black/30 p-0.5 text-[11px]">
    <button type="button" onClick={()=>setAutoPlay(true)} className={"inline-flex items-center gap-1 px-2.5 py-1 rounded-md "+(autoPlay?"bg-teal-500/25 text-teal-100 font-semibold":"text-white/60 hover:text-white")}><Play className="w-3 h-3"/>自動再生</button>
    <button type="button" onClick={()=>setAutoPlay(false)} className={"inline-flex items-center gap-1 px-2.5 py-1 rounded-md "+(!autoPlay?"bg-teal-500/25 text-teal-100 font-semibold":"text-white/60 hover:text-white")}><MousePointerClick className="w-3 h-3"/>ホバー</button>
   </div>
  </div>
 </div>

 <div data-filters="" className="flex flex-wrap gap-2">{["すべて","Phase 1","S評価","A+/A実務"].map((text,i)=><button type="button" key={text} data-filter={i} aria-pressed={active===i} disabled={!!q} onClick={()=>{setFilter(i);if(id&&i&&section(id)!==i)choose("")}} className={chip+(active===i?" bg-teal-950 text-teal-200 border-teal-300":"")}>{text} ({hits.filter(c=>!i||section(c.combo_id)===i).length})</button>)}</div>
 {!!q&&<p>検索中は一致する区分を自動表示します。絞り込みを変えるには検索欄を空にしてください。</p>}

 {["第1弾　2D・タイポ・転換・拍","第2弾　光・色・カメラ・編集・音","Phase 2　実在S評価作品","Phase 3　実在A+/A実務転用"].map((title,i)=>{
 const group=cc.filter(c=>c.combo_id.startsWith(i===3?"combo.p3a.":i===2?"combo.p2s.":"combo.b"+(i+1)+"."))
 if(!group.length)return null
 return <div key={title} className="space-y-2.5">
  <h4 className="font-semibold text-white/85 text-xs sm:text-sm">{title}（{group.length}組）</h4>
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
   {group.map(c=>{
    const eff=COMBO_EFFECTS[c.combo_id]
    const isPlaying=autoPlay||hoverId===c.combo_id
    const rInfo=cardMode==="real"?resolveRealRef(c,videosById):null
    return <button type="button" key={c.combo_id} data-combo={c.combo_id} aria-pressed={c===current}
     onMouseEnter={()=>setHoverId(c.combo_id)} onMouseLeave={()=>setHoverId("")}
     onClick={()=>choose(c.combo_id)}
     className={"group text-left rounded-xl border p-2.5 bg-[#0e131c]/90 hover:bg-[#131a26] transition-all flex flex-col gap-2 "+(c===current?"border-teal-300 ring-1 ring-teal-300/40":"border-white/10 hover:border-teal-300/50")}>
     <div className="relative w-full">
      {cardMode==="real"&&rInfo?(
       <ComboRealGridPreview refInfo={rInfo} playing={isPlaying} isOnline={isOnline}/>
      ):(
       <ComboPreviewCanvas comboId={c.combo_id} playing={isPlaying}/>
      )}
      <div className="pointer-events-none absolute top-1.5 left-1.5 flex items-center gap-1 z-20">
       <span className="px-1.5 py-0.5 rounded bg-black/75 border border-white/15 font-mono text-[10px] text-teal-200">{c.combo_id.slice(-2)}</span>
       {cardMode==="abstract"&&VERIFIED_COMBO_IDS.has(c.combo_id)&&<span className="px-1.5 py-0.5 rounded bg-emerald-500/85 text-black font-bold text-[10px]">検証済デモ</span>}
       {cardMode==="real"&&rInfo?.isFallbackFromTech&&<span className="px-1.5 py-0.5 rounded bg-sky-500/85 text-black font-bold text-[10px]">構成技法の参考実映像</span>}
      </div>
      {isReal(c)&&<span className="pointer-events-none absolute top-1.5 right-1.5 z-20 px-1.5 py-0.5 rounded bg-black/75 border border-amber-300/40 text-amber-200 text-[10px] font-semibold">{c.source.rating} 実映像</span>}
     </div>
     <div className="space-y-1.5 px-0.5 flex-1 flex flex-col">
      <div className="font-bold text-[13px] text-white group-hover:text-teal-200 transition-colors leading-snug">{c.title}</div>
      {eff&&<p className="text-[11px] text-white/70 leading-relaxed line-clamp-2">{eff.effect}</p>}
      <div className="pt-1 mt-auto flex flex-wrap gap-1">
       {(eff?.bestFor??[c.apply]).slice(0,3).map(tag=><span key={tag} className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[10px] text-white/75">{tag}</span>)}
      </div>
     </div>
    </button>
   })}
  </div>
 </div>})}

 {current&&<div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5" role="dialog" aria-modal="true" aria-label={current.title} onClick={e=>{if(e.target===e.currentTarget)choose("")}}>
 <article key={current.combo_id} data-selected={current.combo_id} className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-teal-300/35 bg-[#11151d] shadow-2xl overflow-hidden">
  <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 bg-white/[0.02]">
   <div className="min-w-0 flex flex-wrap items-center gap-2">
    <span className="px-2 py-0.5 rounded bg-teal-500/20 text-teal-200 font-mono text-[11px]">{current.combo_id}</span>
    <h4 className="font-bold text-sm sm:text-base text-white">{current.title}</h4>
    {badge}
   </div>
   <button type="button" data-close-combo="" onClick={()=>choose("")} className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-white/80 hover:bg-white/15"><X className="w-4 h-4"/>閉じる</button>
  </div>

  <div className="min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    <div className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-3">
     <div className="flex items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 font-semibold text-teal-200"><Sparkles className="w-3.5 h-3.5"/>{previewMode==="__combo__"?"複合演出デモ（専用）":"構成技法デモ"}</span>
      {previewMode!=="__combo__"&&<button type="button" onClick={()=>{const t=previewMode;choose("");open(t)}} className="text-[11px] text-teal-300 underline hover:text-teal-100">詳細・AEテンプレへ ↗</button>}
     </div>
     {previewMode==="__combo__"?<ComboPreviewCanvas comboId={current.combo_id} playing={true}/>:<TechSinglePreview techId={previewMode}/>}
     <div className="flex flex-wrap gap-1.5 pt-1">
      <button type="button" onClick={()=>setPreviewMode("__combo__")} className={"rounded px-2 py-1 text-[11px] border "+(previewMode==="__combo__"?"border-teal-300 bg-teal-500/25 text-teal-100 font-semibold":"border-white/15 bg-white/5 text-white/75 hover:bg-white/10")}>複合デモ（専用）</button>
      {current.technique_ids.map(t=><button type="button" key={t} onClick={()=>setPreviewMode(t)} className={"rounded px-2 py-1 text-[11px] border "+(previewMode===t?"border-teal-300 bg-teal-500/20 text-teal-100":"border-white/15 bg-white/5 text-white/75 hover:bg-white/10")}>{label(t)}</button>)}
     </div>
    </div>

    <div className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-3">
     <div className="flex items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200"><Film className="w-3.5 h-3.5"/>{currentReal?.isFallbackFromTech?"関連プロ実映像（構成技法より）":"プロ実映像"}</span>
      {currentReal&&<span className="text-[11px] text-white/60 font-mono">{formatTimeSec(currentReal.startSec)}〜{formatTimeSec(currentReal.endSec)}</span>}
     </div>
     {currentReal?(
      isOnline?(
       currentYtId?(
        <div className="space-y-2">
         <div className="w-full aspect-video rounded-lg overflow-hidden bg-black border border-white/10">
          <YouTubeSegmentLoopEmbed youtubeId={currentYtId} startSec={currentReal.startSec} endSec={currentReal.endSec} title={currentReal.title} muted={true}/>
         </div>
         {currentReal.matchedVideo&&onOpenVideoModal&&<button type="button" onClick={()=>{choose("");onOpenVideoModal(currentReal.matchedVideo!,Math.floor(currentReal.startSec))}} className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-cinematic-red/90 hover:bg-cinematic-red px-3 py-2 text-xs font-bold text-white"><Play className="w-3.5 h-3.5"/>イケてる映像モーダルで再生（{formatTimeSec(currentReal.startSec)}〜）</button>}
        </div>
       ):(
        <div className="space-y-2">
         <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black/60 border border-white/10 flex items-center justify-center">
          {currentThumb?<img src={currentThumb} alt={currentReal.title} className="w-full h-full object-cover"/>:<div className="text-center p-4 text-white/60 text-xs">{currentReal.title}</div>}
          {currentReal.matchedVideo&&onOpenVideoModal&&<button type="button" onClick={()=>{choose("");onOpenVideoModal(currentReal.matchedVideo!,Math.floor(currentReal.startSec))}} className="absolute inset-0 bg-black/45 hover:bg-black/30 flex flex-col items-center justify-center gap-1.5 text-white font-bold transition-colors"><span className="w-11 h-11 rounded-full bg-cinematic-red flex items-center justify-center shadow-lg"><Play className="w-5 h-5 fill-white"/></span><span className="text-xs px-2.5 py-1 rounded bg-black/70">該当秒（{formatTimeSec(currentReal.startSec)}〜）から再生</span></button>}
         </div>
         {currentReal.matchedVideo&&onOpenVideoModal?(
          <button type="button" onClick={()=>{choose("");onOpenVideoModal(currentReal.matchedVideo!,Math.floor(currentReal.startSec))}} className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-cinematic-red/90 hover:bg-cinematic-red px-3 py-2 text-xs font-bold text-white"><Play className="w-3.5 h-3.5"/>プロ実映像を再生（{currentReal.title}）</button>
         ):(/^\d+$/.test(currentReal.videoId)?<a href={"https://vimeo.com/"+currentReal.videoId} target="_blank" rel="noreferrer" className="block text-center rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs text-teal-200 underline">Vimeo で原作品を開く ↗</a>:null)}
        </div>
       )
      ):(
       <div className="w-full aspect-video rounded-lg bg-black/50 border border-white/10 p-4 flex flex-col justify-center gap-1.5 text-white/75">
        <b>{currentReal.title}{currentReal.rating?`（評価 ${currentReal.rating}）`:""}</b>
        <p className="text-[11px] text-white/60">{formatTimeSec(currentReal.startSec)}〜{formatTimeSec(currentReal.endSec)}</p>
        <p className="text-[11px] text-amber-200/80">ローカルオフライン版では外部動画通信を遮断しています。Web公開版で該当秒から実映像を再生できます。</p>
       </div>
      )
     ):(
      <div className="w-full aspect-video rounded-lg bg-black/50 border border-white/10 p-4 flex flex-col justify-center gap-2 text-white/75">
       <b>編集データ・参考書由来の複合演出（Phase 1）</b>
       <p className="text-[11px] text-white/60">単一作品の切り抜きではなく、プロ編集統計と参考書基準から設計した複合パターンです。下の「構成技法」ボタンから各技法の詳細を参照できます。</p>
      </div>
     )}
    </div>
   </div>

   {currentEffect&&<div data-combo-effect="" className="rounded-xl border border-amber-400/30 bg-amber-500/[0.07] p-3.5 space-y-2">
    <div className="font-bold text-amber-200 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5"/>演出効果（どういった目的で使うと効果的か）</div>
    <p className="text-white/90 text-xs sm:text-[13px] leading-relaxed">{currentEffect.effect}</p>
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
     <span className="text-[11px] text-white/60 mr-1">向いている場面:</span>
     {currentEffect.bestFor.map(tag=><span key={tag} className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[11px] text-white/90">{tag}</span>)}
    </div>
    <p className="text-[11px] text-amber-200/90"><b>使いどころ注意：</b>{currentEffect.caution}</p>
   </div>}

   {isReal(current)?<div data-source="" className="space-y-2">
    <div className="rounded-md border border-white/15 p-3"><b>出典　{current.source.title}</b><p>評価 {current.source.rating}　原尺 F{current.frame_window.join("〜F")}（{current.time_window_sec.join("〜")} 秒・{current.observation_basis}）</p></div>
    <p><b className="text-teal-200">原尺の観察</b>　{current.observation}</p>
    <p><b className="text-amber-200">演出仮説</b>　{current.interaction}</p>
    <h5 className="font-bold">再現案（作例の先頭をF0とする）</h5></div>:<p>{current.interaction}</p>}
   <div className="flex flex-wrap gap-2">{current.technique_ids.map(t=><button type="button" key={t} className={chip} data-component={t} onClick={()=>{choose("");open(t)}}>{label(t)} ↗</button>)}</div>
   <p>上から　{current.ae.layers_top_down.join(" → ")} ／ {current.ae.fps}fps</p>
   <ol className="space-y-1 pl-4 list-decimal">{current.ae.steps.map((s,i)=><li key={i}>{s}</li>)}</ol>
   {current.combo_id==="combo.p3a.07"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo33="" onClick={()=>{choose("");open("tech.card_cascade")}}>代表デモを見る</button><a data-study33="" className={chip} href="?example=B934#converge">2案を同期比較</a></div>}
   {current.combo_id==="combo.p2s.15"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo35="" onClick={()=>{choose("");open("tech.cam_dolly_push")}}>代表デモを見る</button><a data-study35="" className={chip} href="?example=Z514#echo">2案を同期比較</a></div>}
   {current.combo_id==="combo.p2s.04"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo37="" onClick={()=>{choose("");open("tech.stripe_wipe")}}>代表デモを見る</button><a data-study37="" className={chip} href="?example=F794#transit">2案を同期比較</a></div>}
   {current.combo_id==="combo.p3a.18"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo39="" onClick={()=>{choose("");open("tech.number_count_up")}}>代表デモを見る</button><a data-study39="" className={chip} href="?example=M676#done">2案を同期比較</a></div>}
   {current.combo_id==="combo.p2s.10"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo41="" onClick={()=>{choose("");open("tech.light_duotone_cross")}}>代表デモを見る</button><a data-study41="" className={chip} href="?example=C575#flipside">2案を同期比較</a></div>}
   {current.combo_id==="combo.p3a.04"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo43="" onClick={()=>{choose("");open("tech.panel_expand")}}>代表デモを見る</button><a data-study43="" className={chip} href="?example=C517#thread">2案を同期比較</a></div>}
   {current.combo_id==="combo.p3a.10"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo45="" onClick={()=>{choose("");open("tech.overshoot_pop_in")}}>代表デモを見る</button><a data-study45="" className={chip} href="?example=T520#inout">2案を同期比較</a></div>}
   {current.combo_id==="combo.b1.01"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo47="" onClick={()=>{choose("");open("tech.line_draw")}}>代表デモを見る</button><a data-study47="" className={chip} href="?example=X729#form">2案を同期比較</a></div>}
   {current.combo_id==="combo.b1.04"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo49="" onClick={()=>{choose("");open("tech.snap_slide")}}>代表デモを見る</button><a data-study49="" className={chip} href="?example=V945#queue">2案を同期比較</a></div>}
   {current.combo_id==="combo.p3a.11"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo51="" onClick={()=>{choose("");open("tech.iris_wipe")}}>代表デモを見る</button><a data-study51="" className={chip} href="?example=A338#luma">2案を同期比較</a></div>}
   {current.combo_id==="combo.p3a.05"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo53="" onClick={()=>{choose("");open("tech.zoom_match_cut")}}>代表デモを見る</button><a data-study53="" className={chip} href="?example=E590#players">2案を同期比較</a></div>}
   {current.combo_id==="combo.b1.02"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo55="" onClick={()=>{choose("");open("tech.line_boil")}}>代表デモを見る</button><a data-study55="" className={chip} href="?example=R320#mimi">2案を同期比較</a></div>}
   {current.combo_id==="combo.b1.03"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo57="" onClick={()=>{choose("");open("tech.glitch_hit")}}>代表デモを見る</button><a data-study57="" className={chip} href="?example=J345#relay">2案を同期比較</a></div>}
   {current.combo_id==="combo.b1.06"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo59="" onClick={()=>{choose("");open("tech.char_stagger")}}>代表デモを見る</button><a data-study59="" className={chip} href="?example=F223#level">2案を同期比較</a></div>}
   {current.combo_id==="combo.b1.05"&&<div className="flex flex-wrap gap-3"><button className={chip} data-demo61="" onClick={()=>{choose("");open("tech.beat_pulse")}}>代表デモを見る</button><a data-study61="" className={chip} href="?example=H545#count">2案を同期比較</a></div>}
   {BATCH_BY_COMBO.has(current.combo_id)&&(()=>{const b=BATCH_BY_COMBO.get(current.combo_id)!;return <div className="flex flex-wrap gap-3"><button className={chip} data-demo-batch={b.id} onClick={()=>{choose("");open(b.tech)}}>代表デモを見る</button><a data-study-batch={b.id} className={chip} href={`?example=${b.primary}#${b.id}`}>2案を同期比較</a></div>})()}
   {"verification_note" in current && typeof current.verification_note==="string" && <p className="border-l-2 border-amber-300 pl-3 text-amber-100">{current.verification_note}</p>}
   <p>適用　{current.apply} ／ 除外　{current.exclude}</p><p>{ap(current.anti_pattern_ids)}</p>
   <p className="text-teal-200">比較する一点　{current.ab_test}</p>
   <p>根拠　{current.source_ids.join(" ・ ")}　{current.evidence_class}</p>
   <p>未実測　{current.unmeasured.join(" ／ ")}</p><Copy item={current}/>
  </div>
 </article>
 </div>}

 {!!pp.length&&<><b className="block pt-2">実務設定案（候補）{pp.length}件</b><div className="flex flex-wrap gap-2">{pp.map(p=><button type="button" data-setting={p.preset_id} key={p.preset_id} className={chip} onClick={()=>open(p.technique_id)}>{p.title} ↗</button>)}</div></>}
 </section>
}
