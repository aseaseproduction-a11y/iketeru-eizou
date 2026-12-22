import React from "react";
import data from "./studies.json";

export interface BatchStudyConfig {
  id: string;
  tech: string;
  nameJa: string;
  titleShort: string;
  primary: string;
  combo?: string;
  heroFrame: number;
  cueLabels: string[];
  aeNote: string;
  describeRow: (row: { label: string; txt: string; params: Record<string, unknown> }) => string;
}

export interface BatchStudyMeta extends BatchStudyConfig {
  study: (typeof data.groups)[number];
  deck: { fps: number; count: number; cols: number };
  timeLabel: string;
}

const RAW_BATCH_CONFIGS: BatchStudyConfig[] = [
  {
    id: "dial",
    tech: "tech.light_sweep",
    nameJa: "ハイライト走査",
    titleShort: "DIAL",
    primary: "B954",
    combo: "combo.p2s.01",
    heroFrame: 24,
    cueLabels: ["導入", "走査中", "上部着", "回転始", "序盤", "最速点", "中盤", "後半", "減速", "着地前", "静止始", "終端"],
    aeNote: "AE標準　背景・外円・盤面・指標2・反射帯の自作SVG6点全0FX。反射帯の盤面追従係数のみ 0（B954: 上部固定）/ 1（I255: 同速回転）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
  {
    id: "whip",
    tech: "tech.whip_pan",
    nameJa: "ウィップパン転換",
    titleShort: "WHIP",
    primary: "K478",
    combo: "combo.p2s.02",
    heroFrame: 26,
    cueLabels: ["導入", "移動始", "加速", "高速", "直前", "切替前", "切替", "直後", "減速", "収束", "静止始", "終端"],
    aeNote: "AE標準　背景・上下帯・赤い縦軸の自作SVG20点全0FX。F26切替後の赤軸横オフセットのみ 0px（K478: 中央継承）/ +48px（X665: 右シフト）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
  {
    id: "wedge",
    tech: "tech.wedge_wipe",
    nameJa: "斜めウェッジワイプ",
    titleShort: "WEDGE",
    primary: "W723",
    heroFrame: 22,
    cueLabels: ["導入", "帯始動", "進入", "前半", "中前", "展開中", "中後", "後半", "抜け", "完了", "静止始", "終端"],
    aeNote: "AE標準　前後背景・階段図形・先行金帯・マスクの自作SVG10点全0FX。次シーン開示の遅延コマのみ 1f（W723: 密接追従）/ 5f（I109: 暗幕間あり）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
  {
    id: "burst",
    tech: "tech.radial_burst",
    nameJa: "放射スプラッシュ",
    titleShort: "BURST",
    primary: "N468",
    heroFrame: 24,
    cueLabels: ["導入", "直前", "主軸始", "主軸4", "1拍斜", "中間", "2段斜", "展開中", "後半", "収束", "静止始", "終端"],
    aeNote: "AE標準　背景・中央リング・主軸4本・斜軸4本の自作SVG11点全0FX。主軸から斜軸への時差のみ 9f（N468: 二段階展開）/ 4f（N305: 一拍凝集）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
  {
    id: "vortex",
    tech: "tech.vortex_ring",
    nameJa: "渦巻きリング展開",
    titleShort: "VORTEX",
    primary: "U783",
    combo: "combo.p3a.19",
    heroFrame: 26,
    cueLabels: ["文字E", "文字揃", "保持", "消去", "転換", "直前", "回転序", "回転中", "回転後", "減速", "静止始", "終端"],
    aeNote: "AE標準　背景・中心赤点・文字4・外輪・内輪の自作SVG10点全0FX。内輪の回転角のみ +180°（U783: 同方向）/ −180°（X427: 逆方向）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
  {
    id: "orbit",
    tech: "tech.cam_orbit_arc",
    nameJa: "オービット・アーク回り込み",
    titleShort: "ORBIT",
    primary: "J911",
    combo: "combo.p3a.13",
    heroFrame: 25,
    cueLabels: ["導入", "回込始", "左側面", "直前", "切替前", "正面", "切替後", "右側面", "遅延前", "遅延切", "静止始", "終端"],
    aeNote: "AE標準　背景・弧台座・スピーカー各面の自作SVG9点全0FX。正面通過時の色切替タイミングのみ F24（J911: 正面同期）/ F30（P851: 6f遅延）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
  {
    id: "dollyzoom",
    tech: "tech.cam_dolly_zoom",
    nameJa: "ドリーズーム（めまい効果）",
    titleShort: "DOLLYZOOM",
    primary: "J796",
    heroFrame: 19,
    cueLabels: ["導入", "開始", "初動", "急膨張", "中前", "中盤", "後半", "減速", "収束前", "着地前", "静止始", "終端"],
    aeNote: "AE標準　背景・二重八角枠・中央菱形の自作SVG7点全0FX。中央固定のまま外枠拡大カーブのみ強イーズアウト（J796: 急立上り）/ 緩拡大（N323: 均等寄り）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
  {
    id: "crane",
    tech: "tech.cam_crane_pedestal",
    nameJa: "クレーン・俯瞰チルトダウン",
    titleShort: "CRANE",
    primary: "Z484",
    heroFrame: 36,
    cueLabels: ["導入", "俯瞰始", "降下序", "中前", "中盤", "天面薄", "ピーク", "低角", "減速", "着地前", "静止始", "終端"],
    aeNote: "AE標準　背景・3段立体台座各面の自作SVG8点全0FX。俯瞰から水平への下降減速のみ強減速着地（Z484: 水平手前で減速）/ 等速寄り（R789: 終端まで速度残存）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
  {
    id: "zpass",
    tech: "tech.cam_whip_z_pass",
    nameJa: "Z軸高速スルー転換",
    titleShort: "ZPASS",
    primary: "E337",
    heroFrame: 25,
    cueLabels: ["導入", "前進始", "接近", "直前", "門前", "通過1", "通過2", "抜け直", "展開", "減速", "静止始", "終端"],
    aeNote: "AE標準　前後ゲート・次シーン要素の自作SVG23点全0FX。門通過F24〜25での次要素開示のみ先行2f重なり（E337: 門奥に先出）/ 通過後出現（I166: 2f空白）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
  {
    id: "flip",
    tech: "tech.space_3d_card_flip",
    nameJa: "3D カード・フリップ転換",
    titleShort: "FLIP",
    primary: "X497",
    combo: "combo.p2s.06",
    heroFrame: 26,
    cueLabels: ["導入", "反転始", "斜前", "急傾", "直前", "表末", "真横", "裏初", "裏開", "減速", "静止始", "終端"],
    aeNote: "AE標準　背景・厚み・表円・裏四角の自作SVG5点全0FX。図柄切替タイミングのみ真横F25（X497: 裏初F26で四角）/ 2f後F27（P318: F26円残存）を切替。AE実機一致は未実測。",
    describeRow: r => `${r.label}（${r.txt}）`,
  },
];

export const BATCH_STUDIES: BatchStudyMeta[] = RAW_BATCH_CONFIGS.map(cfg => {
  const study = data.groups.find(g => g.id === cfg.id)!;
  const fps = study.fpsNum / study.fpsDen;
  const deck = { fps, count: study.frames, cols: study.cols };
  const timeLabel = `${fps}fps ・ ${study.frames}f ・ ${(study.frames / fps).toFixed(3)}秒`;
  return { ...cfg, study, deck, timeLabel };
});

export const BATCH_BY_TECH = new Map(BATCH_STUDIES.map(b => [b.tech, b]));
export const BATCH_BY_ID = new Map(BATCH_STUDIES.map(b => [b.id, b]));
export const BATCH_BY_PRIMARY = new Map(BATCH_STUDIES.map(b => [b.primary, b]));
export const BATCH_BY_COMBO = new Map(BATCH_STUDIES.filter(b => b.combo).map(b => [b.combo!, b]));

export function batchSettings(studyId: string, row: { label: string; txt: string; params: Record<string, unknown> }): string | null {
  const meta = BATCH_BY_ID.get(studyId);
  return meta ? meta.describeRow(row) : null;
}

type Props = {
  meta: BatchStudyMeta;
  close: () => void;
  legacy: boolean;
  at: number;
  ready: string;
  seek: (f: number) => void;
  swap: () => void;
  replay: () => void;
};

export function BatchStudyPanel({ meta, close, legacy, at, ready, seek, swap, replay }: Props) {
  const { study } = meta;
  const row = study.rows[0];
  const last = study.frames - 1;
  const btn = "rounded px-3 py-2 bg-white/10";
  return (
    <section data-batch-study={meta.id} className="min-w-0 rounded-lg border border-white/10 bg-white/[.03] p-3 space-y-2 text-xs">
      <div className="flex flex-wrap justify-between gap-2">
        <strong>{legacy ? `旧版　${meta.nameJa}` : study.title} ・ F{at}</strong>
        <span className="text-amber-200">{legacy ? "30fps ・ 60f ・ 2秒" : meta.timeLabel}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" data-again="" onClick={replay} className="rounded bg-white text-black px-3 py-2">先頭から1回再生</button>
        <button type="button" data-old="" className={btn} aria-pressed={legacy} onClick={swap}>{legacy ? `${meta.titleShort}へ戻る` : "旧版に切替"}</button>
        <span role="status">{ready === "failed" ? "画像の読み込み失敗" : ready !== "ready" ? "準備中" : at === (legacy ? 59 : last) ? "終了 ・ 次は先頭から" : "単発再生"}</span>
      </div>
      {legacy ? (
        <p>同じコマ番号で切り替えます。新版F60以降からは旧版F59で停止します。</p>
      ) : (
        <>
          <div className="flex gap-1 flex-wrap">
            {study.cues.map((n, i) => (
              <button
                type="button"
                key={n}
                data-stop={n}
                aria-pressed={n === at}
                className={n === at ? "rounded bg-amber-200 text-black px-2 py-2" : btn}
                onClick={() => seek(n)}
              >
                F{n} {meta.cueLabels[i] ?? ""}
              </button>
            ))}
          </div>
          <p>{study.notes}</p>
        </>
      )}
      <p>新版F60以降で旧版に切り替えるとF59で停止します。</p>
      <div className="flex flex-wrap gap-3">
        <a
          className="text-teal-200 underline"
          href={`?example=${meta.primary}#${meta.id}`}
          onClick={e => {
            const pair = document.querySelector(`[data-use="${meta.id}"]`);
            if (pair) {
              e.preventDefault();
              close();
              requestAnimationFrame(() => pair.scrollIntoView({ block: "center" }));
            }
          }}
        >
          同期比較へ
        </a>
        {meta.combo && (
          <a className="text-teal-200 underline" href={`?combo=${meta.combo}`}>複合演出へ</a>
        )}
      </div>
      <details className="break-all leading-relaxed">
        <summary className="text-amber-200 cursor-pointer">再現設定 ・ 旧版との差 ・ SHA-256</summary>
        <p>{meta.describeRow(row as { label: string; txt: string; params: Record<string, unknown> })}</p>
        <p>{study.template}</p>
        <p>{meta.aeNote}</p>
        <p>{study.notes}</p>
        {Object.entries(row.sources as Record<string, string>).map(([k, v]) => (
          <p key={k}>{k}　{v}</p>
        ))}
        <p>{row.id}.webp　{row.webp}</p>
      </details>
    </section>
  );
}
