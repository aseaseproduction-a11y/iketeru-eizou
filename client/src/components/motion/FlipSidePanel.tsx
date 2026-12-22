import React from "react";
import data from "./studies.json";
export const flipStudy = data.groups.find(g => g.id === "flipside")!;
export const flipDeck = { fps: flipStudy.fpsNum / flipStudy.fpsDen, count: flipStudy.frames, cols: flipStudy.cols };
export const flipTime = flipDeck.fps + "fps ・ " + flipStudy.frames + "f ・ " + (flipStudy.frames / flipDeck.fps).toFixed(3) + "秒";
export function flipSettings(row = flipStudy.rows[0]) {
  const p = row.params as { flip_mode?: string; A_320?: number; A_960?: number; swap?: number };
  if (typeof p.flip_mode !== "string") throw Error("FLIPSIDE");
  return (p.flip_mode === "fixed" ? "中央固定" : "横跳び復帰") + "（F" + (p.swap ?? 30) + "極性・補色同時交換、X振幅 A=" + (p.A_320 ?? 0) + "px/" + (p.A_960 ?? 0) + "px、ΔY=0、F50〜74静止）。";
}
export const aeFlip = "AE標準　分離SVG10点（base・left・right・FLIP・SIDEの_dark/_light各5点）をシェイプ化。F30で明暗と左右補色斜面を直切り交換。固定案は2行親のX=0固定、対照案のみF30〜49で ΔX=A(1−t)³(1+3t) を適用。全層0FX・AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function FlipSidePanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = flipStudy.rows[0], last = flipStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-flipside="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　補色クロスライト" : "FLIP SIDE　明暗を反転しても文字の位置を保つ"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : flipTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "FLIP SIDEへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{flipStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["暗期", "反転前", "反転", "直後", "復帰中", "中間", "着地前", "静止", "終端"][i]}</button>)}</div>
        <p>{flipStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=C575#flipside" onClick={e => { const pair = document.querySelector('[data-use="flipside"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.p2s.10">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{flipSettings()}</p><p>{flipStudy.template}</p><p>{aeFlip}</p><p>{flipStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
