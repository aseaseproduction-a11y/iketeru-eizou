import React from "react";
import data from "./studies.json";
export const threadStudy = data.groups.find(g => g.id === "thread")!;
export const threadDeck = { fps: threadStudy.fpsNum / threadStudy.fpsDen, count: threadStudy.frames, cols: threadStudy.cols };
export const threadTime = threadDeck.fps + "fps ・ " + threadStudy.frames + "f ・ " + (threadStudy.frames / threadDeck.fps).toFixed(3) + "秒";
export function threadSettings(row = threadStudy.rows[0]) {
  const p = row.params as { thread_mode?: string; lambda_y?: number; dy_min_320?: number; dy_min_960?: number };
  if (typeof p.thread_mode !== "string") throw Error("THREAD");
  return (p.thread_mode === "fixed" ? "左メニュー固定" : "左メニュー追従") + "（λ=" + (p.lambda_y ?? 0) + "、最大縦変位 " + (p.dy_min_320 ?? 0) + "px/" + (p.dy_min_960 ?? 0) + "px、F8・F30展開、F14・F36文字出現、F50〜74静止）。";
}
export const aeThread = "AE標準　分離SVG15点（背景・ナビ地・選択面・左3項目・右3パネルと印と語）をシェイプ化。右親とパネル横展開は両案共通とし、左親Y位置の係数Lのみ 0（固定）と 1（追従）で切替。全層0FX・AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function ThreadPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = threadStudy.rows[0], last = threadStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-thread="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　UIパネル展開" : "THREAD　固定メニューを残して返信だけを積む"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : threadTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "THREADへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{threadStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["初期", "OK開", "差開始", "OK字", "ピーク", "復帰", "SENT開", "差開始", "SENT字", "ピーク", "着地前", "静止", "終端"][i]}</button>)}</div>
        <p>{threadStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=C517#thread" onClick={e => { const pair = document.querySelector('[data-use="thread"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.p3a.04">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{threadSettings()}</p><p>{threadStudy.template}</p><p>{aeThread}</p><p>{threadStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
