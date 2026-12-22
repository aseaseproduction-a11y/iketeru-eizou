import React from "react";
import data from "./studies.json";
export const echo = data.groups.find(g => g.id === "echo")!;
export const echoDeck = { fps: echo.fpsNum / echo.fpsDen, count: echo.frames, cols: echo.cols };
export const echoTime = echoDeck.fps + "fps ・ " + echo.frames + "f ・ " + (echo.frames / echoDeck.fps).toFixed(3) + "秒";
export function echoSettings(row = echo.rows[0]) {
  const p = row.params as { lambda?: number; end_px?: number[]; dolly_m?: number };
  if (typeof p.lambda !== "number") throw Error("ECHO");
  return "320幅で追従率λ=" + p.lambda + "、終端字形 " + (p.end_px?.join("×") ?? "") + "px（カメラ後退" + (p.dolly_m ?? 4) + "m・F8〜50移動・F50〜74静止）。";
}
export const aeEcho = "AE標準　背景3層（手すりz=8m・門z=12m・屋根z=24m）を3D化し1ノードカメラ（ズーム240k px）のZ位置を-20*k*dで後退。見出しtitleは2Dのまま倍率を100*k*(1+L*(12/(12+d)-1))で制御（固定L=0・追従L=1）。全層0FX・ライト/影/ブラー/音声なし。AE実機一致は未実測。";
type Props = { close: () => void; legacy: boolean; at: number; ready: string; seek: (f: number) => void; swap: () => void; replay: () => void };
export function EchoPanel({ close, legacy, at, ready, seek, swap, replay }: Props) {
  const row = echo.rows[0], last = echo.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return <section data-echo="" className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>{legacy ? "旧版　ドリー・プッシュイン" : "ECHO　背景だけが遠ざかる固定見出し"} ・ F{at}</strong>
      <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : echoTime}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
      <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? "ECHOへ戻る" : "旧版に切替"}</button>
      <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
    </div>
    {legacy ? <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p> :
      <><div className="flex gap-1 flex-wrap">{echo.cues.map((n, i) => <button type="button" key={n} data-stop={n} aria-pressed={n === at} className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn} onClick={() => seek(n)}>F{n} {["共通構図", "後退開始", "最高速", "倍率比較", "停止", "終端"][i]}</button>)}</div>
        <p>{echo.notes}</p></>}
    <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
    <div className="flex flex-wrap gap-3">
      <a className="text-teal-200 underline" href="?example=Z514#echo" onClick={e => { const pair = document.querySelector('[data-use="echo"]'); if (pair) { e.preventDefault(); close(); requestAnimationFrame(() => pair.scrollIntoView({ block: "center" })); } }}>同期比較へ</a>
      <a className="text-teal-200 underline" href="?combo=combo.p2s.15">複合演出へ</a>
    </div>
    <details className="break-all leading-relaxed"><summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
      <p>{echoSettings()}</p><p>{echo.template}</p><p>{aeEcho}</p><p>{echo.notes}</p>
      <p>precheck.json　{"precheck.json" in row.sources && (row.sources as Record<string, string>)["precheck.json"]}</p>
      <p>{row.id}.webp　{row.webp}</p>
    </details>
  </section>;
}
