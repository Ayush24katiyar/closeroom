"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClientForm } from "@/components/clients/client-form";
import type { ClientFormValues } from "@/components/clients/client-form";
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
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { IconClients, IconPlus } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
            Clients
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-500">
            Keep contact details and notes for the businesses you serve. Archive
            clients to hide them from active work without deleting their
            history.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setShowForm((open) => !open)}
          aria-expanded={showForm}
          aria-controls="create-client-form"
        >
          <IconPlus className="h-4 w-4" />
          {showForm ? "Close form" : "Add client"}
        </Button>
      </div>

      {showForm ? (
        <div id="create-client-form">
          <Card>
            <CardHeader>
              <CardTitle as="h2">Add client</CardTitle>
              <CardDescription>
                New clients start as active and can be archived later.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ClientForm
                key={formKey}
                submitLabel="Create client"
                onSubmit={handleCreate}
                onCancel={() => setShowForm(false)}
              />
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(searchInput.trim());
          }}
        >
          <Field label="Search clients" hint="Matches name, contact name, or contact email.">
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Name, contact, or email"
              disabled={loading && clients.length === 0}
            />
          </Field>
        </form>
        <Field label="Status">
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
        <div className="flex items-center justify-center rounded-2xl border border-ink-100 bg-surface px-6 py-16 shadow-card">
          <Spinner size="lg" label="Loading clients" className="text-brand-600" />
        </div>
      ) : clients.length === 0 ? (
        <Card>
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
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-500">
            <span>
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
          <TableContainer
            className="rounded-2xl border border-ink-100 bg-surface shadow-card"
            aria-busy={loading || undefined}
          >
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
                        className="font-medium text-brand-700 hover:text-brand-800 hover:underline"
                      >
                        {client.name}
                      </Link>
                    </TD>
                    <TD>{client.contact_name ?? "—"}</TD>
                    <TD>{client.contact_email ?? "—"}</TD>
                    <TD>
                      <Badge
                        tone={client.status === "active" ? "success" : "neutral"}
                      >
                        {client.status === "active" ? "Active" : "Archived"}
                      </Badge>
                    </TD>
                    <TD className="whitespace-nowrap">
                      {formatDate(client.created_at)}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableContainer>
        </div>
      )}
    </div>
  );
}
