"use client";

import { cloneElement, isValidElement, useId } from "react";
import type { ReactElement, ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FieldControlProps {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  required?: boolean;
}

export interface FieldProps {
  /** Visible label, associated with the control via htmlFor/id. */
  label: ReactNode;
  /** A single form control (Input, Textarea, Select, ...). */
  children: ReactElement<FieldControlProps>;
  /** Overrides the generated control id when provided. */
  id?: string;
  /** Overrides the label's htmlFor (defaults to the control id). */
  htmlFor?: string;
  /** Helper text rendered under the control. */
  hint?: ReactNode;
  /** Error message; also marks the control aria-invalid and described-by. */
  error?: string | null;
  /** Marks the control required and shows an asterisk next to the label. */
  required?: boolean;
  className?: string;
}

export function Field({
  label,
  children,
  id,
  htmlFor,
  hint,
  error,
  required,
  className,
}: FieldProps) {
  const generatedId = useId();
  const childId = isValidElement<FieldControlProps>(children)
    ? children.props.id
    : undefined;
  const controlId = id ?? childId ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy =
    [hintId, errorId].filter(Boolean).join(" ") || undefined;

  let control: ReactNode = children;
  if (isValidElement<FieldControlProps>(children)) {
    const existingDescribedBy = children.props["aria-describedby"];
    control = cloneElement(children, {
      id: controlId,
      "aria-describedby":
        cn(existingDescribedBy, describedBy) || undefined,
      "aria-invalid": error ? true : children.props["aria-invalid"],
      required: required ?? children.props.required,
    });
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor ?? controlId} required={required}>
        {label}
      </Label>
      {control}
      {hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-ink-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-xs leading-relaxed font-medium text-danger"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
