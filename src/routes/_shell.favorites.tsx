import { createFileRoute } from "@tanstack/react-router";
import { useVideos } from "@/lib/video-store";
import { VideoLibrary } from "@/components/video-library";

export const Route = createFileRoute("/_shell/favorites")({
  head: () => ({
    meta: [
      { title: "Favorites — Loom Studio" },
      { name: "description", content: "Your starred and bookmarked video messages." },
    ],
  }),
  component: FavoritesPage,
});

function FavoritesPage() {
  const { videos } = useVideos();
  return (
    <VideoLibrary
      title="Favorites"
      subtitle="Videos you've starred for quick access"
      videos={videos.filter((v) => v.favorite)}
      emptyText="Star a video to add it to your favorites."
    />
  );
}
