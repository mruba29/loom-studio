import { createFileRoute } from "@tanstack/react-router";
import { useVideos } from "@/lib/video-store";
import { VideoLibrary } from "@/components/video-library";

export const Route = createFileRoute("/_shell/favorites")({
  head: () => ({
    meta: [
      { title: "Favorites — LoomClone" },
      { name: "description", content: "Your starred videos." },
      { property: "og:title", content: "Favorites — LoomClone" },
      { property: "og:description", content: "Your starred videos." },
    ],
  }),
  component: () => {
    const { videos } = useVideos();
    return <VideoLibrary title="Favorites" subtitle="Videos you've starred" videos={videos.filter((v) => v.favorite)} emptyText="Star a video to add it to your favorites." />;
  },
});
