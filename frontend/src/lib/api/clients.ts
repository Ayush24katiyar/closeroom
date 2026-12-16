import { apiFetch } from "./http";
import type { Client, ClientList, ClientStatus } from "./types";

export interface ListClientsParams {
  status?: ClientStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface ClientCreateInput {
  name: string;
  contact_name?: string | null;
  contact_email?: string | null;
  notes?: string | null;
}

export interface ClientUpdateInput {
  name?: string;
  contact_name?: string | null;
  contact_email?: string | null;
  notes?: string | null;
  status?: ClientStatus;
}

export function listClients(
  params: ListClientsParams = {},
): Promise<ClientList> {
  return apiFetch<ClientList>("/clients", {
    query: {
      status: params.status,
      search: params.search,
      limit: params.limit,
      offset: params.offset,
    },
  });
}

export function getClient(id: string): Promise<Client> {
  return apiFetch<Client>(`/clients/${encodeURIComponent(id)}`);
}

export function createClient(input: ClientCreateInput): Promise<Client> {
  return apiFetch<Client>("/clients", { method: "POST", body: input });
}

export function updateClient(
  id: string,
  input: ClientUpdateInput,
): Promise<Client> {
  return apiFetch<Client>(`/clients/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export async function deleteClient(id: string): Promise<void> {
  await apiFetch<void>(`/clients/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
