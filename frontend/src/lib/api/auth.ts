import { API_BASE, apiFetch } from "@/lib/api/http";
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

export interface UpdateProfileInput {
  full_name: string;
}

export interface ChangePasswordInput {
  current_password: string;
  new_password: string;
  code?: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  email: string;
  code: string;
  new_password: string;
}

export interface RequestEmailChangeInput {
  new_email: string;
  current_password: string;
  code?: string;
}

export interface GooglePending {
  email: string;
  full_name: string;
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

export function updateProfile(
  input: UpdateProfileInput,
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/me", {
    method: "PATCH",
    body: input,
  });
}

export async function changePassword(input: ChangePasswordInput): Promise<void> {
  await apiFetch<void>("/auth/password/change", {
    method: "POST",
    body: input,
  });
}

export async function forgotPassword(input: ForgotPasswordInput): Promise<void> {
  await apiFetch<void>("/auth/password/forgot", {
    method: "POST",
    body: input,
  });
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  await apiFetch<void>("/auth/password/reset", {
    method: "POST",
    body: input,
  });
}

export async function requestEmailChange(
  input: RequestEmailChangeInput,
): Promise<void> {
  await apiFetch<void>("/auth/email/request", {
    method: "POST",
    body: input,
  });
}

export function confirmEmailChange(input: {
  code: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/email/confirm", {
    method: "POST",
    body: input,
  });
}

export function verifyEmail(code: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/email/verify/confirm", {
    method: "POST",
    body: { code },
  });
}

export async function resendVerification(): Promise<void> {
  await apiFetch<void>("/auth/email/verify/request", { method: "POST" });
}

export async function requestReauth(): Promise<void> {
  await apiFetch<void>("/auth/reauth/request", { method: "POST" });
}

export function getGooglePending(): Promise<GooglePending> {
  return apiFetch<GooglePending>("/auth/google/pending");
}

export function completeGoogleSignup(input: {
  firm_name: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/google/complete", {
    method: "POST",
    body: input,
  });
}

export function googleStartUrl(): string {
  return `${API_BASE}/auth/google/start`;
}
