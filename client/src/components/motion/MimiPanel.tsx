import React from "react";
import data from "./studies.json";
export const mimiStudy = data.groups.find(g => g.id === "mimi")!;
export const mimiDeck = { fps: mimiStudy.fpsNum / mimiStudy.fpsDen, count: mimiStudy.frames, cols: mimiStudy.cols };
export const mimiTime = mimiDeck.fps + "fps ・ " + mimiStudy.frames + "f ・ " + (mimiStudy.frames / mimiDeck.fps).toFixed(3) + "秒";
export function mimiSettings(row = mimiStudy.rows[0]) {
  const p = row.params as { mimi_mode?: string; step?: number; changes?: number };
  if (typeof p.mimi_mode !== "string") throw Error("MIMI");
  return (p.mimi_mode === "twos" ? "2コマ保持（twos）" : "毎コマ更新（ones）") + "（step=" + (p.step ?? 2) + "・切替" + (p.changes ?? 25) + "回、F50〜74基準静止）。";
}
export const aeMimi = "AE標準　静止11層（背景・顔・目・鼻・ひげ）＋輪郭13層（rim_00〜12）の計24層全0FX。不透明度式のstepのみ 2（R320: 2コマ保持）/ 1（W833: 毎コマ更新）を切替、F50で基準輪郭0へ復帰。AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function MimiPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = mimiStudy.rows[0], last = mimiStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-mimi="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　手描きラインボイル" : "MIMI　猫の輪郭だけを描き替える"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : mimiTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "MIMIへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{mimiStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["基準", "開始", "初差", "更新2", "差2", "更新3", "中盤", "中盤差", "中盤後", "終差", "復帰静止", "終端"][i]}</button>)}</div>
        <p>{mimiStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=R320#mimi" onClick={e => { const pair = document.querySelector('[data-use="mimi"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.b1.02">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{mimiSettings()}</p><p>{mimiStudy.template}</p><p>{aeMimi}</p><p>{mimiStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
