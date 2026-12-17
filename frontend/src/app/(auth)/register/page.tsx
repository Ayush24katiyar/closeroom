import type { Metadata } from "next";
import { GoogleCompleteForm } from "@/components/auth/google-complete-form";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Create your firm account",
};

type RegisterSearchParams = Promise<{
  [key: string]: string | string[] | undefined;
}>;

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: RegisterSearchParams;
}) {
  const params = await searchParams;
  return params.google === "1" ? <GoogleCompleteForm /> : <RegisterForm />;
}
