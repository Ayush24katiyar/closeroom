"use client";

import { createContext, useContext } from "react";
import type { AuthResponse } from "@/lib/api/types";

const AppSessionContext = createContext<AuthResponse | null>(null);

export const AppSessionProvider = AppSessionContext.Provider;

export function useAppSession(): AuthResponse | null {
  return useContext(AppSessionContext);
}
