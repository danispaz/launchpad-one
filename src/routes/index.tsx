import { createFileRoute, redirect } from "@tanstack/react-router";

// The signed-in area lives under /hub; its gate sends signed-out visitors to /auth.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/hub" });
  },
});
