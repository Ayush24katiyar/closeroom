"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ClientForm } from "@/components/clients/client-form";
import type { ClientFormValues } from "@/components/clients/client-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { IconTrash } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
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
        <Link
          href="/clients"
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline"
        >
          ← Back to clients
        </Link>
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-ink-100 bg-surface px-6 py-16 shadow-card">
            <Spinner
              size="lg"
              label="Loading client"
              className="text-brand-600"
            />
          </div>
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
      <div className="space-y-3">
        <Link
          href="/clients"
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline"
        >
          ← Back to clients
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
                {client.name}
              </h1>
              <Badge tone={isActive ? "success" : "neutral"}>
                {isActive ? "Active" : "Archived"}
              </Badge>
            </div>
            <p className="text-sm text-ink-500">
              Created {formatDateTime(client.created_at)} · Updated{" "}
              {formatDateTime(client.updated_at)}
            </p>
          </div>
          <Link
            href={`/requests?client_id=${encodeURIComponent(client.id)}`}
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            View requests for this client
          </Link>
        </div>
      </div>

      {actionError ? (
        <Alert tone="danger" title="Action failed">
          {actionError}
        </Alert>
      ) : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle as="h2">Client details</CardTitle>
          <CardDescription>
            Update contact information and internal notes for this client.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Archive or delete</CardTitle>
          <CardDescription>
            Archiving hides the client from active work while keeping their
            history. Clients with document requests cannot be deleted — archive
            them instead.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleToggleStatus}
              loading={busyAction === "status"}
              disabled={busyAction !== null}
            >
              {isActive ? "Archive client" : "Restore client"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="text-danger hover:bg-danger-soft hover:text-danger"
              onClick={() => setConfirmDelete(true)}
              disabled={busyAction !== null || confirmDelete}
            >
              <IconTrash className="h-4 w-4" />
              Delete client
            </Button>
          </div>

          {confirmDelete ? (
            <Alert tone="warning" title="Delete this client?">
              <div className="space-y-3">
                <p>
                  This permanently deletes the client record. It cannot be
                  undone.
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
        </CardContent>
      </Card>
    </div>
  );
}
