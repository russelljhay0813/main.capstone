import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/dashboard/faculty")({
  component: FacultyRoute,
});

function FacultyRoute() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate({ to: "/" });
      return;
    }
    if (user && user.role !== "faculty") {
      navigate({ to: "/dashboard" });
    }
  }, [isAuthenticated, user, navigate]);

  if (!isAuthenticated || !user || user.role !== "faculty") return null;

  return <Outlet />;
}
