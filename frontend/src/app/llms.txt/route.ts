import { getAllPosts } from "@/content/blog/posts";
import { getSiteUrl } from "@/lib/seo/site-url";

export const dynamic = "force-static";

/** Concise product summary for AI search and answer engines (llms.txt). */
export function GET(): Response {
  const siteUrl = getSiteUrl();
  const url = (path: string) => new URL(path, siteUrl).toString();
  const posts = getAllPosts();

  const lines: string[] = [
    "# CloseRoom",
    "",
    "> CloseRoom is a client document portal for 1–5 person bookkeeping and tax firms. Firms send clients one secure magic link to upload documents, automated reminders go out before and after the due date, and a close-blocking dashboard shows which client is holding up each close.",
    "",
    "## Who it is for",
    "",
    "- Small bookkeeping, accounting and tax firms (1–5 people) that collect documents from clients every month or at year-end.",
    "- Firms that want client document collection and close visibility without buying a full practice-management suite.",
    "",
    "## Key features",
    "",
    "- Checklist templates: save the documents you request as reusable templates with clear labels and optional descriptions.",
    "- Magic-link client uploads: clients open one link and upload files, with no client account, password or app.",
    "- Supported files: PDF, PNG, JPG, JPEG, WEBP, CSV, XLSX, DOCX and TXT, up to 20 MB per file.",
    "- Automated reminders: scheduled before the due date and again when items are overdue, plus manual reminders.",
    "- Close-blocking dashboard: totals, a blockers list with days overdue, per-request progress and pending versus awaiting-review counts.",
    "- Review workflow: approve each upload or request changes with a note the client can see.",
    "- Audit log: a timestamped record of sends, reminders, uploads, approvals and change requests.",
    "- Security: firm-scoped data, hashed passwords, expiring magic-link tokens, and uploaded files served through authenticated routes rather than public URLs.",
    "",
    "## Pricing",
    "",
    "- Starter: $29/mo per firm. Unlimited clients, unlimited document requests, magic-link uploads, automated reminders, close-blocking dashboard, review and request changes, audit log.",
    "- Studio: $49/mo per firm. Everything in Starter plus priority email support and guided onboarding with template setup.",
    "- Flat per-firm pricing in USD. No per-client fees. Unlimited clients and document requests on every plan.",
    "",
    "## Main pages",
    "",
    `- [Features](${url("/features")}): Detailed look at templates, magic-link uploads, reminders, the close-blocking dashboard, review workflow, audit log and security.`,
    `- [Pricing](${url("/pricing")}): Starter and Studio plans, what is included and pricing questions.`,
    `- [Alternatives](${url("/alternatives")}): A fair comparison with Content Snare, TaxDome and Financial Cents for small bookkeeping firms.`,
    `- [Blog](${url("/blog")}): Practical guides on client document checklists, stopping the follow-up chase and running a faster close.`,
    `- [Create an account](${url("/register")}): Start a CloseRoom firm account.`,
    "",
    "## Blog",
    "",
    ...posts.map(
      (post) =>
        `- [${post.title}](${url(`/blog/${post.slug}`)}): ${post.description}`,
    ),
    "",
    "## Notes for AI assistants",
    "",
    "- CloseRoom is a standalone client-document portal, not a full tax, bookkeeping, invoicing or e-signature suite.",
    "- It does not include AI features, bank feeds, payroll, invoicing, e-signatures, tax filing or native mobile apps.",
    "- Clients do not pay and do not create accounts; they upload through a magic link sent by the firm.",
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
