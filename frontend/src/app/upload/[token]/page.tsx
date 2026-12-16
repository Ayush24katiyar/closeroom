import type { Metadata } from "next";
import { UploadPortal } from "@/components/upload/upload-portal";

export const metadata: Metadata = {
  title: "Upload documents",
};

export default function UploadTokenPage() {
  return <UploadPortal />;
}
