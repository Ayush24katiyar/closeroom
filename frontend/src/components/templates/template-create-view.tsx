"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { TemplateForm } from "@/components/templates/template-form";
import type { TemplateFormValues } from "@/components/templates/template-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApiError } from "@/lib/api/http";
import { createTemplate } from "@/lib/api/templates";

export function TemplateCreateView() {
  const router = useRouter();

  async function handleSubmit(values: TemplateFormValues) {
    try {
      await createTemplate(values);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      throw err;
    }
    router.push("/templates");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/templates"
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline"
        >
          ← Back to templates
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
          New template
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-500">
          Build a reusable checklist. When you create a document request from
          this template, its items are copied in the order shown here.
        </p>
      </div>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle as="h2">Template details</CardTitle>
          <CardDescription>
            Name the template and add at least one checklist item.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TemplateForm
            submitLabel="Create template"
            onSubmit={handleSubmit}
            onCancel={() => router.push("/templates")}
          />
        </CardContent>
      </Card>
    </div>
  );
}
