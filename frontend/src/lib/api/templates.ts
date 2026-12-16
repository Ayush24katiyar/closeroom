import { apiFetch } from "./http";
import type { Template, TemplateItemInput, TemplateList } from "./types";

export interface ListTemplatesParams {
  include_archived?: boolean;
  limit?: number;
  offset?: number;
}

export interface TemplateCreateInput {
  name: string;
  description?: string | null;
  items: TemplateItemInput[];
}

export interface TemplateUpdateInput {
  name?: string;
  description?: string | null;
  items?: TemplateItemInput[];
}

export function listTemplates(
  params: ListTemplatesParams = {},
): Promise<TemplateList> {
  return apiFetch<TemplateList>("/templates", {
    query: {
      include_archived: params.include_archived,
      limit: params.limit,
      offset: params.offset,
    },
  });
}

export function getTemplate(id: string): Promise<Template> {
  return apiFetch<Template>(`/templates/${encodeURIComponent(id)}`);
}

export function createTemplate(input: TemplateCreateInput): Promise<Template> {
  return apiFetch<Template>("/templates", { method: "POST", body: input });
}

export function updateTemplate(
  id: string,
  input: TemplateUpdateInput,
): Promise<Template> {
  return apiFetch<Template>(`/templates/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export function archiveTemplate(id: string): Promise<Template> {
  return apiFetch<Template>(`/templates/${encodeURIComponent(id)}/archive`, {
    method: "POST",
  });
}

export function restoreTemplate(id: string): Promise<Template> {
  return apiFetch<Template>(`/templates/${encodeURIComponent(id)}/restore`, {
    method: "POST",
  });
}

export async function deleteTemplate(id: string): Promise<void> {
  await apiFetch<void>(`/templates/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
