import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "LoomClone — Record and share video messages" },
      { name: "description", content: "Record your screen and camera and share async video messages." },
      { property: "og:title", content: "LoomClone — Record and share video messages" },
      { property: "og:description", content: "Record your screen and camera and share async video messages." },
    ],
  }),
});
