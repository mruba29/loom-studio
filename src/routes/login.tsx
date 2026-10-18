import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/auth-form";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — LoomClone" },
      { name: "description", content: "Log in to your LoomClone workspace." },
      { property: "og:title", content: "Log in — LoomClone" },
      { property: "og:description", content: "Log in to your LoomClone workspace." },
    ],
  }),
  component: () => <AuthForm mode="login" />,
});
