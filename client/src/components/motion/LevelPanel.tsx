import React from "react";
import data from "./studies.json";
export const levelStudy = data.groups.find(g => g.id === "level")!;
export const levelDeck = { fps: levelStudy.fpsNum / levelStudy.fpsDen, count: levelStudy.frames, cols: levelStudy.cols };
export const levelTime = levelDeck.fps + "fps ・ " + levelStudy.frames + "f ・ " + (levelStudy.frames / levelDeck.fps).toFixed(3) + "秒";
export function levelSettings(row = levelStudy.rows[0]) {
  const p = row.params as { level_mode?: string; gap?: number; first_full?: number };
  if (typeof p.level_mode !== "string") throw Error("LEVEL");
  return (p.level_mode === "tight" ? "1コマ差（tight）" : "3コマ差（wide）") + "（隣接差" + (p.gap ?? 1) + "f・中央V=F40固定・F" + (p.first_full ?? 46) + "全文着地・F50〜74静止）。";
}
export const aeLevel = "AE標準　背景2・導入図形4・横帯5・文字5・固定マット1の自作SVG17点全0FX。隣接文字の開始差のみ1f（F223）/ 3f（H141）を切替。AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function LevelPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = levelStudy.rows[0], last = levelStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-level="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　一文字ずつの連鎖出現" : "LEVEL　帯の奥から一文字ずつ立ち上げる"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : levelTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "LEVELへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{levelStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["導入", "帯始動", "全面遮蔽", "地交換", "帯抜け", "広案L", "狭案L", "中央V", "狭案末L", "狭案完成", "両案静止", "終端"][i]}</button>)}</div>
        <p>{levelStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=F223#level" onClick={e => { const pair = document.querySelector('[data-use="level"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.b1.06">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{levelSettings()}</p><p>{levelStudy.template}</p><p>{aeLevel}</p><p>{levelStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
