import React from "react";
import data from "./studies.json";
export const formStudy = data.groups.find(g => g.id === "form")!;
export const formDeck = { fps: formStudy.fpsNum / formStudy.fpsDen, count: formStudy.frames, cols: formStudy.cols };
export const formTime = formDeck.fps + "fps ・ " + formStudy.frames + "f ・ " + (formStudy.frames / formDeck.fps).toFixed(3) + "秒";
export function formSettings(row = formStudy.rows[0]) {
  const p = row.params as { form_mode?: string; s?: number; visible?: number; complete?: number };
  if (typeof p.form_mode !== "string") throw Error("FORM");
  return (p.form_mode === "arrival" ? "罫の到着後" : "同時開始") + "（罫F11〜26、見出しs=" + (p.s ?? 26) + "・初出F" + (p.visible ?? 27) + "・完了F" + (p.complete ?? 50) + "、F50〜74静止）。";
}
export const aeForm = "AE標準　全4層（ground・rule・FORM・固定matte）を0FXシェイプ化。ruleはパスのトリミングでF11〜26描き起こし、FORMは位置式＋固定アルファマットで出現開始sのみ 26（到着後）/ 10（同時）を切替。AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function FormPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = formStudy.rows[0], last = formStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-form="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　線画の描き起こし" : "FORM　罫の到着から見出しを開く"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : formTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "FORMへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{formStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["初期", "起点", "罫開始", "罫途中", "罫到着", "字初出", "同時完", "途中", "全文静止", "終端"][i]}</button>)}</div>
        <p>{formStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=X729#form" onClick={e => { const pair = document.querySelector('[data-use="form"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.b1.01">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{formSettings()}</p><p>{formStudy.template}</p><p>{aeForm}</p><p>{formStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
