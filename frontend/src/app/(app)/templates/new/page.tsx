import type { Metadata } from "next";
import { TemplateCreateView } from "@/components/templates/template-create-view";

export const metadata: Metadata = {
  title: "New template",
};

export default function NewTemplatePage() {
  return <TemplateCreateView />;
}
