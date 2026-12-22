import React from "react";
import data from "./studies.json";
export const inoutStudy = data.groups.find(g => g.id === "inout")!;
export const inoutDeck = { fps: inoutStudy.fpsNum / inoutStudy.fpsDen, count: inoutStudy.frames, cols: inoutStudy.cols };
export const inoutTime = inoutDeck.fps + "fps ・ " + inoutStudy.frames + "f ・ " + (inoutStudy.frames / inoutDeck.fps).toFixed(3) + "秒";
export function inoutSettings(row = inoutStudy.rows[0]) {
  const p = row.params as { inout_mode?: string; G?: number; peak?: number; peak_frame?: number };
  if (typeof p.inout_mode !== "string") throw Error("INOUT");
  return (p.inout_mode === "emphasis" ? "結果を強調" : "等径に戻す") + "（F26開始、F" + (p.peak_frame ?? 38) + "最大 " + (p.peak ?? 153) + "%、F50〜74最終 " + (p.G ?? 145) + "%静止・NOT TO SCALE常時表示）。";
}
export const aeInOut = "AE標準　全7層（背景・左右円・IN・OUT・矢印・NOT TO SCALE）を0FXシェイプ化。文字・矢印・注記は完全固定し、右円スケールのみ 100+(G−100+8)E(26)−8E(38) を適用（強調G=145 / 等径G=100）。実測グラフでの面積拡大禁止・AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function InOutPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = inoutStudy.rows[0], last = inoutStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-inout="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　オーバーシュート・ポップイン" : "IN → OUT　原因と結果を円の大小で分ける"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : inoutTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "IN → OUTへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{inoutStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["初期", "開始前", "拡大開始", "途中", "最大153%", "戻り中", "収束中", "145%静止", "終端"][i]}</button>)}</div>
        <p>{inoutStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=T520#inout" onClick={e => { const pair = document.querySelector('[data-use="inout"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.p3a.10">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{inoutSettings()}</p><p>{inoutStudy.template}</p><p>{aeInOut}</p><p>{inoutStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
