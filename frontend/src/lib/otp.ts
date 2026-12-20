export function sanitizeOtp(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}

export const OTP_PATTERN = "[0-9]*";
