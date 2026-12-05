import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";

import { SkeletonCard } from "../components/ui/Skeleton";
import { useAuth } from "./AuthProvider";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div style={{ maxWidth: "34rem" }} aria-label="Checking your session">
        <SkeletonCard />
      </div>
    );
  }

  if (status === "signed-out") {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return <>{children}</>;
}
