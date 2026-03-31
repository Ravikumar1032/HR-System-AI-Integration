import { create } from "zustand";
import { tokenStorage } from "@/lib/queryClient";

interface AuthState {
  isAuthenticated: boolean;
  setAuthenticated: (val: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: !!tokenStorage.getAccess(),
  setAuthenticated: (val) => set({ isAuthenticated: val }),
  logout: () => {
    tokenStorage.clear();
    set({ isAuthenticated: false });
  },
}));
