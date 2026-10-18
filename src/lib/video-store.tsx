import { createContext, useContext, useState, type ReactNode } from "react";
import { SAMPLE_VIDEOS, type Video } from "./videos";

/**
 * In-memory video library (frontend only). Swap this provider for a
 * cloud-backed implementation later without changing pages.
 */
type Store = {
  videos: Video[];
  addVideo: (v: Video) => void;
  rename: (id: string, title: string) => void;
  toggleFavorite: (id: string) => void;
  remove: (id: string) => void;
  user: { name: string; email: string } | null;
  setUser: (u: { name: string; email: string } | null) => void;
};

const Ctx = createContext<Store | null>(null);

export function VideoStoreProvider({ children }: { children: ReactNode }) {
  const [videos, setVideos] = useState<Video[]>(SAMPLE_VIDEOS);
  const [user, setUser] = useState<Store["user"]>({ name: "Alex Morgan", email: "alex@example.com" });
  const update = (id: string, fn: (v: Video) => Video) =>
    setVideos((vs) => vs.map((v) => (v.id === id ? fn(v) : v)));

  return (
    <Ctx.Provider
      value={{
        videos,
        user,
        setUser,
        addVideo: (v) => setVideos((vs) => [v, ...vs]),
        rename: (id, title) => update(id, (v) => ({ ...v, title })),
        toggleFavorite: (id) => update(id, (v) => ({ ...v, favorite: !v.favorite })),
        remove: (id) =>
          setVideos((vs) => {
            const t = vs.find((v) => v.id === id);
            if (t?.blobUrl) URL.revokeObjectURL(t.blobUrl);
            return vs.filter((v) => v.id !== id);
          }),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useVideos() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useVideos must be used inside VideoStoreProvider");
  return c;
}
