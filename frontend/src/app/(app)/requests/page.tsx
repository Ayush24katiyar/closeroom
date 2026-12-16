import type { Metadata } from "next";
import { Suspense } from "react";
import { RequestsView } from "@/components/requests/requests-view";
import { Spinner } from "@/components/ui/spinner";

export const metadata: Metadata = {
  title: "Requests",
};

export default function RequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-16 text-ink-500">
          <Spinner size="lg" label="Loading requests" />
        </div>
      }
    >
      <RequestsView />
    </Suspense>
  );
}
