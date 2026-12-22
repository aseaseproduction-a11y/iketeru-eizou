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
    <div className="min-h-screen bg-[#090a0c] text-foreground">
      <header className="sticky top-0 z-40 bg-[#0b0c0f]/95 backdrop-blur-xl border-b border-white/[0.06]"><div className="ikBar"><a className="ikMark" href="/">IK</a><nav className="ikNav" aria-label="サイト間の移動"><a href="/">映像</a><a href="/video/pro/">映像プロ</a><a href="/motion" aria-current="page" className="on">モーション</a><a href="/structure">構成図鑑</a><a href="/design/">デザイン</a><a href="/design/pro/">プロ技法</a><a href="/illust/pro/">イラスト</a><a href="/music/pro/">音楽</a></nav><a href="/studio/" className="ikRoom">制作室</a></div></header>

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
