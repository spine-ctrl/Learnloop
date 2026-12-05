import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";

import { getMe, logoutAccount, type Me } from "../api/auth";
import { ApiError } from "../api/client";

type AuthStatus = "loading" | "signed-in" | "signed-out";

interface AuthValue {
  status: AuthStatus;
  me: Me | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

function isUnauthenticated(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => getMe(signal),
    retry: (count, error) => !isUnauthenticated(error) && count < 2,
    staleTime: 30_000,
  });
  const status: AuthStatus =
    query.isPending && !query.isError
      ? "loading"
      : query.data
        ? "signed-in"
        : "signed-out";

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [queryClient]);

  const signOut = useCallback(async () => {
    try {
      await logoutAccount();
    } finally {
      queryClient.clear();
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    }
  }, [queryClient]);

  const value = useMemo<AuthValue>(
    () => ({ status, me: query.data ?? null, refresh, signOut }),
    [status, query.data, refresh, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return value;
}
