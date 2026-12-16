import type { Metadata } from "next";
import { RequestDetailView } from "@/components/requests/request-detail-view";

export const metadata: Metadata = {
  title: "Request",
};

export default function RequestDetailPage() {
  return <RequestDetailView />;
}
