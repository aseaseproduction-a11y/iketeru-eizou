import React from "react";
import data from "./studies.json";
export const doneStudy = data.groups.find(g => g.id === "done")!;
export const doneDeck = { fps: doneStudy.fpsNum / doneStudy.fpsDen, count: doneStudy.frames, cols: doneStudy.cols };
export const doneTime = doneDeck.fps + "fps ・ " + doneStudy.frames + "f ・ " + (doneStudy.frames / doneDeck.fps).toFixed(3) + "秒";
export function doneSettings(row = doneStudy.rows[0]) {
  const p = row.params as { done_mode?: string; full?: number; done?: number; q?: string };
  if (typeof p.done_mode !== "string") throw Error("DONE");
  return (p.done_mode === "connected" ? "連続展開" : "独立切替") + "（F" + (p.full ?? 35) + "で100%到達、F40〜49補間 " + (p.q ?? "") + "、F" + (p.done ?? 45) + "で✓ DONE同位置表示、F50〜74静止）。";
}
export const aeDone = "AE標準　分離SVG20点（glyph_0〜9・percent・check・D/O/N/E・background・rail・fill・card）をシェイプ化。F35で100%到達・5f保持後、F40〜49で進捗バー矩形から完了カード矩形へ四辺補間qで展開し、F45に✓ DONEを表示。対照はF45直切り。全層0FX・AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function DonePanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = doneStudy.rows[0], last = doneStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-done="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　数値カウントアップ" : "DONE　100% から完了へ"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : doneTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "DONEへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{doneStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["0%", "途中", "100%", "保持末", "展開開始", "切替前", "✓ DONE", "着地前", "静止", "終端"][i]}</button>)}</div>
        <p>{doneStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=M676#done" onClick={e => { const pair = document.querySelector('[data-use="done"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.p3a.18">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{doneSettings()}</p><p>{doneStudy.template}</p><p>{aeDone}</p><p>{doneStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
