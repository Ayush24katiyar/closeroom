/**
 * Marketing blog content. Posts are server-rendered from this file only — no
 * database, no CMS. Inline links use `[label](/path)` or `[label](https://…)`
 * inside paragraph, bullet, numbered and callout strings; the article renderer
 * turns them into real anchors.
 */

export interface BlogSection {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
  numbered?: string[];
  callout?: string;
}

export interface BlogFaq {
  question: string;
  answer: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  excerpt: string;
  /** YYYY-MM-DD */
  publishedAt: string;
  /** YYYY-MM-DD */
  updatedAt?: string;
  author: "CloseRoom Team";
  readingTime: string;
  category: string;
  sections: BlogSection[];
  faqs?: BlogFaq[];
  /** Slugs of related posts. */
  related?: string[];
}

/** Sorted newest first. */
export const blogPosts: BlogPost[] = [
  {
    slug: "close-blocking-dashboard",
    title: "What 'blocking close' means for a bookkeeping firm",
    description:
      "A blocking close is any client whose books can’t be finished yet. How to spot blockers, read status honestly, and run a weekly close huddle that clears them.",
    excerpt:
      "A close is blocked when you can’t finish the books yet. Here’s how to define blockers, why request-level status hides progress, and how a short weekly huddle clears them.",
    publishedAt: "2026-12-14",
    author: "CloseRoom Team",
    readingTime: "7 min read",
    category: "Close management",
    related: [
      "stop-chasing-clients-for-documents",
      "bookkeeping-client-document-checklist",
    ],
    sections: [
      {
        paragraphs: [
          "Ask a bookkeeper how close is going and you’ll usually hear “most of them are done” or “just waiting on a few things.” Those answers feel reassuring, but they don’t tell you where to spend the next hour. For that, you need to know which clients are actually blocking close — and what each one is waiting on.",
          "A close is blocked when a client’s books or report can’t be finished yet because something is missing, unclear or unapproved. Firms that name that blocker spend less time feeling busy and more time finishing work.",
        ],
      },
      {
        heading: "What counts as a blocker?",
        paragraphs: [
          "A blocker is anything that stands between today and a finished set of books for a client. Most blockers in a small firm fall into one of three buckets:",
        ],
        bullets: [
          "Missing documents — the client hasn’t sent a bank statement, payroll report, receipt or other item you asked for.",
          "Uploads waiting on your review — the file has arrived, but nobody has checked it yet. Until someone approves it, you don’t know whether it’s usable.",
          "Changes requested — the client sent something, but it was the wrong month, a blurry photo or a partial statement, and they need to send a better copy.",
        ],
      },
      {
        paragraphs: [
          "The first and third sit with the client. The second sits with your firm. That distinction matters because each needs a different action: a reminder or a phone call for client-side blockers, and a focused review block for the ones you control.",
        ],
      },
      {
        heading: "Why request-level status hides partial progress",
        paragraphs: [
          "Most document tools tell you whether a request is sent, in progress or complete. That sounds useful until you have twenty open requests and need to know which one is about to slide. A request where nine of ten documents are approved looks identical to one where nothing has arrived — both are “in progress.”",
          "Two clients can both show “in progress” on the first of the month. One owes a single receipt; the other owes four months of bank statements and a payroll summary. The first close will probably finish on time. The second is why you’re working Saturday.",
          "Item-level status fixes this. Every document in a request is pending, uploaded, approved or changes requested, and request progress is a count of where those items stand. The question stops being “which requests are open?” and becomes “which clients are holding up close, and by how much?”",
        ],
        callout:
          "A request isn’t finished when a file is uploaded. It’s finished when the right file is approved.",
      },
      {
        heading: "The three buckets worth tracking every week",
        numbered: [
          "Pending with the client. Documents you’re still waiting on, with the due date and days past due so the oldest items rise to the top.",
          "Awaiting review. Files the client has sent that nobody on your side has approved or sent back yet. A growing review queue looks like progress, but it still holds up close.",
          "Approved. Count only items someone has actually checked. Approved documents are the only ones that tell you a client is truly clear.",
        ],
      },
      {
        paragraphs: [
          "Changes-requested items belong with client-side blockers, because the ball is back in their court.",
        ],
      },
      {
        heading: "How to run a weekly close huddle",
        paragraphs: [
          "You don’t need a standing meeting and a whiteboard. A solo bookkeeper can do this with coffee on Monday morning in fifteen or twenty minutes; a small team can do it together off the same dashboard. The point is to make the same decisions in the same order every week.",
        ],
        numbered: [
          "Start with the totals. How many requests are open, how many are past due, and how many items are pending with clients versus waiting for your review? If overdue requests jumped since last week, start there.",
          "Walk the blockers list oldest first. Look at the clients with the most days overdue and the lowest completion, and read what they owe. This is where you find the close that’s drifting.",
          "Separate client-side blockers from firm-side ones. Anything waiting on review gets an owner and a slot today. Anything waiting on the client gets a decision: send a manual reminder, pick up the phone, or agree on a new date.",
          "Check what’s already arrived before you nudge anyone. A reminder for a document the client uploaded yesterday just costs you credibility.",
          "Send new requests in one batch, with the same due date, so next week isn’t chasing stragglers from five send dates.",
          "Write down what changed. New commitments, clients who moved, and the ones that will block again if nothing shifts. It gives next week’s huddle a starting point.",
        ],
      },
      {
        paragraphs: [
          "Keep one rule if you run this with a team: every blocker leaves with one owner and one next action. The huddle isn’t for reading status aloud; it’s for clearing blockers.",
        ],
      },
      {
        heading: "What to measure (and what to ignore)",
        paragraphs: [
          "You don’t need a wall of charts. A handful of measures tells you whether close is getting smoother:",
        ],
        bullets: [
          "Overdue requests and days past due — the clearest signal that a close is at risk.",
          "Pending items per blocking client — is a nudge enough, or does the client need help?",
          "Items awaiting review — the queue you can clear yourself today.",
          "Approval progress — approved items out of total items, not uploaded out of total.",
          "Review turnaround — how long an upload sits before someone approves it or requests changes.",
        ],
      },
      {
        paragraphs: [
          "Ignore the number of emails you sent. Volume of chasing isn’t a measure of effort; it’s a symptom.",
        ],
      },
      {
        heading: "Why the audit trail matters when the story changes",
        paragraphs: [
          "Every firm eventually has the conversation where a client says “I sent those weeks ago” or a colleague asks why a deadline slipped. Memory is unreliable, and email search only goes so far.",
          "An audit log records what actually happened — request sent, reminder sent, file uploaded, item approved, changes requested — with the actor and a timestamp. You can check before you push back, and handoffs are painless: when someone is out sick mid-close, the next person sees exactly where things stand.",
        ],
        callout:
          "The audit log isn’t about catching anyone. It’s about answering “what happened?” in ten seconds instead of ten minutes of searching your inbox.",
      },
      {
        heading: "How CloseRoom puts blockers first",
        paragraphs: [
          "CloseRoom is built around this way of working. The [close-blocking dashboard](/features) opens with totals for overdue requests, pending items and items awaiting review, then lists the clients blocking close with their days overdue, what they still owe and how far along their request is. Each upload can be approved or sent back with a change request and a note, and every action lands in the audit log.",
          "Because requests use checklist templates and magic-link uploads, the dashboard reflects what clients actually did. Scheduled [reminders](/features) before the due date and after it passes handle routine follow-up, so the huddle can focus on the clients who need a real conversation. You can also compare [flat plans for small firms](/pricing).",
          "To see it on your next close, [create a firm account](/register) and send your first request this week.",
        ],
      },
    ],
    faqs: [
      {
        question: "What is a blocking close?",
        answer:
          "A blocking close is a client whose books or reports can’t be finished yet because something is missing, waiting on review or needs changes. Tracking blocking closes tells you where to spend your time first.",
      },
      {
        question: "How is a close-blocking dashboard different from a task list?",
        answer:
          "A task list tracks what you plan to do. A close-blocking dashboard tracks what is stopping each close from finishing — the client, the missing items, the due date and how many days overdue — so you can see which work is actually stuck.",
      },
      {
        question: "How often should a small firm review blockers?",
        answer:
          "Weekly works well for most bookkeeping firms, with a quick check whenever a major due date is close. During the last week of a close cycle, a daily glance at overdue requests and items awaiting review can catch problems before they slip.",
      },
    ],
  },
  {
    slug: "stop-chasing-clients-for-documents",
    title: "How to stop chasing clients for documents",
    description:
      "Chasing clients for statements and receipts eats billable hours. A calmer system: batch requests, use one magic link, automate reminders and track blockers.",
    excerpt:
      "Chasing clients for documents isn’t a personality problem — it’s a process problem. Here’s a practical system for small bookkeeping firms to cut the follow-up and close on time.",
    publishedAt: "2026-12-02",
    author: "CloseRoom Team",
    readingTime: "7 min read",
    category: "Workflow",
    related: [
      "close-blocking-dashboard",
      "bookkeeping-client-document-checklist",
    ],
    sections: [
      {
        paragraphs: [
          "Every bookkeeper knows the ritual. You send a month-end document request, wait a week, send a friendly nudge, then start a fresh thread because the first got buried. The client finally replies with a photo of a statement taken at an angle — and you still need the other account.",
          "None of it is billable. The reconciliation, the review and the conversation about the numbers — that’s the work. Chasing is the unpaid admin wrapped around it, and it multiplies: twenty clients means twenty paper trails, each with its own reminders to remember.",
        ],
      },
      {
        heading: "Why chasing eats more time than it looks like",
        paragraphs: [
          "A single follow-up takes two minutes. The real cost is the interruption: you stop, find the thread, remember which account and month are missing, check whether anything arrived overnight, and re-explain the request. Then you return to your place in the work.",
          "Across a small firm, those interruptions add up to hours every close, and they push review later: documents trickle in near the deadline, so checking gets compressed into the last few days. Clients feel it too — a stream of “just checking in” emails reads like disorganisation, even when you’re on top of everything.",
        ],
        callout:
          "If the same request takes three follow-ups, change the process, not the wording of your reminder.",
      },
      {
        heading: "Batch requests instead of dribbling them out",
        paragraphs: [
          "The first fix is rhythm. Instead of asking for one thing whenever you think of it, send each client one request per close covering everything you need for that period, with a single due date.",
        ],
        bullets: [
          "One request per client, per period — the single place to check what arrived and what’s still owed.",
          "One due date, a few business days before your internal close deadline. That gap is your buffer for review and follow-up.",
          "One send day for the whole firm, so follow-up lands in a predictable window instead of trickling all month.",
        ],
      },
      {
        heading: "Replace email threads with one magic link",
        paragraphs: [
          "Email was never designed to collect documents. Attachments bounce off size limits, threads fork when someone replies to an old message, and the same file arrives three times as scan_0042.pdf. Nobody is sure which version is current.",
          "A magic link replaces the thread with one secure page for that client’s request. The client opens it on their phone or laptop, sees the full checklist with each item’s status, and uploads files straight to the matching item. No account, no password, no app to install — and they can return to the same link when they find the missing receipt in the car.",
          "For your firm, the benefits are just as direct: you see what has arrived and against which item, files are stored with the request instead of an inbox, and you’re not downloading attachments to find out someone sent the water bill. Our [features page](/features) walks through magic-link uploads and file types.",
        ],
        bullets: [
          "Clients don’t create accounts or remember passwords; the link is the access.",
          "Every upload attaches to a specific checklist item.",
          "Links are scoped to one request and expire.",
        ],
      },
      {
        heading: "Set due dates and let reminders do the follow-up",
        paragraphs: [
          "Most chasing happens because the request had no real deadline. “Whenever you get a chance” means the client will get to it after everything else. A due date turns an open favour into a small task with an end date, and most people plan around dates even when they miss them.",
          "Once a request has a due date, reminders can be automatic. CloseRoom sends reminders before the due date and again when items are still outstanding after it passes, and you can send a manual reminder when a client needs a personal nudge. Routine follow-up stops depending on your memory or your mood.",
          "The tone stays consistent too: a calm, predictable reminder listing what’s still outstanding beats a message that sounds more frustrated each week. You step in personally for the clients who need a call or a new date.",
        ],
      },
      {
        heading: "Make the checklist public and the labels boring",
        paragraphs: [
          "A request only works if the client can tell exactly what to send. Show the checklist without making them log in, and write each item in plain language with the period and account attached:",
          "“Bank info — March” tells the client almost nothing. Which account? Which format? Does a screenshot count?",
          "“March 2026 bank statement — Operating account ending 4821” answers those questions before they’re asked. If an item is still easy to get wrong, add a short description underneath — which payroll report, which card, or where to download the statement.",
        ],
        callout:
          "Specific labels cut follow-ups twice: the client sends the right file the first time, and you can tell what’s missing at a glance.",
      },
      {
        heading: "Approve or request changes in one place",
        paragraphs: [
          "Collection doesn’t end when a file arrives. Someone still has to check whether it’s the right document and whether it’s readable. If that decision lives in your head or a forwarded email, the client never learns they sent the wrong page.",
          "A simple review step fixes both sides. Open the upload and either approve it or request changes with a note. The client sees exactly what needs fixing — “page 3 is cut off, could you send the full statement?” — and re-uploads to the same item. Nothing gets marked complete just because a file exists.",
          "Items move through four states — pending, uploaded, approved and changes requested — so you always know whether the ball is with the client or with you.",
        ],
      },
      {
        heading: "Measure what’s actually blocking close",
        paragraphs: [
          "When requests live in your inbox, your picture of close comes from memory. You know it’s busy, but you can’t say which three clients are holding everything up.",
          "On Monday morning, look at who is blocking close, what they owe, and how many days overdue the request is. Then pick one action per client: approve what’s waiting, send a manual reminder, make a call, or move the due date — a ten-minute routine instead of inbox archaeology.",
          "For the full routine, read our guide to [what “blocking close” means and how to run a weekly close huddle](/blog/close-blocking-dashboard). Building your first request? The [bookkeeping client document checklist](/blog/bookkeeping-client-document-checklist) lists the items to put in your template.",
        ],
      },
      {
        heading: "Put the system to work this close",
        paragraphs: [
          "You don’t need a new personality to stop chasing. You need a repeatable system:",
        ],
        numbered: [
          "Build one standard checklist template from the documents you ask almost every client for.",
          "Send all month-end requests the same day, each with a magic link and a due date a few days before your internal deadline.",
          "Let scheduled reminders handle routine follow-up before the due date and after it passes.",
          "Review uploads as they arrive — approve them or request changes with a clear note.",
          "Check the blockers view every Monday and give each blocking client one next action.",
        ],
      },
      {
        paragraphs: [
          "That’s the workflow CloseRoom is built for, priced for a small firm: $29/mo for Starter or $49/mo for Studio, per firm, with unlimited clients and requests. No per-client fees, no AI gimmicks — just the request, the review and the close in one place.",
          "You can [see the plans and what’s included](/pricing), or [create a firm account](/register) and send your next request as a magic link. Your future self, the one not writing a fourth follow-up, will thank you.",
        ],
      },
    ],
    faqs: [
      {
        question: "How do I get clients to send documents without constantly reminding them?",
        answer:
          "Make the ask specific and automatic. Send one checklist with clear labels and a real due date, give clients a single link they can return to without creating an account, and let scheduled reminders go out before and after the due date. Save personal follow-ups for clients who need a conversation.",
      },
      {
        question: "Is email good enough for collecting client documents?",
        answer:
          "Email works for one-off requests. For recurring close work it breaks down: threads fork, attachments get lost, file names don’t say which item they belong to, and nothing tells you what’s missing without reading every message. A request link ties every upload to its item.",
      },
      {
        question: "What should my document due date be?",
        answer:
          "Set it a few business days before your internal close deadline. The buffer gives you time to review uploads, request changes for anything unclear and follow up with stragglers without the whole close sliding.",
      },
    ],
  },
  {
    slug: "bookkeeping-client-document-checklist",
    title: "The bookkeeping client document checklist (free template)",
    description:
      "What to ask clients for every month and at year-end: a bookkeeping client document checklist you can reuse as a template in your firm or client portal.",
    excerpt:
      "Most close delays start with a missing statement or a bag of receipts. Here’s a practical checklist of what to request from clients each month and at year-end — and how to turn it into a reusable template.",
    publishedAt: "2026-11-18",
    author: "CloseRoom Team",
    readingTime: "7 min read",
    category: "Templates",
    related: [
      "stop-chasing-clients-for-documents",
      "close-blocking-dashboard",
    ],
    sections: [
      {
        paragraphs: [
          "Most month-end delays don’t start with the bookkeeping. They start with a missing bank statement, a payroll report nobody exported, or a paper bag of receipts that arrives two weeks after the deadline. The work itself is rarely the bottleneck; getting the right documents from the client is.",
          "A clear checklist solves a surprising amount of that. It tells the client exactly what you need, lets you spot what’s missing without re-reading an email thread, and saves you from rebuilding the same request every month. The checklist below is the template — copy it into your own process or client portal and trim it to what each client actually owes.",
        ],
      },
      {
        heading: "1. Bank and credit card statements",
        paragraphs: [
          "Ask for the full monthly statement for every business bank account and credit card, including accounts with no activity. The statement — not a screenshot — is what lets you reconcile accurately.",
        ],
        bullets: [
          "Every operating, savings and merchant account, including ones opened since the last close.",
          "Every credit card, including cards in the owner’s name used for business purchases.",
          "All pages of the statement, as a PDF downloaded from online banking rather than a photo.",
        ],
      },
      {
        heading: "2. Sales and point-of-sale reports",
        paragraphs: [
          "Sales records are where deposits in the bank meet the revenue on the books. Ask for the summary reports your client’s systems already produce.",
        ],
        bullets: [
          "Point-of-sale end-of-day or monthly summary reports (Square, Clover, Toast and similar).",
          "Payment processor payout or settlement reports (Stripe, PayPal, Shopify Payments, Amazon).",
          "Sales tax reports filed for the period, plus any marketplace 1099-K forms.",
        ],
      },
      {
        heading: "3. Payroll reports and timesheets",
        paragraphs: [
          "If the client runs payroll, you need the provider’s reports — not the bank debit amount. The summary should show gross wages, taxes, deductions and net pay for each pay run.",
        ],
        bullets: [
          "Payroll summary reports for every pay run, plus payroll tax filings.",
          "Timesheets or job time records, only if the client bills hourly, pays overtime or does job costing.",
          "Owner compensation details: salary, distributions or draws taken during the period.",
        ],
      },
      {
        heading: "4. Loan and lease statements",
        paragraphs: [
          "Loan statements rarely change month to month, which is why they’re easy to leave off the list — and why surprises show up at year-end. Ask for the current statement for each obligation and any new agreements signed since the last close.",
        ],
        bullets: [
          "Business loans, lines of credit, equipment leases, vehicle notes and merchant advances.",
          "The statement showing beginning balance, payments, interest and ending balance.",
          "At year-end, an annual statement or payoff letter showing total interest for the year.",
        ],
      },
      {
        heading: "5. Receipts and expense documentation",
        paragraphs: [
          "Receipts arrive late and rarely complete. Make the rule concrete and keep the threshold in the template so clients know what you expect.",
        ],
        bullets: [
          "Receipts for purchases over a set dollar amount — pick the threshold and keep it consistent.",
          "Receipts for anything the client wants to deduct: travel, meals, fuel, tools, subscriptions and professional fees.",
          "Mileage logs for business vehicles, and records of expenses the owner paid personally and wants reimbursed.",
        ],
      },
      {
        heading: "6. Invoices, bills and contractor information",
        paragraphs: [
          "Even if your firm doesn’t run accounts payable day to day, you need enough documentation to record what was owed at period end and what was paid to contractors.",
        ],
        bullets: [
          "Accounts receivable and accounts payable ageing reports, if the client tracks them.",
          "Unpaid invoices and bills issued or received in the period.",
          "Contractor payment records, W-9s for new contractors and year-end totals for contractors paid $600 or more.",
        ],
      },
      {
        heading: "7. Prior-year return and opening balances",
        paragraphs: [
          "For new clients, new engagements and the first close of a year, you’re checking that the books start where the last filed return says they should.",
        ],
        bullets: [
          "The most recent filed business tax returns, including all schedules and statements.",
          "Depreciation schedules, fixed asset lists and loan amortisation schedules.",
          "The prior year-end trial balance, plus any entity, ownership, address or banking changes.",
        ],
      },
      {
        heading: "8. Inventory and cost records (only if relevant)",
        paragraphs: [
          "Product-based businesses need different documents from service firms, and adding these to every template just creates noise. Include them only for clients who carry stock.",
        ],
        bullets: [
          "Inventory count sheets from the counting date, signed by whoever did the count.",
          "Purchase orders, supplier invoices and receiving reports for the period.",
          "Cost-of-goods-sold records and write-offs for damaged, obsolete or lost stock.",
        ],
      },
      {
        heading: "Month-end versus year-end: what changes",
        paragraphs: [
          "The monthly list is the core set. At year-end, a few items move from optional to required and a handful of annual documents get added.",
        ],
        bullets: [
          "Every month: bank and card statements, sales and processor reports, payroll reports, loan statements, receipts over your threshold and new invoices or contracts.",
          "Year-end additions: annual loan and interest statements, the inventory count, owner compensation summaries, contractor totals for 1099s, and a check that entity details are still right.",
          "New client onboarding: prior-year returns, depreciation schedules, opening balances and loan amortisation schedules, collected once before the first close.",
        ],
      },
      {
        heading: "How to turn this checklist into a reusable template",
        paragraphs: [
          "A checklist on paper is useful for a week. A template in your workflow saves the same time every month. Here’s how to build one clients can follow:",
        ],
        numbered: [
          "Cut it to what each client owes. A service firm with no inventory and no payroll shouldn’t see those items.",
          "Write one item per document. “Bank stuff” guarantees a follow-up. “March bank statement — Operating account ending 4821” gets the right file the first time.",
          "Use the client’s language, not your jargon. Say “payroll summary from your provider” instead of “gross-to-net reconciliation”.",
          "Add a one-line description to anything clients get wrong: “Download the PDF from online banking — please don’t send a photo.”",
          "Mark items as required or optional, so clients see what’s essential and you see what’s stopping the close.",
          "Save versions for your real cycles: monthly close, year-end and new-client onboarding. Add a catch-up template if you take on messy books.",
          "Review the template once a year. Delete items nobody sends, and add the ones you keep chasing every April.",
        ],
        callout:
          "A checklist item is specific enough when a client can find the document without emailing you first.",
      },
      {
        heading: "From checklist to closed: where review fits in",
        paragraphs: [
          "A template does its best work when it’s connected to a request the client can open. In CloseRoom, you build the checklist once as a template, apply it to a client with a due date, and send a magic link. The client sees each item with its status and uploads files straight to the matching line — no account or password needed.",
          "From there, the checklist becomes a close-management tool. Uploads wait in a review queue until you approve them or request changes with a note. Reminders go out before the due date and again when items are overdue. And the [close-blocking dashboard](/features) shows which clients still owe documents, how many items are pending and how many days past due each request is.",
          "The point isn’t more paperwork. It’s making sure that when you sit down to close a client’s books, nothing is missing and nobody has to wonder who was supposed to send what. Explore the [features page](/features) to see how the pieces fit together, or read [how to stop chasing clients for documents](/blog/stop-chasing-clients-for-documents) next.",
        ],
      },
    ],
    faqs: [
      {
        question: "What documents should a bookkeeper request from a new client?",
        answer:
          "Start with entity details, the prior-year tax return, depreciation and loan amortisation schedules, the prior year-end trial balance, and recent bank, card and payroll statements. After the first close, trim to the monthly checklist.",
      },
      {
        question: "Should every client get the same document checklist?",
        answer:
          "No. Start from your standard list and trim to what each client actually owes. A service firm with no inventory and no payroll shouldn’t see those items — extra lines make the request longer and easier to ignore.",
      },
      {
        question: "What file types should clients send?",
        answer:
          "Ask for original PDFs from banks, payroll providers and sales platforms when possible. CloseRoom accepts PDF, PNG, JPG, JPEG, WEBP, CSV, XLSX, DOCX and TXT files up to 20 MB each, so clients can also send a clear photo or spreadsheet.",
      },
    ],
  },
];

export function getAllPosts(): BlogPost[] {
  return [...blogPosts].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function getPostBySlug(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug);
}

/** Posts listed in `related` first, then the newest other posts as fallback. */
export function getRelatedPosts(post: BlogPost, limit = 2): BlogPost[] {
  const related: BlogPost[] = [];
  for (const slug of post.related ?? []) {
    const match = getPostBySlug(slug);
    if (match && match.slug !== post.slug && !related.some((item) => item.slug === match.slug)) {
      related.push(match);
    }
  }
  for (const candidate of getAllPosts()) {
    if (related.length >= limit) break;
    if (candidate.slug === post.slug || related.some((item) => item.slug === candidate.slug)) {
      continue;
    }
    related.push(candidate);
  }
  return related.slice(0, limit);
}
