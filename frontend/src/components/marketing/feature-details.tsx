import { IconCheck } from "@/components/ui/icons";

interface FeatureDetail {
  id: string;
  eyebrow: string;
  title: string;
  paragraphs: string[];
  points: string[];
}

const details: FeatureDetail[] = [
  {
    id: "templates",
    eyebrow: "01 · Checklist templates",
    title: "Checklist templates that match how your firm works",
    paragraphs: [
      "Every firm has a standard list of documents it asks for each month or year-end. Save yours as a template — bank statements, payroll reports, sales summaries, receipts, loan statements — instead of retyping it for every client.",
      "When you create a request, apply the template and adjust anything that doesn’t fit that client or engagement.",
    ],
    points: [
      "Build templates from your own list of requested documents.",
      "Give each item a clear label, an optional description and a required flag.",
      "Edit a template whenever your process changes — no rebuilding from scratch each month.",
      "Reuse the same checklist across as many clients as you like.",
    ],
  },
  {
    id: "magic-links",
    eyebrow: "02 · Client uploads",
    title: "Magic-link uploads, with no client login",
    paragraphs: [
      "Clients don’t need another password. Each request has a secure magic link they can open on a phone, tablet or desktop. They see exactly what’s being asked for, upload files to each item, and you see it arrive.",
      "There’s no app to install and no account to create, which removes the two most common reasons a client puts your request off.",
    ],
    points: [
      "No client account, password or app — the link is the access.",
      "Links are scoped to one request and expire.",
      "Accepts PDF, PNG, JPG, JPEG, WEBP, CSV, XLSX, DOCX and TXT files, up to 20 MB per file.",
      "Uploaded files are never public: they’re served through authenticated, firm-scoped access.",
    ],
  },
  {
    id: "reminders",
    eyebrow: "03 · Automated reminders",
    title: "Reminders that go out before — and after — the due date",
    paragraphs: [
      "Follow-up shouldn’t depend on you remembering. CloseRoom schedules reminders before the due date and sends another when items are still outstanding after it passes. When you want a nudge on your own timing, send a manual reminder from the request.",
      "Because reminders are tracked against the request, routine follow-up stops depending on your memory.",
    ],
    points: [
      "A scheduled reminder before the due date.",
      "An overdue reminder when items are still outstanding after the due date.",
      "A manual reminder whenever a client needs a personal nudge.",
      "The due date is yours to set when you send the request.",
    ],
  },
  {
    id: "dashboard",
    eyebrow: "04 · Close-blocking dashboard",
    title: "See which clients are blocking close",
    paragraphs: [
      "The dashboard opens with the numbers that matter: how many requests are open and overdue, how many items are still with clients and how many are waiting for your review.",
      "Below that, a blockers list shows each client holding up close, what they still owe, how many days overdue the request is and how far along it is.",
    ],
    points: [
      "Totals for open and overdue requests, pending items and items awaiting review.",
      "A blockers list with days overdue and per-request completion.",
      "Progress counts for pending, uploaded, approved and changes-requested items.",
      "A clear view of active clients alongside the close work that needs attention.",
    ],
  },
  {
    id: "review",
    eyebrow: "05 · Review workflow",
    title: "Approve uploads or request changes — with a note",
    paragraphs: [
      "Collection doesn’t end when a file lands. Someone still has to look at it. Open the upload and either approve the item or request changes with a note explaining what’s wrong — a blurry photo, the wrong month, a missing page.",
      "The client sees your note on the request and can upload a replacement to the same item. Nothing is marked complete just because a file exists.",
    ],
    points: [
      "Approve an item once you’ve checked the file.",
      "Request changes with a note that tells the client exactly what to fix.",
      "Clients upload corrected files to the same checklist item.",
      "Progress and the dashboard update as items move to approved.",
    ],
  },
  {
    id: "audit-log",
    eyebrow: "06 · Audit log",
    title: "A timestamped record of what actually happened",
    paragraphs: [
      "When a client says “I sent that weeks ago” or a colleague asks why a close slipped, memory isn’t enough. The audit log records each meaningful action against your firm’s clients and requests — who did it and when.",
    ],
    points: [
      "Requests sent and reminders sent.",
      "Client uploads and approvals.",
      "Change requests with the note left for the client.",
      "The actor — you, your client or the system — and a timestamp on every entry.",
    ],
  },
  {
    id: "security",
    eyebrow: "07 · Security & tenancy",
    title: "Your clients’ documents stay private and firm-scoped",
    paragraphs: [
      "CloseRoom handles bank statements, payroll records and tax documents, so access is kept tight by default. Everything belongs to your firm’s account: clients, requests, uploads and audit entries are scoped to the firm that created them.",
    ],
    points: [
      "Firm-scoped data: one firm can’t see another firm’s clients, requests or files.",
      "Passwords are hashed, and sessions use httpOnly cookies.",
      "Magic-link tokens expire and only expose the request they were issued for.",
      "Uploaded files are stored privately and served through authenticated routes, never through public URLs.",
    ],
  },
];

export function FeatureDetails() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6">
      {details.map((detail) => (
        <section
          key={detail.id}
          id={detail.id}
          aria-labelledby={`${detail.id}-heading`}
          className="grid gap-5 border-t border-ink-200 py-12 sm:py-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16"
        >
          <div>
            <p className="font-mono text-xs text-ink-500 tabular-nums">
              {detail.eyebrow}
            </p>
            <h2
              id={`${detail.id}-heading`}
              className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-3xl"
            >
              {detail.title}
            </h2>
          </div>

          <div>
            <div className="space-y-4 text-base leading-relaxed text-ink-600">
              {detail.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <ul className="mt-6 divide-y divide-ink-100 border-y border-ink-100">
              {detail.points.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 py-2.5 text-sm leading-relaxed text-ink-700"
                >
                  <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
}
