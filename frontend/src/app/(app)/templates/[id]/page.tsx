import type { Metadata } from "next";
import { TemplateEditView } from "@/components/templates/template-edit-view";

export const metadata: Metadata = {
  title: "Edit template",
};

export default function EditTemplatePage() {
  return <TemplateEditView />;
}
