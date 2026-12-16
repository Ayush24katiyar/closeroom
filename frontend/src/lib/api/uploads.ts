import { API_BASE, apiFetch } from "@/lib/api/http";

export function uploadDownloadUrl(uploadId: string): string {
  return `${API_BASE}/uploads/${encodeURIComponent(uploadId)}/download`;
}

export function deleteUpload(uploadId: string): Promise<void> {
  return apiFetch<void>(`/uploads/${encodeURIComponent(uploadId)}`, {
    method: "DELETE",
  });
}
