import React, { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Film } from "lucide-react";
import MotionLibrary from "@/components/motion/MotionLibrary";
import VideoModal from "@/components/VideoModal";
import { useVideos } from "@/hooks/useVideos";
import type { Video } from "@/lib/types";

export default function MotionLibraryPage() {
  const { allVideos } = useVideos();
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null);
  const [selectedStartTime, setSelectedStartTime] = useState<number | undefined>(undefined);
  const [requestedTechId, setRequestedTechId] = useState<string | null>(null);

  const videosById = useMemo(
    () => new Map<string, Video>(allVideos.map((v) => [v.id, v])),
    [allVideos]
  );

  return (
    <div className="min-h-screen bg-[oklch(0.10_0.005_285)] text-foreground">
      <header className="sticky top-0 z-40 bg-[oklch(0.10_0.005_285/0.95)] backdrop-blur-xl border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white/80 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              ホームへ戻る
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-cinematic-red flex items-center justify-center">
                <span
                  className="text-white font-black text-[10px]"
                  style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                >
                  IK
                </span>
              </div>
              <span className="text-sm font-bold text-white">イケてる映像｜モーション図鑑</span>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-white transition-colors"
          >
            <Film className="w-3.5 h-3.5 text-cinematic-red" />
            動画一覧を見る
          </Link>
        </div>
      </header>

      <MotionLibrary
        videosById={videosById}
        onOpenVideoModal={(video, startSec) => {
          setSelectedStartTime(startSec);
          setSelectedVideo(video);
        }}
        requestedTechniqueId={requestedTechId}
        onRequestedTechniqueHandled={() => setRequestedTechId(null)}
      />

      {selectedVideo && (
        <VideoModal
          video={selectedVideo}
          initialStartTime={selectedStartTime}
          onClose={() => {
            setSelectedVideo(null);
            setSelectedStartTime(undefined);
          }}
          onSelectRelated={(v) => {
            setSelectedStartTime(undefined);
            setSelectedVideo(v);
          }}
          onOpenMotionTechnique={(techId) => {
            setSelectedVideo(null);
            setSelectedStartTime(undefined);
            setRequestedTechId(techId);
          }}
        />
      )}
    </div>
  );
}
