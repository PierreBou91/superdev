import { PageHeader } from "@/components/page-header";
import { BookingsView } from "@/components/bookings/bookings-view";
import { requireUser } from "@/lib/session";
import { getMembers } from "@/lib/members";
import { getActiveCategories } from "@/lib/categories";
import { getBookings } from "@/lib/queries";
import { t } from "@/lib/i18n";
import { isAdmin } from "@/lib/authz";

export default async function ReservationsPage() {
  const user = await requireUser();
  const [bookings, members, categories] = await Promise.all([
    getBookings(),
    getMembers(),
    getActiveCategories(),
  ]);

  return (
    <div>
      <PageHeader title={t.bookings.title} description={t.bookings.subtitle} />
      <BookingsView
        bookings={bookings}
        members={members}
        categories={categories.map((c) => ({ id: c.id, label: c.label }))}
        currentUserId={user.id}
        isAdmin={isAdmin(user.role)}
      />
    </div>
  );
}
