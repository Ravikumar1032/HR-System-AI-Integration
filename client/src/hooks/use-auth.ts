import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient, tokenStorage } from "@/lib/queryClient";
import type { User } from "@shared/schema";

export function useAuth() {
  const hasToken = !!tokenStorage.getAccess();

  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/me"],
    retry: false,
    enabled: hasToken,
    staleTime: 5 * 60 * 1000,
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const res = await apiRequest("POST", "/api/auth/login", credentials);
      const data = await res.json();
      if (data.accessToken) {
        tokenStorage.setTokens(data.accessToken, data.refreshToken || "");
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      queryClient.invalidateQueries({ queryKey: ["/api/routes/my-routes"] });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        await apiRequest("POST", "/api/auth/logout");
      } catch {
        // ignore
      }
    },
    onSuccess: () => {
      tokenStorage.clear();
      queryClient.clear();
      window.location.href = "/login";
    },
  });

  return {
    user: hasToken ? (user ?? null) : null,
    isLoading: hasToken && isLoading,
    isAuthenticated: hasToken && !!user,
    login: loginMutation.mutateAsync,
    logout: logoutMutation.mutateAsync,
    loginPending: loginMutation.isPending,
    logoutPending: logoutMutation.isPending,
    loginError: loginMutation.error,
  };
}
