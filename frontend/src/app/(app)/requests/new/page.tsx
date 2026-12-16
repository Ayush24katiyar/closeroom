import type { Metadata } from "next";
import { RequestCreateView } from "@/components/requests/request-create-view";

export const metadata: Metadata = {
  title: "New request",
};

export default function NewRequestPage() {
  return <RequestCreateView />;
}
