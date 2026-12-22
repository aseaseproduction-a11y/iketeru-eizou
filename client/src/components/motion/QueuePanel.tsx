import React from "react";
import data from "./studies.json";
export const queueStudy = data.groups.find(g => g.id === "queue")!;
export const queueDeck = { fps: queueStudy.fpsNum / queueStudy.fpsDen, count: queueStudy.frames, cols: queueStudy.cols };
export const queueTime = queueDeck.fps + "fps ・ " + queueStudy.frames + "f ・ " + (queueStudy.frames / queueDeck.fps).toFixed(3) + "秒";
export function queueSettings(row = queueStudy.rows[0]) {
  const p = row.params as { queue_mode?: string; a?: number; step1?: number; gap_f24?: number };
  if (typeof p.queue_mode !== "string") throw Error("QUEUE");
  return (p.queue_mode === "snap" ? "速い初動（snap）" : "緩い初動（glide）") + "（a=" + (p.a ?? -1) + "・1f目" + (p.step1 ?? 8) + "px・F24差" + (p.gap_f24 ?? 40) + "px、親パネル#E8E1CD、F50〜74静止）。";
}
export const aeQueue = "AE標準　背景#102337・親パネル#E8E1CD・3枚×4層SVGを全層0FXシェイプ化。カードはF18・24・30から各20fでX=32→104へ移動し、式中の係数aのみ -1（V945: 速い初動）/ +1（T142: 緩い初動）を切替。AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function QueuePanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = queueStudy.rows[0], last = queueStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-queue="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　スナップスライド" : "QUEUE　親パネルの後からカードを配る"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : queueTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "QUEUEへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{queueStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["初期", "親完了", "1出現", "初動差", "2出現", "2初動", "3出現", "1直前", "1着地", "2着地", "3直前", "全静止", "終端"][i]}</button>)}</div>
        <p>{queueStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=V945#queue" onClick={e => { const pair = document.querySelector('[data-use="queue"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.b1.04">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{queueSettings()}</p><p>{queueStudy.template}</p><p>{aeQueue}</p><p>{queueStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
