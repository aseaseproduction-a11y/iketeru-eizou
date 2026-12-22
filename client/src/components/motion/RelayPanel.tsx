import React from "react";
import data from "./studies.json";
export const relayStudy = data.groups.find(g => g.id === "relay")!;
export const relayDeck = { fps: relayStudy.fpsNum / relayStudy.fpsDen, count: relayStudy.frames, cols: relayStudy.cols };
export const relayTime = relayDeck.fps + "fps ・ " + relayStudy.frames + "f ・ " + (relayStudy.frames / relayDeck.fps).toFixed(3) + "秒";
export function relaySettings(row = relayStudy.rows[0]) {
  const p = row.params as { relay_mode?: string; cut?: number; frames_shifted?: number };
  if (typeof p.relay_mode !== "string") throw Error("RELAY");
  return (p.relay_mode === "hit" ? "2コマの信号ずれ（hit）" : "ずれなし（clean）") + "（F" + (p.cut ?? 26) + "切替・変位" + (p.frames_shifted ?? 2) + "f、中央32px帯のみ、F50〜74静止）。";
}
export const aeRelay = "AE標準　背景1・固定括弧2・金/ミント5本×3分割（上/中央/下）の計33層全0FX。式中の enableHit のみ true（J345: F25右6px・F26左6px・F27復帰）/ false（Z881: 変位0）を切替。AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function RelayPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = relayStudy.rows[0], last = relayStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-relay="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　グリッチヒット" : "RELAY　場面をまたぐ2コマの信号ずれ"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : relayTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "RELAYへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{relayStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["初期", "移動前", "直前", "右ズレ", "左ズレ", "復帰", "折返", "戻中", "着地前", "直前2", "中央静止", "終端"][i]}</button>)}</div>
        <p>{relayStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=J345#relay" onClick={e => { const pair = document.querySelector('[data-use="relay"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.b1.03">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{relaySettings()}</p><p>{relayStudy.template}</p><p>{aeRelay}</p><p>{relayStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
