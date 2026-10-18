import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/auth-form";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Sign up — LoomClone" },
      { name: "description", content: "Create a free LoomClone account." },
      { property: "og:title", content: "Sign up — LoomClone" },
      { property: "og:description", content: "Create a free LoomClone account." },
    ],
  }),
  component: () => <AuthForm mode="signup" />,
});
