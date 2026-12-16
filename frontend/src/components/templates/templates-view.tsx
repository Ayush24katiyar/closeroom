"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconPlus, IconTemplates, IconTrash } from "@/components/ui/icons";
import { Label } from "@/components/ui/label";
import { LoadingPanel } from "@/components/ui/loading-panel";
import { PageHeader } from "@/components/ui/page-header";
import { Spinner } from "@/components/ui/spinner";
import { StatusLabel } from "@/components/ui/status";
import {
  Table,
  TableContainer,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui/table";
import { ApiError, errorMessage } from "@/lib/api/http";
import {
  archiveTemplate,
  deleteTemplate,
  listTemplates,
  restoreTemplate,
} from "@/lib/api/templates";
import type { Template } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";

export function TemplatesView() {
  const router = useRouter();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busy, setBusy] = useState<{
    id: string;
    action: "archive" | "delete";
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await listTemplates({ include_archived: includeArchived });
        if (cancelled) return;
        setTemplates(data.items);
        setTotal(data.total);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [includeArchived, refreshKey, router]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  async function handleToggleArchive(template: Template) {
    if (busy) return;
    setActionError(null);
    setBusy({ id: template.id, action: "archive" });
    try {
      if (template.is_archived) {
        await restoreTemplate(template.id);
      } else {
        await archiveTemplate(template.id);
      }
      refresh();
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

  async function handleDelete(id: string) {
    if (busy) return;
    setActionError(null);
    setBusy({ id, action: "delete" });
    try {
      await deleteTemplate(id);
      setConfirmDeleteId(null);
      refresh();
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Checklist templates"
        description="Reusable checklists for the documents you collect. Start a document request from a template to copy its items."
        actions={
          <>
            <Label
              htmlFor="show-archived-templates"
              className="cursor-pointer"
            >
              <input
                id="show-archived-templates"
                type="checkbox"
                checked={includeArchived}
                onChange={(event) => setIncludeArchived(event.target.checked)}
                className="h-4 w-4 rounded border-ink-300 accent-brand-600"
              />
              Show archived
            </Label>
            <Link
              href="/templates/new"
              className={buttonStyles({ variant: "primary", size: "md" })}
            >
              <IconPlus className="h-4 w-4" />
              New template
            </Link>
          </>
        }
      />

      {actionError ? (
        <Alert tone="danger" title="Action failed">
          {actionError}
        </Alert>
      ) : null}

      {error ? (
        <Alert tone="danger" title="Could not load templates">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button type="button" variant="outline" size="sm" onClick={refresh}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : loading && templates.length === 0 ? (
        <LoadingPanel label="Loading templates" />
      ) : templates.length === 0 ? (
        <div className="rounded-lg border border-ink-200 bg-surface">
          <EmptyState
            icon={<IconTemplates />}
            title={
              includeArchived ? "No templates yet" : "No active templates"
            }
            description={
              includeArchived
                ? "Create a reusable checklist to speed up your document requests."
                : "Create a new template or show archived templates to restore one."
            }
            action={
              <Link
                href="/templates/new"
                className={buttonStyles({ variant: "primary", size: "md" })}
              >
                <IconPlus className="h-4 w-4" />
                New template
              </Link>
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-600">
            <span className="tabular-nums">
              Showing {templates.length} of {total}{" "}
              {total === 1 ? "template" : "templates"}
            </span>
            {loading ? (
              <Spinner
                size="sm"
                label="Refreshing templates"
                className="text-brand-600"
              />
            ) : null}
          </div>
          <TableContainer aria-busy={loading || undefined}>
            <Table>
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH>Items</TH>
                  <TH>Status</TH>
                  <TH>Updated</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {templates.map((template) => (
                  <Fragment key={template.id}>
                    <TR>
                      <TD>
                        <Link
                          href={`/templates/${template.id}`}
                          className="font-medium text-ink-950 transition-colors duration-150 hover:text-brand-700 hover:underline"
                        >
                          {template.name}
                        </Link>
                        {template.description ? (
                          <p className="mt-0.5 max-w-md text-xs text-ink-600">
                            {template.description}
                          </p>
                        ) : null}
                      </TD>
                      <TD>
                        <span className="tabular-nums text-ink-700">
                          {template.items.length}{" "}
                          {template.items.length === 1 ? "item" : "items"}
                        </span>
                      </TD>
                      <TD>
                        {template.is_archived ? (
                          <StatusLabel tone="neutral">Archived</StatusLabel>
                        ) : (
                          <StatusLabel tone="success">Active</StatusLabel>
                        )}
                      </TD>
                      <TD>
                        <span className="font-mono text-xs tabular-nums text-ink-600">
                          {formatDate(template.updated_at)}
                        </span>
                      </TD>
                      <TD>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Link
                            href={`/templates/${template.id}`}
                            className={buttonStyles({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            Edit
                          </Link>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleArchive(template)}
                            loading={
                              busy?.id === template.id &&
                              busy.action === "archive"
                            }
                            disabled={busy !== null}
                          >
                            {template.is_archived ? "Restore" : "Archive"}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-danger hover:bg-danger-soft hover:text-danger"
                            onClick={() => setConfirmDeleteId(template.id)}
                            disabled={
                              busy !== null || confirmDeleteId === template.id
                            }
                          >
                            <IconTrash className="h-4 w-4" />
                            Delete
                          </Button>
                        </div>
                      </TD>
                    </TR>
                    {confirmDeleteId === template.id ? (
                      <TR>
                        <TD colSpan={5} className="bg-surface">
                          <Alert tone="warning" title="Delete this template?">
                            <div className="space-y-3">
                              <p>
                                Requests created from it keep their own copied
                                items. This cannot be undone.
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  onClick={() => handleDelete(template.id)}
                                  loading={
                                    busy?.id === template.id &&
                                    busy.action === "delete"
                                  }
                                  disabled={busy !== null}
                                >
                                  Delete template
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setConfirmDeleteId(null)}
                                  disabled={
                                    busy?.id === template.id &&
                                    busy.action === "delete"
                                  }
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          </Alert>
                        </TD>
                      </TR>
                    ) : null}
                  </Fragment>
                ))}
              </TBody>
            </Table>
          </TableContainer>
        </div>
      )}
    </div>
  );
}
