"use client";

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
import { PageHeader } from "@/components/ui/page-header";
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
      <PageHeader
        backHref="/templates"
        backLabel="Back to templates"
        title="New template"
        description="Build a reusable checklist. When you create a document request from this template, its items are copied in the order shown here."
      />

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
