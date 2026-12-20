"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  useAppSession,
  useAppSessionUpdater,
} from "@/components/app/app-session";
import { AuthInput } from "@/components/auth/auth-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import {
  changePassword,
  confirmEmailChange,
  getMe,
  requestEmailChange,
  requestReauth,
  resendVerification,
  updateProfile,
  verifyEmail,
} from "@/lib/api/auth";
import { ApiError, errorMessage } from "@/lib/api/http";
import { OTP_PATTERN, sanitizeOtp } from "@/lib/otp";

const REAUTH_COOLDOWN_SECONDS = 45;
const CARD_STYLES = "rounded-xl border border-ink-200 bg-surface p-5 sm:p-6";
const SECTION_TITLE_STYLES =
  "text-base font-semibold tracking-tight text-ink-950";
const SUBTITLE_STYLES = "text-sm font-semibold text-ink-950";

export function SettingsView() {
  const session = useAppSession();
  const updateSession = useAppSessionUpdater();

  const [profileName, setProfileName] = useState(
    session?.user.full_name ?? "",
  );
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileSubmitting, setProfileSubmitting] = useState(false);

  const [verifyFormOpen, setVerifyFormOpen] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifySentNote, setVerifySentNote] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [resendSubmitting, setResendSubmitting] = useState(false);
  const [verifySubmitting, setVerifySubmitting] = useState(false);
  const [verifyResendCooldown, setVerifyResendCooldown] = useState(0);

  const [newEmail, setNewEmail] = useState("");
  const [emailChangePassword, setEmailChangePassword] = useState("");
  const [emailChangeSent, setEmailChangeSent] = useState(false);
  const [emailChangeCode, setEmailChangeCode] = useState("");
  const [emailChangeError, setEmailChangeError] = useState<string | null>(
    null,
  );
  const [emailChangeSubmitting, setEmailChangeSubmitting] = useState(false);
  const [emailConfirmSubmitting, setEmailConfirmSubmitting] = useState(false);
  const [emailChangeResendSubmitting, setEmailChangeResendSubmitting] =
    useState(false);
  const [emailChangeCooldown, setEmailChangeCooldown] = useState(0);

  const [emailReauthCode, setEmailReauthCode] = useState("");
  const [emailReauthSent, setEmailReauthSent] = useState(false);
  const [emailReauthError, setEmailReauthError] = useState<string | null>(
    null,
  );
  const [emailReauthSubmitting, setEmailReauthSubmitting] = useState(false);
  const [emailReauthCooldown, setEmailReauthCooldown] = useState(0);

  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  const [passwordReauthCode, setPasswordReauthCode] = useState("");
  const [passwordReauthSent, setPasswordReauthSent] = useState(false);
  const [passwordReauthError, setPasswordReauthError] = useState<string | null>(
    null,
  );
  const [passwordReauthSubmitting, setPasswordReauthSubmitting] =
    useState(false);
  const [passwordReauthCooldown, setPasswordReauthCooldown] = useState(0);

  const emailReauthCooling = emailReauthCooldown > 0;
  const passwordReauthCooling = passwordReauthCooldown > 0;
  const verifyResendCooling = verifyResendCooldown > 0;
  const emailChangeCooling = emailChangeCooldown > 0;

  useEffect(() => {
    if (!emailReauthCooling) return;
    const timer = window.setInterval(() => {
      setEmailReauthCooldown((remaining) =>
        remaining <= 1 ? 0 : remaining - 1,
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [emailReauthCooling]);

  useEffect(() => {
    if (!passwordReauthCooling) return;
    const timer = window.setInterval(() => {
      setPasswordReauthCooldown((remaining) =>
        remaining <= 1 ? 0 : remaining - 1,
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [passwordReauthCooling]);

  useEffect(() => {
    if (!verifyResendCooling) return;
    const timer = window.setInterval(() => {
      setVerifyResendCooldown((remaining) =>
        remaining <= 1 ? 0 : remaining - 1,
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [verifyResendCooling]);

  useEffect(() => {
    if (!emailChangeCooling) return;
    const timer = window.setInterval(() => {
      setEmailChangeCooldown((remaining) =>
        remaining <= 1 ? 0 : remaining - 1,
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [emailChangeCooling]);

  if (!session) return null;
  const { user } = session;

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profileSubmitting) return;

    const trimmedName = profileName.trim();
    setProfileError(null);
    setProfileSuccess(null);
    setProfileSubmitting(true);
    try {
      const result = await updateProfile({ full_name: trimmedName });
      setProfileName(trimmedName);
      updateSession(result);
      setProfileSuccess("Profile updated.");
    } catch (err) {
      setProfileError(errorMessage(err));
    } finally {
      setProfileSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (resendSubmitting || verifyResendCooling) return;

    setVerifyError(null);
    setEmailSuccess(null);
    setVerifyFormOpen(true);
    setVerifySentNote(false);
    setResendSubmitting(true);
    try {
      await resendVerification();
      setVerifySentNote(true);
      setVerifyResendCooldown(REAUTH_COOLDOWN_SECONDS);
    } catch (err) {
      setVerifyError(errorMessage(err));
      if (err instanceof ApiError && err.status === 429) {
        setVerifyResendCooldown(REAUTH_COOLDOWN_SECONDS);
      }
    } finally {
      setResendSubmitting(false);
    }
  }

  async function handleVerifySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verifySubmitting) return;

    setVerifyError(null);
    setEmailSuccess(null);
    if (!/^\d{6}$/.test(verifyCode.trim())) {
      setVerifyError("Enter the 6-digit code from your email.");
      return;
    }
    setVerifySubmitting(true);
    try {
      const result = await verifyEmail(verifyCode.trim());
      updateSession(result);
      setVerifyCode("");
      setVerifyFormOpen(false);
      setVerifySentNote(false);
      setVerifyResendCooldown(0);
      setEmailSuccess("Email verified.");
    } catch (err) {
      setVerifyError(errorMessage(err));
    } finally {
      setVerifySubmitting(false);
    }
  }

  async function handleSendEmailReauth() {
    if (emailReauthSubmitting || emailReauthCooling) return;

    setEmailReauthError(null);
    setEmailReauthSent(false);
    setEmailSuccess(null);
    setEmailReauthSubmitting(true);
    try {
      await requestReauth();
      setEmailReauthSent(true);
      setEmailReauthCooldown(REAUTH_COOLDOWN_SECONDS);
    } catch (err) {
      setEmailReauthError(errorMessage(err));
      if (err instanceof ApiError && err.status === 429) {
        setEmailReauthCooldown(REAUTH_COOLDOWN_SECONDS);
      }
    } finally {
      setEmailReauthSubmitting(false);
    }
  }

  async function handleSendPasswordReauth() {
    if (passwordReauthSubmitting || passwordReauthCooling) return;

    setPasswordReauthError(null);
    setPasswordReauthSent(false);
    setPasswordSuccess(null);
    setPasswordReauthSubmitting(true);
    try {
      await requestReauth();
      setPasswordReauthSent(true);
      setPasswordReauthCooldown(REAUTH_COOLDOWN_SECONDS);
    } catch (err) {
      setPasswordReauthError(errorMessage(err));
      if (err instanceof ApiError && err.status === 429) {
        setPasswordReauthCooldown(REAUTH_COOLDOWN_SECONDS);
      }
    } finally {
      setPasswordReauthSubmitting(false);
    }
  }

  async function handleRequestEmailChange(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (emailChangeSubmitting) return;

    const trimmedEmail = newEmail.trim();
    setEmailChangeError(null);
    setEmailSuccess(null);
    if (!user.has_password && !/^\d{6}$/.test(emailReauthCode.trim())) {
      setEmailChangeError("Enter the 6-digit code from your email.");
      return;
    }
    setEmailChangeSubmitting(true);
    try {
      await requestEmailChange({
        new_email: trimmedEmail,
        current_password: user.has_password ? emailChangePassword : "",
        code: user.has_password ? undefined : emailReauthCode.trim(),
      });
      setNewEmail(trimmedEmail);
      setEmailChangeCode("");
      setEmailReauthCode("");
      setEmailChangeSent(true);
      if (user.has_password) {
        setEmailChangeCooldown(REAUTH_COOLDOWN_SECONDS);
      }
    } catch (err) {
      setEmailChangeError(errorMessage(err));
      if (
        user.has_password &&
        err instanceof ApiError &&
        err.status === 429
      ) {
        setEmailChangeCooldown(REAUTH_COOLDOWN_SECONDS);
      }
    } finally {
      setEmailChangeSubmitting(false);
    }
  }

  async function handleResendEmailChange() {
    if (
      emailChangeResendSubmitting ||
      emailChangeCooling ||
      !user.has_password
    ) {
      return;
    }

    setEmailChangeError(null);
    setEmailSuccess(null);
    setEmailChangeResendSubmitting(true);
    try {
      await requestEmailChange({
        new_email: newEmail.trim(),
        current_password: emailChangePassword,
      });
      setEmailChangeCode("");
      setEmailChangeCooldown(REAUTH_COOLDOWN_SECONDS);
    } catch (err) {
      setEmailChangeError(errorMessage(err));
      if (err instanceof ApiError && err.status === 429) {
        setEmailChangeCooldown(REAUTH_COOLDOWN_SECONDS);
      }
    } finally {
      setEmailChangeResendSubmitting(false);
    }
  }

  async function handleConfirmEmailChange(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (emailConfirmSubmitting) return;

    setEmailChangeError(null);
    setEmailSuccess(null);
    if (!/^\d{6}$/.test(emailChangeCode.trim())) {
      setEmailChangeError("Enter the 6-digit code from your email.");
      return;
    }
    setEmailConfirmSubmitting(true);
    try {
      const targetEmail = newEmail;
      const result = await confirmEmailChange({
        code: emailChangeCode.trim(),
      });
      updateSession(result);
      setNewEmail("");
      setEmailChangePassword("");
      setEmailChangeCode("");
      setEmailReauthCode("");
      setEmailReauthSent(false);
      setEmailReauthError(null);
      setEmailChangeSent(false);
      setEmailChangeCooldown(0);
      setEmailSuccess(`Email updated to ${targetEmail}.`);
    } catch (err) {
      setEmailChangeError(errorMessage(err));
    } finally {
      setEmailConfirmSubmitting(false);
    }
  }

  function handleCancelEmailChange() {
    setNewEmail("");
    setEmailChangePassword("");
    setEmailChangeCode("");
    setEmailReauthCode("");
    setEmailReauthSent(false);
    setEmailReauthError(null);
    setEmailChangeSent(false);
    setEmailChangeError(null);
    setEmailChangeCooldown(0);
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordSubmitting) return;

    setPasswordError(null);
    setConfirmError(null);
    setPasswordSuccess(null);
    if (newPassword !== confirmPassword) {
      setConfirmError("Passwords do not match.");
      return;
    }
    if (!user.has_password && !/^\d{6}$/.test(passwordReauthCode.trim())) {
      setPasswordError("Enter the 6-digit code from your email.");
      return;
    }

    setPasswordSubmitting(true);
    try {
      if (user.has_password) {
        await changePassword({
          current_password: currentPassword,
          new_password: newPassword,
        });
        setPasswordSuccess("Password updated.");
      } else {
        await changePassword({
          current_password: "",
          new_password: newPassword,
          code: passwordReauthCode.trim(),
        });
        const result = await getMe();
        updateSession(result);
        setPasswordReauthCode("");
        setPasswordReauthSent(false);
        setPasswordReauthError(null);
        setPasswordReauthCooldown(0);
        setPasswordSuccess("Password set.");
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(errorMessage(err));
    } finally {
      setPasswordSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="font-mono text-[11px] tracking-[0.16em] text-ink-500 uppercase">
          Account
        </p>
        <h1 className="mt-2 text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.03em] text-ink-950 sm:text-[2rem]">
          Account settings.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">
          Manage your name, sign-in email and password.
        </p>
      </header>

      {/* Profile */}
      <section className={CARD_STYLES}>
        <h2 className={SECTION_TITLE_STYLES}>Profile</h2>
        <div className="mt-4 max-w-md">
          {profileError ? (
            <Alert tone="danger" className="mb-4">
              {profileError}
            </Alert>
          ) : null}
          {profileSuccess ? (
            <Alert tone="success" className="mb-4">
              {profileSuccess}
            </Alert>
          ) : null}
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <Field label="Full name" required>
              <AuthInput
                type="text"
                name="full_name"
                autoComplete="name"
                value={profileName}
                onChange={(event) => {
                  setProfileName(event.target.value);
                  setProfileError(null);
                  setProfileSuccess(null);
                }}
                disabled={profileSubmitting}
              />
            </Field>
            <Button type="submit" loading={profileSubmitting}>
              Save changes
            </Button>
          </form>
        </div>
      </section>

      {/* Email address */}
      <div id="email" className={`${CARD_STYLES} scroll-mt-24`}>
        <h2 className={SECTION_TITLE_STYLES}>Email address</h2>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 font-mono text-sm break-all text-ink-950">
            {user.email}
          </p>
          <span
            className={
              user.email_verified
                ? "inline-flex items-center rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success"
                : "inline-flex items-center rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-medium text-warning"
            }
          >
            {user.email_verified ? "Verified" : "Not verified"}
          </span>
        </div>

        {emailSuccess ? (
          <Alert tone="success" className="mt-4">
            {emailSuccess}
          </Alert>
        ) : null}

        {!user.email_verified ? (
          <div className="mt-4 max-w-md">
            <p className="text-sm leading-relaxed text-ink-600">
              We sent a 6-digit code to {user.email}. Send a new code if it has
              expired, then enter it below.
            </p>

            {verifyError ? (
              <Alert tone="danger" className="mt-4">
                {verifyError}
              </Alert>
            ) : null}

            {!verifyFormOpen ? (
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                loading={resendSubmitting}
                disabled={resendSubmitting || verifyResendCooling}
                onClick={() => void handleResendVerification()}
              >
                {verifyResendCooling
                  ? `Resend in ${verifyResendCooldown}s`
                  : "Send verification code"}
              </Button>
            ) : (
              <form onSubmit={handleVerifySubmit} className="mt-4 space-y-4">
                {verifySentNote ? (
                  <p
                    role="status"
                    className="text-sm font-medium text-success"
                  >
                    Code sent. It expires in 10 minutes.
                  </p>
                ) : null}
                <Field label="6-digit code" required>
                  <AuthInput
                    type="text"
                    name="verification_code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    pattern={OTP_PATTERN}
                    placeholder="000000"
                    value={verifyCode}
                    onChange={(event) => {
                      setVerifyCode(sanitizeOtp(event.target.value));
                      setVerifyError(null);
                      setEmailSuccess(null);
                    }}
                    disabled={verifySubmitting}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" loading={verifySubmitting}>
                    Verify email
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    loading={resendSubmitting}
                    disabled={resendSubmitting || verifyResendCooling}
                    onClick={() => void handleResendVerification()}
                  >
                    {verifyResendCooling
                      ? `Resend in ${verifyResendCooldown}s`
                      : "Resend code"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="mt-5 max-w-md border-t border-ink-100 pt-5">
            <h3 className={SUBTITLE_STYLES}>Change email address</h3>

            {emailChangeError ? (
              <Alert tone="danger" className="mt-4">
                {emailChangeError}
              </Alert>
            ) : null}

            {!emailChangeSent ? (
              <form
                onSubmit={handleRequestEmailChange}
                className="mt-4 space-y-4"
              >
                <Field label="New email address" required>
                  <AuthInput
                    type="email"
                    name="new_email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@yourfirm.com"
                    value={newEmail}
                    onChange={(event) => {
                      setNewEmail(event.target.value);
                      setEmailChangeError(null);
                      setEmailSuccess(null);
                    }}
                    disabled={emailChangeSubmitting}
                  />
                </Field>
                {user.has_password ? (
                  <Field
                    label="Current password"
                    hint="Confirm it is you."
                    required
                  >
                    <AuthInput
                      type="password"
                      name="current_password"
                      autoComplete="current-password"
                      value={emailChangePassword}
                      onChange={(event) => {
                        setEmailChangePassword(event.target.value);
                        setEmailChangeError(null);
                        setEmailSuccess(null);
                      }}
                      disabled={emailChangeSubmitting}
                    />
                  </Field>
                ) : null}
                {!user.has_password ? (
                  <>
                    {emailReauthError ? (
                      <Alert tone="danger">{emailReauthError}</Alert>
                    ) : null}
                    {emailReauthSent ? (
                      <p
                        role="status"
                        className="text-sm font-medium text-success"
                      >
                        Code sent to your email. It expires in 10 minutes.
                      </p>
                    ) : null}
                    <Field
                      label="Confirmation code"
                      hint={`We'll email a 6-digit code to ${user.email}.`}
                      required
                    >
                      <AuthInput
                        type="text"
                        name="email_reauth_code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        pattern={OTP_PATTERN}
                        placeholder="000000"
                        value={emailReauthCode}
                        onChange={(event) => {
                          setEmailReauthCode(sanitizeOtp(event.target.value));
                          setEmailReauthError(null);
                          setEmailSuccess(null);
                        }}
                        disabled={emailChangeSubmitting}
                      />
                    </Field>
                    <Button
                      type="button"
                      variant="outline"
                      loading={emailReauthSubmitting}
                      disabled={emailReauthSubmitting || emailReauthCooling}
                      onClick={() => void handleSendEmailReauth()}
                    >
                      {emailReauthCooling
                        ? `Resend in ${emailReauthCooldown}s`
                        : "Send code"}
                    </Button>
                  </>
                ) : null}
                <Button type="submit" loading={emailChangeSubmitting}>
                  Send code
                </Button>
              </form>
            ) : (
              <form
                onSubmit={handleConfirmEmailChange}
                className="mt-4 space-y-4"
              >
                <p className="text-sm leading-relaxed text-ink-700">
                  We sent a 6-digit code to{" "}
                  <span className="font-mono break-all">{newEmail}</span>.
                </p>
                <Field label="6-digit code" required>
                  <AuthInput
                    type="text"
                    name="email_change_code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    pattern={OTP_PATTERN}
                    placeholder="000000"
                    value={emailChangeCode}
                    onChange={(event) => {
                      setEmailChangeCode(sanitizeOtp(event.target.value));
                      setEmailChangeError(null);
                      setEmailSuccess(null);
                    }}
                    disabled={emailConfirmSubmitting}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" loading={emailConfirmSubmitting}>
                    Confirm new email
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      emailConfirmSubmitting || emailChangeResendSubmitting
                    }
                    onClick={handleCancelEmailChange}
                  >
                    Cancel
                  </Button>
                </div>
                {user.has_password ? (
                  <div className="pt-1 text-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      loading={emailChangeResendSubmitting}
                      disabled={
                        emailChangeResendSubmitting ||
                        emailChangeCooling ||
                        emailConfirmSubmitting
                      }
                      onClick={() => void handleResendEmailChange()}
                    >
                      {emailChangeCooling
                        ? `Resend in ${emailChangeCooldown}s`
                        : "Resend code"}
                    </Button>
                  </div>
                ) : null}
              </form>
            )}
          </div>
        )}
      </div>

      {/* Password */}
      <section className={CARD_STYLES}>
        <h2 className={SECTION_TITLE_STYLES}>Password</h2>
        <div className="mt-4 max-w-md">
          {passwordError ? (
            <Alert tone="danger" className="mb-4">
              {passwordError}
            </Alert>
          ) : null}
          {passwordSuccess ? (
            <Alert tone="success" className="mb-4">
              {passwordSuccess}
            </Alert>
          ) : null}

          {!user.has_password ? (
            <p className="mb-4 text-sm leading-relaxed text-ink-600">
              You sign in with Google. Set a password to also sign in with
              email.
            </p>
          ) : null}

          <h3 className={SUBTITLE_STYLES}>
            {user.has_password ? "Change password" : "Set a password"}
          </h3>

          <form
            onSubmit={handlePasswordSubmit}
            className="mt-4 space-y-4"
          >
            {user.has_password ? (
              <Field label="Current password" required>
                <AuthInput
                  type="password"
                  name="current_password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => {
                    setCurrentPassword(event.target.value);
                    setPasswordError(null);
                    setPasswordSuccess(null);
                  }}
                  disabled={passwordSubmitting}
                />
              </Field>
            ) : null}

            <Field
              label={user.has_password ? "New password" : "Password"}
              hint="At least 8 characters."
              required
            >
              <AuthInput
                type="password"
                name="new_password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  setPasswordError(null);
                  setConfirmError(null);
                  setPasswordSuccess(null);
                }}
                disabled={passwordSubmitting}
              />
            </Field>

            <Field
              label={
                user.has_password
                  ? "Confirm new password"
                  : "Confirm password"
              }
              error={confirmError}
              required
            >
              <AuthInput
                type="password"
                name="confirm_password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setPasswordError(null);
                  setConfirmError(null);
                  setPasswordSuccess(null);
                }}
                disabled={passwordSubmitting}
              />
            </Field>

            {!user.has_password ? (
              <>
                {passwordReauthError ? (
                  <Alert tone="danger">{passwordReauthError}</Alert>
                ) : null}
                {passwordReauthSent ? (
                  <p
                    role="status"
                    className="text-sm font-medium text-success"
                  >
                    Code sent to your email. It expires in 10 minutes.
                  </p>
                ) : null}
                <Field
                  label="Confirmation code"
                  hint={`We'll email a 6-digit code to ${user.email}.`}
                  required
                >
                  <AuthInput
                    type="text"
                    name="reauth_code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    pattern={OTP_PATTERN}
                    placeholder="000000"
                    value={passwordReauthCode}
                    onChange={(event) => {
                      setPasswordReauthCode(sanitizeOtp(event.target.value));
                      setPasswordReauthError(null);
                      setPasswordSuccess(null);
                    }}
                    disabled={passwordSubmitting}
                  />
                </Field>
                <Button
                  type="button"
                  variant="outline"
                  loading={passwordReauthSubmitting}
                  disabled={passwordReauthSubmitting || passwordReauthCooling}
                  onClick={() => void handleSendPasswordReauth()}
                >
                  {passwordReauthCooling
                    ? `Resend in ${passwordReauthCooldown}s`
                    : "Send code"}
                </Button>
              </>
            ) : null}

            <Button type="submit" loading={passwordSubmitting}>
              {user.has_password ? "Update password" : "Set password"}
            </Button>
          </form>
        </div>
      </section>

      {/* Sign-in methods */}
      <section className={CARD_STYLES}>
        <h2 className={SECTION_TITLE_STYLES}>Sign-in methods</h2>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-ink-950">Google</span>
          <span
            className={
              user.google_connected
                ? "text-sm font-medium text-success"
                : "text-sm text-ink-500"
            }
          >
            {user.google_connected ? "Connected" : "Not connected"}
          </span>
        </div>
      </section>
    </div>
  );
}
