import React from "react";
import data from "./studies.json";
export const playersStudy = data.groups.find(g => g.id === "players")!;
export const playersDeck = { fps: playersStudy.fpsNum / playersStudy.fpsDen, count: playersStudy.frames, cols: playersStudy.cols };
export const playersTime = playersDeck.fps + "fps ・ " + playersStudy.frames + "f ・ " + (playersStudy.frames / playersDeck.fps).toFixed(3) + "秒";
export function playersSettings(row = playersStudy.rows[0]) {
  const p = row.params as { players_mode?: string; unit_start?: number; cut?: number };
  if (typeof p.players_mode !== "string") throw Error("PLAYERS");
  return (p.players_mode === "delay" ? "人数を先に（delay）" : "最初から併記（together）") + "（単位開始F" + (p.unit_start ?? 7) + "、F" + (p.cut ?? 26) + "場面切替、F50〜74一行静止）。";
}
export const aePlayers = "AE標準　背景2面（#102337→#09383D）・数字2字（場面別複製）・単位7字の計13層全0FX。単位7層のイン点のみ F07（E590: 先出し）/ F00（P706: 同時）を切替、F26境界でも数字縮小式を継続。AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function PlayersPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = playersStudy.rows[0], last = playersStudy.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-players="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　ズーム・マッチカット" : "PLAYERS　人数を先に見せて一行に収める"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : playersTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "PLAYERSへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{playersStudy.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["初期", "差終端", "単位出", "縮小始", "切替前", "場面B", "切替後", "横分離", "分離中", "縦揃え", "一行完", "終端"][i]}</button>)}</div>
        <p>{playersStudy.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=E590#players" onClick={e => { const pair = document.querySelector('[data-use="players"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.p3a.05">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{playersSettings()}</p><p>{playersStudy.template}</p><p>{aePlayers}</p><p>{playersStudy.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
