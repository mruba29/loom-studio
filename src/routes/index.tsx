import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "TRUSTGRID — Integrated Video Platform" },
      {
        name: "description",
        content:
          "Record your screen and camera, collaborate with async video messages, and manage content.",
      },
      { property: "og:title", content: "TRUSTGRID — Integrated Video Platform" },
      {
        property: "og:description",
        content:
          "Record your screen and camera, collaborate with async video messages, and manage content.",
      },
    ],
  }),
});
