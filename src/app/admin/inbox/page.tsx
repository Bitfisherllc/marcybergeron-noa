import { count } from "drizzle-orm";
import { AdminLink } from "@/components/AdminLink";
import { getDb } from "@/db";
import { mailingListSignup } from "@/db/schema";
import { countAllContactMessages, countContactMessages } from "@/lib/contactMessages";
import { countAllWorkshopInquiries, countWorkshopInquiries } from "@/lib/workshopInquiries";

export const dynamic = "force-dynamic";

function unreadLabel(count: number, noun: string) {
  return count === 0 ? `No unread ${noun}s` : `${count} unread ${count === 1 ? noun : `${noun}s`}`;
}

function totalLabel(total: number, noun: string) {
  return `${total} ${total === 1 ? noun : `${noun}s`} recorded`;
}

export default async function AdminInboxPage() {
  const [messageCount, totalMessages, workshopInterestCount, totalWorkshops, mailingCountRow] = await Promise.all([
    countContactMessages(),
    countAllContactMessages(),
    countWorkshopInquiries(),
    countAllWorkshopInquiries(),
    getDb().select({ value: count() }).from(mailingListSignup),
  ]);
  const totalMailing = Number(mailingCountRow[0]?.value ?? 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl tracking-tight">Inbox &amp; Form Records</h1>
        <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">
          Every completed form from the site is saved here automatically.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <AdminLink variant="menu" href="/admin/contact">
          <div className="text-xs tracking-[0.18em] text-muted uppercase">Contact form</div>
          <div className="mt-2 font-serif text-2xl tracking-tight">Contact messages</div>
          <p className={`mt-3 text-sm ${messageCount > 0 ? "font-medium text-red-700" : "text-muted"}`}>
            {unreadLabel(messageCount, "message")}
          </p>
          <p className="mt-1 text-xs text-muted">{totalLabel(totalMessages, "submission")}</p>
        </AdminLink>
        <AdminLink variant="menu" href="/admin/workshop-inquiries">
          <div className="text-xs tracking-[0.18em] text-muted uppercase">Workshops</div>
          <div className="mt-2 font-serif text-2xl tracking-tight">Workshop interest</div>
          <p className={`mt-3 text-sm ${workshopInterestCount > 0 ? "font-medium text-red-700" : "text-muted"}`}>
            {unreadLabel(workshopInterestCount, "note")}
          </p>
          <p className="mt-1 text-xs text-muted">{totalLabel(totalWorkshops, "submission")}</p>
        </AdminLink>
        <AdminLink variant="menu" href="/admin/mailing-list">
          <div className="text-xs tracking-[0.18em] text-muted uppercase">Audience</div>
          <div className="mt-2 font-serif text-2xl tracking-tight">Mailing list</div>
          <p className="mt-3 text-sm text-muted">{totalLabel(totalMailing, "signup")}</p>
        </AdminLink>
      </div>
    </div>
  );
}
