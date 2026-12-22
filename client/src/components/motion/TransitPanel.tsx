import React from "react";
import data from "./studies.json";
export const transit = data.groups.find(g => g.id === "transit")!;
export const transitDeck = { fps: transit.fpsNum / transit.fpsDen, count: transit.frames, cols: transit.cols };
export const transitTime = transitDeck.fps + "fps ・ " + transit.frames + "f ・ " + (transit.frames / transitDeck.fps).toFixed(3) + "秒";
export function transitSettings(row = transit.rows[0]) {
  const p = row.params as { dy_320?: number; centers_y?: number[]; cut_frame?: number };
  if (typeof p.dy_320 !== "number") throw Error("TRANSIT");
  return "320幅でF" + (p.cut_frame ?? 30) + "直切り、Yオフセット " + p.dy_320 + "px（帯中心Y=" + (p.centers_y?.join(" / ") ?? "") + "px・X速度4/6/8px/f連続）。";
}
export const aeTransit = "AE標準　文字3層（LINE/LINK/LOOP）と交通帯3層（各駅/急行/光跡）を独立シェイプ化。F30でイン・アウト点を揃え、同じX位置式（F23〜29加速・F30〜49減速・F50〜74静止）を適用。対照のみ帯3層のYを+22px/+66px下げる。全層0FX・AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function TransitPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = transit.rows[0], last = transit.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-transit="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　ストライプ帯ワイプ" : "TRANSIT　文字の行を交通の層に変える"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : transitTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "TRANSITへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{transit.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["初期", "加速前", "文字末", "直切り", "直後", "静止", "終端"][i]}</button>)}</div>
        <p>{transit.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=F794#transit" onClick={e => { const pair = document.querySelector('[data-use="transit"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.p2s.04">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{transitSettings()}</p><p>{transit.template}</p><p>{aeTransit}</p><p>{transit.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
