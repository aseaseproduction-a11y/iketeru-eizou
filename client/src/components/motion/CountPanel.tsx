import React from "react";
import data from "./studies.json";
export const countStudy = data.groups.find(g => g.id === "count")!;
export const countDeck = { fps: countStudy.fpsNum / countStudy.fpsDen, count: countStudy.frames, cols: countStudy.cols };
export const countTime = countDeck.fps + "fps ・ " + countStudy.frames + "f ・ " + (countStudy.frames / countDeck.fps).toFixed(3) + "秒";
export function countSettings(row = countStudy.rows[0]) {
  const p = row.params as { count_mode?: string; bpm?: number; first_peak?: number };
  if (typeof p.count_mode !== "string") throw Error("COUNT");
  return (p.count_mode === "on" ? "初拍は枠ごと拡大（on）" : "初拍は原寸固定（off）") + "（" + (p.bpm ?? 150) + "BPM相当視覚拍・初拍最大" + (p.first_peak ?? 106) + "%・後続3拍F21/33/45共通・F50〜74静止）。";
}
export const aeCount = "AE標準　背景1・数字2・左右括弧2・拍表示5状態の自作SVG10点全0FX。親ヌルの push のみ true（H545: F09で106%）/ false（E711: 100%）を切替。AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function CountPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = countStudy.rows[0], last = countStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-count="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　ビート同期パルス" : "COUNT　「25」の最初の一拍だけ枠ごと寄る"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : countTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "COUNTへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{countStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["導入", "直前", "初拍始", "初拍頂", "戻り1", "初拍末", "原寸", "2拍頂", "3拍頂", "4拍頂", "静止始", "終端"][i]}</button>)}</div>
        <p>{countStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=H545#count" onClick={e => { const pair = document.querySelector('[data-use="count"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.b1.05">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{countSettings()}</p><p>{countStudy.template}</p><p>{aeCount}</p><p>{countStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
