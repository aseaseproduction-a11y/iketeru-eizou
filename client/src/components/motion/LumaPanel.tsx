import React from "react";
import data from "./studies.json";
export const lumaStudy = data.groups.find(g => g.id === "luma")!;
export const lumaDeck = { fps: lumaStudy.fpsNum / lumaStudy.fpsDen, count: lumaStudy.frames, cols: lumaStudy.cols };
export const lumaTime = lumaDeck.fps + "fps ・ " + lumaStudy.frames + "f ・ " + (lumaStudy.frames / lumaDeck.fps).toFixed(3) + "秒";
export function lumaSettings(row = lumaStudy.rows[0]) {
  const p = row.params as { luma_mode?: string; e?: number; hold_min?: number };
  if (typeof p.luma_mode !== "string") throw Error("LUMA");
  return (p.luma_mode === "early" ? "早めに収束（early）" : "遅めに収束（late）") + "（収束完了e=F" + (p.e ?? 26) + "・最小径保持" + (p.hold_min ?? 8) + "f、F34〜74 LUMA固定）。";
}
export const aeLuma = "AE標準　背景#102337・文字4層#E8E1CD・光面#FFD477・円形アルファマット・切り込み8枚の全15層0FX。収束完了フレームeのみ 26（A338: 8f保持）/ 31（Y787: 3f保持）を切替、F34で一語LUMAへ転換。AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function LumaPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = lumaStudy.rows[0], last = lumaStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-luma="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　円形アイリス転換" : "LUMA　光の束から一語へ"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : lumaTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "LUMAへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{lumaStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["初期", "早開始前", "早収束始", "遅開始前", "収束中", "早完了", "遅完了", "切替直前", "一語出現", "静止帯", "終端"][i]}</button>)}</div>
        <p>{lumaStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=A338#luma" onClick={e => { const pair = document.querySelector('[data-use="luma"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.p3a.11">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{lumaSettings()}</p><p>{lumaStudy.template}</p><p>{aeLuma}</p><p>{lumaStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
