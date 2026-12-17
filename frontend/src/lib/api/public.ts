import { apiFetch } from "@/lib/api/http";
import type { PublicUploadPage, Upload } from "@/lib/api/types";

function tokenHeaders(token: string): Record<string, string> {
  return { "X-Upload-Token": token };
}

/** Load the public checklist behind a magic-link token. */
export function getPublicUpload(token: string): Promise<PublicUploadPage> {
  return apiFetch<PublicUploadPage>("/public/upload", {
    headers: tokenHeaders(token),
  });
}

/** Upload one file to a checklist item via a magic-link token. */
export function uploadPublicFile(
  token: string,
  itemId: string,
  file: File,
  uploaderName?: string,
): Promise<Upload> {
  const formData = new FormData();
  formData.append("file", file);
  const trimmedName = uploaderName?.trim();
  if (trimmedName) {
    formData.append("uploader_name", trimmedName);
  }

  return apiFetch<Upload>(
    `/public/upload/items/${encodeURIComponent(itemId)}/uploads`,
    { method: "POST", formData, headers: tokenHeaders(token) },
  );
}
