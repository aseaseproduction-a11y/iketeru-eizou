import React, { useState } from "react";
import {
  Copy,
  Check,
  Trash2,
  Play,
  ChevronUp,
  ChevronDown,
  Sparkles,
  Code2,
  Layers,
} from "lucide-react";
import {
  MOTION_CARDS_BY_ID,
  TRAY_PRESET_RECIPES,
  TRAY_ROLES,
  buildTrayAiPromptExport,
  buildTrayJsonExport,
  type TrayEntry,
  type TrayRole,
} from "@/lib/motionDictionary";
import MotionPreviewCanvas from "./MotionPreviewCanvas";

interface MotionRecipeTrayProps {
  entries: TrayEntry[];
  targetName: string;
  onTargetNameChange: (val: string) => void;
  onRemove: (entryId: string) => void;
  onChangeRole: (entryId: string, role: TrayRole) => void;
  onClear: () => void;
  onLoadPreset: (presetId: string) => void;
}

export default function MotionRecipeTray({
  entries,
  targetName,
  onTargetNameChange,
  onRemove,
  onChangeRole,
  onClear,
  onLoadPreset,
}: MotionRecipeTrayProps) {
  const [expanded, setExpanded] = useState<boolean>(false);
  const [copiedMode, setCopiedMode] = useState<"prompt" | "json" | null>(null);
  const [playgroundPlaying, setPlaygroundPlaying] = useState<boolean>(true);

  const handleCopy = async (mode: "prompt" | "json") => {
    const text =
      mode === "prompt"
        ? buildTrayAiPromptExport(targetName, entries)
        : buildTrayJsonExport(targetName, entries);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // ignore clipboard errors in restricted environments
    }
  };

  const combinedIds = entries.map((e) => e.techniqueId);

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-5xl rounded-2xl border border-white/15 bg-[oklch(0.12_0.008_285/0.96)] backdrop-blur-xl shadow-2xl overflow-hidden">
      {/* Compact bar */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-2 text-left group"
          >
            <div className="w-7 h-7 rounded-lg bg-cinematic-red/20 border border-cinematic-red/40 flex items-center justify-center text-cinematic-red">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white">
                  レシピトレイ &amp; Motion Playground
                </span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-cinematic-red text-white font-bold">
                  {entries.length}
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground">
                組み合わせプレビュー &amp; AIディレクション用出力
              </p>
            </div>
            {expanded ? (
              <ChevronDown className="w-4 h-4 text-muted-foreground group-hover:text-white ml-1" />
            ) : (
              <ChevronUp className="w-4 h-4 text-muted-foreground group-hover:text-white ml-1" />
            )}
          </button>

          {/* Quick sample presets */}
          <div className="hidden lg:flex items-center gap-1 pl-2 border-l border-white/10">
            {TRAY_PRESET_RECIPES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onLoadPreset(p.id);
                  setExpanded(true);
                }}
                className="px-2 py-1 rounded text-[10px] bg-white/5 hover:bg-white/15 text-white/80 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={() => void handleCopy("prompt")}
            className="px-3 py-1.5 rounded-lg bg-cinematic-red hover:bg-red-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            {copiedMode === "prompt" ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
            {copiedMode === "prompt" ? "コピー完了" : "AI用プロンプトコピー"}
          </button>
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={() => void handleCopy("json")}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
          >
            {copiedMode === "json" ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
            JSON
          </button>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="p-1.5 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-red-400"
              title="トレイを空にする"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Expanded drawer: Playground preview + role stack */}
      {expanded && (
        <div className="px-4 pb-4 pt-3 border-t border-white/10 grid grid-cols-1 md:grid-cols-5 gap-4 bg-black/25">
          {/* Playground live composite */}
          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                <Play className="w-3 h-3" /> 組み合わせプレビュー（簡易 Playground）
              </span>
              <button
                type="button"
                onClick={() => setPlaygroundPlaying((v) => !v)}
                className="text-[10px] px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white"
              >
                {playgroundPlaying ? "停止" : "再生"}
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-white/15">
              <MotionPreviewCanvas
                combinedTechniqueIds={combinedIds}
                playing={playgroundPlaying}
                showFrameHud
              />
            </div>
            <div className="flex flex-wrap gap-1 lg:hidden">
              {TRAY_PRESET_RECIPES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onLoadPreset(p.id)}
                  className="px-2 py-0.5 rounded text-[10px] bg-white/5 hover:bg-white/15 text-white/80"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Target + stack list */}
          <div className="md:col-span-3 space-y-2.5">
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-muted-foreground flex-shrink-0">適用対象:</label>
              <input
                type="text"
                value={targetName}
                onChange={(e) => onTargetNameChange(e.target.value)}
                placeholder="例: メインタイトル / キービジュアル"
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white outline-none focus:border-cinematic-red/50"
              />
            </div>

            {entries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-muted-foreground">
                カードの「＋トレイ」ボタン、または上のサンプルケース（ケースA/B/C）から技法を追加してください。
              </div>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {entries.map((entry) => {
                  const card = MOTION_CARDS_BY_ID.get(entry.techniqueId);
                  if (!card) return null;
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/10"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <select
                          value={entry.role}
                          onChange={(e) => onChangeRole(entry.id, e.target.value as TrayRole)}
                          className="bg-amber-400/20 text-amber-200 border border-amber-400/30 rounded px-1.5 py-0.5 text-[10px] font-bold outline-none"
                        >
                          {TRAY_ROLES.map((r) => (
                            <option key={r} value={r} className="bg-[#12141c] text-white">
                              {r}
                            </option>
                          ))}
                        </select>
                        <span className="text-xs font-semibold text-white truncate">
                          {card.name_ja}
                        </span>
                        <code className="hidden sm:inline text-[10px] font-mono text-muted-foreground">
                          {card.shortId}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(entry.id)}
                        className="p-1 rounded hover:bg-white/10 text-muted-foreground hover:text-red-400"
                        aria-label="削除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={entries.length === 0}
                onClick={() => void handleCopy("prompt")}
                className="text-[11px] text-amber-300 hover:text-amber-200 flex items-center gap-1 disabled:opacity-40"
              >
                <Copy className="w-3 h-3" /> Phase 2 (Web Astra) / Phase 3 (Codex CLI) へそのまま貼れる形式で出力
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
