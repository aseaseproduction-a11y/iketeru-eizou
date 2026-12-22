import React, { useMemo, useState } from "react";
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
      <header className="sticky top-0 z-40 bg-[oklch(0.10_0.005_285/0.95)] backdrop-blur-xl border-b border-white/[0.06]"><div className="ikBar"><span className="ikMark">IK</span><nav className="ikNav" aria-label="サイト間の移動"><a href="/">イケてる映像</a><a href="/motion" aria-current="page">モーション図鑑</a><a href="/structure"><span className="sm:hidden">構成図鑑</span><span className="hidden sm:inline">構成・感情曲線図鑑</span></a><a href="/design/">イケてるデザイン</a></nav><a href="/studio/" className="ikRoom">制作室 ↗</a></div></header>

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
