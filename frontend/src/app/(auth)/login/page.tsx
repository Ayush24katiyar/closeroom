import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Log in",
};

type LoginSearchParams = Promise<{
  [key: string]: string | string[] | undefined;
}>;

function loginErrorFromSearch(
  params: Awaited<LoginSearchParams>,
): string | undefined {
  const error = params.error;
  if (typeof error !== "string") return undefined;
  if (error === "google_email") {
    return "That Google account's email address isn't verified, so we couldn't sign you in.";
  }
  if (error === "google_link_required") {
    return "An account with this email already exists but isn't verified yet. Log in with your password to verify it and connect Google, or use a different Google account.";
  }
  if (error.startsWith("google")) {
    return "Google sign-in didn't finish. Try again, or use your email and password.";
  }
  return undefined;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const params = await searchParams;
  return <LoginForm initialError={loginErrorFromSearch(params)} />;
}
