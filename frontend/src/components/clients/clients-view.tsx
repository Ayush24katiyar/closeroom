"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClientForm } from "@/components/clients/client-form";
import type { ClientFormValues } from "@/components/clients/client-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { IconClients, IconPlus } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { LoadingPanel } from "@/components/ui/loading-panel";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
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
import { createClient, listClients } from "@/lib/api/clients";
import { ApiError, errorMessage } from "@/lib/api/http";
import type { Client, ClientStatus } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";

type StatusFilter = "all" | ClientStatus;

export function ClientsView() {
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showForm, setShowForm] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await listClients({
          status: statusFilter === "all" ? undefined : statusFilter,
          search: search || undefined,
        });
        if (cancelled) return;
        setClients(data.items);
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
  }, [statusFilter, search, refreshKey, router]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  async function handleCreate(values: ClientFormValues) {
    try {
      await createClient(values);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      throw err;
    }
    setShowForm(false);
    setFormKey((key) => key + 1);
    refresh();
  }

  const hasFilters = Boolean(search || statusFilter !== "all");
  const showCount = !error && (clients.length > 0 || !loading);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        description="Keep contact details and notes for the businesses you serve. Archive clients to hide them from active work without deleting their history."
        actions={
          <Button
            type="button"
            onClick={() => setShowForm((open) => !open)}
            aria-expanded={showForm}
            aria-controls="create-client-form"
          >
            <IconPlus className="h-4 w-4" />
            {showForm ? "Close form" : "Add client"}
          </Button>
        }
      />

      {showForm ? (
        <div
          id="create-client-form"
          className="rounded-lg border border-ink-200 bg-surface"
        >
          <div className="border-b border-ink-100 px-4 py-3 sm:px-5">
            <h2 className="text-base font-semibold tracking-tight text-ink-950">
              Add client
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-600">
              New clients start as active and can be archived later.
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <ClientForm
              key={formKey}
              submitLabel="Create client"
              onSubmit={handleCreate}
              onCancel={() => setShowForm(false)}
            />
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3 border-b border-ink-200 pb-4">
        <form
          role="search"
          className="w-full max-w-sm"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(searchInput.trim());
          }}
        >
          <Field label="Search clients">
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Name, contact, or email"
              disabled={loading && clients.length === 0}
            />
          </Field>
        </form>
        <Field label="Status" className="w-44">
          <Select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as StatusFilter)
            }
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </Select>
        </Field>
        {showCount ? (
          <div className="ml-auto flex items-center gap-3 pb-2 text-[13px] text-ink-500">
            <span className="tabular-nums">
              Showing {clients.length} of {total}{" "}
              {total === 1 ? "client" : "clients"}
            </span>
            {loading ? (
              <Spinner
                size="sm"
                label="Refreshing clients"
                className="text-brand-600"
              />
            ) : null}
          </div>
        ) : null}
      </div>

      {error ? (
        <Alert tone="danger" title="Could not load clients">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button type="button" variant="outline" size="sm" onClick={refresh}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : loading && clients.length === 0 ? (
        <LoadingPanel label="Loading clients" />
      ) : clients.length === 0 ? (
        <div className="rounded-lg border border-ink-200 bg-surface">
          <EmptyState
            icon={<IconClients />}
            title={hasFilters ? "No clients match your filters" : "No clients yet"}
            description={
              hasFilters
                ? "Try a different search term or status filter."
                : "Add your first client to start creating document requests."
            }
            action={
              hasFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    setStatusFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              ) : (
                <Button type="button" onClick={() => setShowForm(true)}>
                  <IconPlus className="h-4 w-4" />
                  Add client
                </Button>
              )
            }
          />
        </div>
      ) : (
        <TableContainer aria-busy={loading || undefined}>
          <Table>
            <THead>
              <TR>
                <TH>Client</TH>
                <TH>Contact name</TH>
                <TH>Contact email</TH>
                <TH>Status</TH>
                <TH>Created</TH>
              </TR>
            </THead>
            <TBody>
              {clients.map((client) => (
                <TR key={client.id}>
                  <TD>
                    <Link
                      href={`/clients/${client.id}`}
                      className="font-medium text-ink-950 transition-colors duration-150 hover:text-brand-700 hover:underline"
                    >
                      {client.name}
                    </Link>
                  </TD>
                  <TD>{client.contact_name ?? "—"}</TD>
                  <TD className="font-mono text-[13px] text-ink-700">
                    {client.contact_email ?? "—"}
                  </TD>
                  <TD>
                    <StatusLabel
                      tone={client.status === "active" ? "success" : "neutral"}
                    >
                      {client.status === "active" ? "Active" : "Archived"}
                    </StatusLabel>
                  </TD>
                  <TD className="font-mono text-[13px] whitespace-nowrap text-ink-600 tabular-nums">
                    {formatDate(client.created_at)}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </TableContainer>
      )}
    </div>
  );
}
