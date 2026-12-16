import { apiFetch } from "@/lib/api/http";
import type { AuthResponse } from "@/lib/api/types";

export interface RegisterInput {
  firm_name: string;
  full_name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export function register(input: RegisterInput): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: input,
  });
}

export function login(input: LoginInput): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: input,
  });
}

export async function logout(): Promise<void> {
  await apiFetch<void>("/auth/logout", { method: "POST" });
}

export function getMe(): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/me");
}
