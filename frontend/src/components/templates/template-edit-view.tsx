"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { TemplateForm } from "@/components/templates/template-form";
import type { TemplateFormValues } from "@/components/templates/template-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { IconTrash } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, errorMessage } from "@/lib/api/http";
import {
  archiveTemplate,
  deleteTemplate,
  getTemplate,
  restoreTemplate,
  updateTemplate,
} from "@/lib/api/templates";
import type { Template } from "@/lib/api/types";
import { formatDateTime } from "@/lib/utils";

export function TemplateEditView() {
  const params = useParams<{ id: string }>();
  return <TemplateEdit key={params.id} templateId={params.id} />;
}

function TemplateEdit({ templateId }: { templateId: string }) {
  const router = useRouter();
  const [template, setTemplate] = useState<Template | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"status" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await getTemplate(templateId);
        if (cancelled) return;
        setTemplate(data);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setLoadError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [templateId, reloadKey, router]);

  async function handleSave(values: TemplateFormValues) {
    if (!template) return;
    setActionError(null);
    setNotice(null);
    try {
      const updated = await updateTemplate(template.id, values);
      setTemplate(updated);
      setNotice("Template saved.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      throw err;
    }
  }

  async function handleToggleArchive() {
    if (!template || busy) return;
    setActionError(null);
    setNotice(null);
    setBusy("status");
    try {
      const updated = template.is_archived
        ? await restoreTemplate(template.id)
        : await archiveTemplate(template.id);
      setTemplate(updated);
      setNotice(
        updated.is_archived ? "Template archived." : "Template restored.",
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    if (!template || busy) return;
    setActionError(null);
    setNotice(null);
    setBusy("delete");
    try {
      await deleteTemplate(template.id);
      router.push("/templates");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setConfirmDelete(false);
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  if (!template) {
    return (
      <div className="space-y-6">
        <Link
          href="/templates"
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline"
        >
          ← Back to templates
        </Link>
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-ink-100 bg-surface px-6 py-16 shadow-card">
            <Spinner
              size="lg"
              label="Loading template"
              className="text-brand-600"
            />
          </div>
        ) : (
          <Alert tone="danger" title="Could not load this template">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{loadError ?? "Something went wrong."}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Try again
              </Button>
            </div>
          </Alert>
        )}
      </div>
    );
  }

  const isArchived = template.is_archived;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/templates"
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline"
        >
          ← Back to templates
        </Link>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
              {template.name}
            </h1>
            <Badge tone={isArchived ? "neutral" : "success"}>
              {isArchived ? "Archived" : "Active"}
            </Badge>
          </div>
          <p className="text-sm text-ink-500">
            Created {formatDateTime(template.created_at)} · Updated{" "}
            {formatDateTime(template.updated_at)}
          </p>
        </div>
      </div>

      {isArchived ? (
        <Alert tone="warning" title="This template is archived">
          Archived templates are hidden from the default list. Restore it when
          you want it back in your active checklists.
        </Alert>
      ) : null}

      {actionError ? (
        <Alert tone="danger" title="Action failed">
          {actionError}
        </Alert>
      ) : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle as="h2">Template details</CardTitle>
          <CardDescription>
            Rename the template or adjust its checklist items. Saving replaces
            the full item list in the order shown.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TemplateForm
            key={template.id}
            initialValues={{
              name: template.name,
              description: template.description,
              items: template.items.map((item) => ({
                label: item.label,
                description: item.description,
                required: item.required,
              })),
            }}
            submitLabel="Save changes"
            onSubmit={handleSave}
          />
        </CardContent>
      </Card>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle as="h2">Archive or delete</CardTitle>
          <CardDescription>
            Archive the template to hide it from the default list. Deleting is
            permanent; requests created from it keep their own copied items.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleToggleArchive}
              loading={busy === "status"}
              disabled={busy !== null}
            >
              {isArchived ? "Restore template" : "Archive template"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="text-danger hover:bg-danger-soft hover:text-danger"
              onClick={() => setConfirmDelete(true)}
              disabled={busy !== null || confirmDelete}
            >
              <IconTrash className="h-4 w-4" />
              Delete template
            </Button>
          </div>

          {confirmDelete ? (
            <Alert tone="warning" title="Delete this template?">
              <div className="space-y-3">
                <p>
                  This permanently deletes the template. Requests created from
                  it keep their own copied items.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="danger"
                    onClick={handleDelete}
                    loading={busy === "delete"}
                    disabled={busy !== null}
                  >
                    Yes, delete template
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setConfirmDelete(false)}
                    disabled={busy === "delete"}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </Alert>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
