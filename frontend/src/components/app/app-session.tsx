"use client";

import { createContext, useContext } from "react";
import type { AuthResponse } from "@/lib/api/types";

const AppSessionContext = createContext<AuthResponse | null>(null);

export const AppSessionProvider = AppSessionContext.Provider;

export function useAppSession(): AuthResponse | null {
  return useContext(AppSessionContext);
}

type AppSessionUpdater = (auth: AuthResponse) => void;

const noopSessionUpdater: AppSessionUpdater = () => {};

const AppSessionUpdaterContext = createContext<AppSessionUpdater>(
  noopSessionUpdater,
);

export const AppSessionUpdaterProvider = AppSessionUpdaterContext.Provider;

export function useAppSessionUpdater(): AppSessionUpdater {
  return useContext(AppSessionUpdaterContext);
}
