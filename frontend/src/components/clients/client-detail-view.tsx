"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ClientForm } from "@/components/clients/client-form";
import type { ClientFormValues } from "@/components/clients/client-form";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { DescriptionList } from "@/components/ui/description-list";
import { IconTrash } from "@/components/ui/icons";
import { LoadingPanel } from "@/components/ui/loading-panel";
import { PageHeader } from "@/components/ui/page-header";
import { StatusLabel } from "@/components/ui/status";
import { deleteClient, getClient, updateClient } from "@/lib/api/clients";
import { ApiError, errorMessage } from "@/lib/api/http";
import type { Client } from "@/lib/api/types";
import { formatDateTime } from "@/lib/utils";

export function ClientDetailView() {
  const params = useParams<{ id: string }>();
  return <ClientDetail key={params.id} clientId={params.id} />;
}

function ClientDetail({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"status" | "delete" | null>(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await getClient(clientId);
        if (cancelled) return;
        setClient(data);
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
  }, [clientId, reloadKey, router]);

  async function handleSave(values: ClientFormValues) {
    if (!client) return;
    setActionError(null);
    setNotice(null);
    try {
      const updated = await updateClient(client.id, values);
      setClient(updated);
      setEditing(false);
      setNotice("Client saved.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      throw err;
    }
  }

  async function handleToggleStatus() {
    if (!client || busyAction) return;
    const nextStatus = client.status === "active" ? "archived" : "active";
    setActionError(null);
    setNotice(null);
    setBusyAction("status");
    try {
      const updated = await updateClient(client.id, { status: nextStatus });
      setClient(updated);
      setNotice(
        nextStatus === "archived"
          ? "Client archived."
          : "Client restored to active.",
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setActionError(errorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDelete() {
    if (!client || busyAction) return;
    setActionError(null);
    setNotice(null);
    setBusyAction("delete");
    try {
      await deleteClient(client.id);
      router.push("/clients");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setConfirmDelete(false);
      setActionError(errorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }

  if (!client) {
    return (
      <div className="space-y-6">
        <BackLink href="/clients">Back to clients</BackLink>
        {loading ? (
          <LoadingPanel label="Loading client" />
        ) : (
          <Alert tone="danger" title="Could not load this client">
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

  const isActive = client.status === "active";

  return (
    <div className="space-y-6">
      <PageHeader
        title={client.name}
        backHref="/clients"
        backLabel="Back to clients"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusLabel tone={isActive ? "success" : "neutral"}>
              {isActive ? "Active" : "Archived"}
            </StatusLabel>
            <span className="font-mono text-xs text-ink-500 tabular-nums">
              Created {formatDateTime(client.created_at)}
            </span>
            <span className="font-mono text-xs text-ink-500 tabular-nums">
              Updated {formatDateTime(client.updated_at)}
            </span>
            <Link
              href={`/requests?client_id=${encodeURIComponent(client.id)}`}
              className="text-[13px] font-medium text-brand-700 transition-colors duration-150 hover:text-brand-800 hover:underline"
            >
              View requests for this client
            </Link>
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditing((open) => !open)}
              disabled={busyAction !== null}
              aria-expanded={editing}
            >
              {editing ? "Close form" : "Edit"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleStatus}
              loading={busyAction === "status"}
              disabled={busyAction !== null}
            >
              {isActive ? "Archive client" : "Restore client"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-danger hover:bg-danger-soft hover:text-danger"
              onClick={() => setConfirmDelete(true)}
              disabled={busyAction !== null || confirmDelete}
            >
              <IconTrash className="h-4 w-4" />
              Delete client
            </Button>
          </div>
        }
      />

      {actionError ? (
        <Alert tone="danger" title="Action failed">
          {actionError}
        </Alert>
      ) : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      {confirmDelete ? (
        <Alert tone="warning" title="Delete this client?">
          <div className="space-y-3">
            <p>
              Archiving hides the client from active work while keeping their
              history. Clients with document requests cannot be deleted —
              archive them instead.
            </p>
            <p>
              This permanently deletes the client record. It cannot be undone.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="danger"
                onClick={handleDelete}
                loading={busyAction === "delete"}
                disabled={busyAction !== null}
              >
                Yes, delete client
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDelete(false)}
                disabled={busyAction === "delete"}
              >
                Cancel
              </Button>
            </div>
          </div>
        </Alert>
      ) : null}

      {editing ? (
        <section className="rounded-lg border border-ink-200 bg-surface">
          <div className="border-b border-ink-100 px-4 py-3 sm:px-5">
            <h2 className="text-base font-semibold tracking-tight text-ink-950">
              Client details
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-600">
              Update contact information and internal notes for this client.
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <ClientForm
              key={client.id}
              initialValues={{
                name: client.name,
                contact_name: client.contact_name,
                contact_email: client.contact_email,
                notes: client.notes,
              }}
              submitLabel="Save changes"
              onSubmit={handleSave}
              onCancel={() => setEditing(false)}
            />
          </div>
        </section>
      ) : (
        <section className="rounded-lg border border-ink-200 bg-surface">
          <div className="border-b border-ink-100 px-4 py-3 sm:px-5">
            <h2 className="text-base font-semibold tracking-tight text-ink-950">
              Client details
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-600">
              Contact information and internal notes for this client.
            </p>
          </div>
          <div className="space-y-5 p-4 sm:p-5">
            <DescriptionList
              columns={3}
              items={[
                {
                  label: "Contact name",
                  value: client.contact_name ?? "—",
                },
                {
                  label: "Contact email",
                  value: client.contact_email ?? "—",
                  mono: true,
                },
                {
                  label: "Status",
                  value: (
                    <StatusLabel tone={isActive ? "success" : "neutral"}>
                      {isActive ? "Active" : "Archived"}
                    </StatusLabel>
                  ),
                },
                {
                  label: "Created",
                  value: formatDateTime(client.created_at),
                  mono: true,
                },
                {
                  label: "Updated",
                  value: formatDateTime(client.updated_at),
                  mono: true,
                },
              ]}
            />
            <div className="border-t border-ink-100 pt-4">
              <h3 className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
                Notes
              </h3>
              {client.notes ? (
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-ink-900">
                  {client.notes}
                </p>
              ) : (
                <p className="mt-2 text-sm text-ink-500">No notes</p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
