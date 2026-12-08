import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarDays, MessageSquare, Plus, UserPlus, Banknote } from "lucide-react";
import api, { fileUrl, money } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { CategoryBadge, EmptyState, PayBadge, StatCard, StatusBadge, UrgencyPill } from "../components/ui-bits";

export default function Dashboard() {
  const [data, setData] = useState(null);
  const navigate = useNavigate();
  const { can } = useAuth();
  const showMoney = can("viewFinancials");

  useEffect(() => {
    api.get("/dashboard").then((r) => setData(r.data)).catch(() => {});
  }, []);

  if (!data)
    return (
      <div className="space-y-6" data-testid="dashboard-loading">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-[#EDE5DE] rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );

  const s = data?.stats || {
  total_clients: 0,
  total_orders: 0,
  upcoming_cakes: 0,
  pending_payments: 0,
  total_revenue: 0,
  outstanding_balance: 0,
  orders_this_month: 0,
  completed_orders: 0,
};

const upcoming = Array.isArray(data?.upcoming) ? data.upcoming : [];

const stats = showMoney ? [
    { label: "Total Clients", value: s.total_clients, testid: "stat-total-clients" },
    { label: "Total Orders", value: s.total_orders, testid: "stat-total-orders" },
    { label: "Upcoming Cakes", value: s.upcoming_cakes, testid: "stat-upcoming-cakes" },
    { label: "Pending Payments", value: s.pending_payments, testid: "stat-pending-payments" },
    { label: "Total Revenue", value: money(s.total_revenue), testid: "stat-total-revenue" },
    { label: "Outstanding Balance", value: money(s.outstanding_balance), testid: "stat-outstanding-balance" },
    { label: "Orders This Month", value: s.orders_this_month, testid: "stat-orders-this-month" },
    { label: "Completed Orders", value: s.completed_orders, testid: "stat-completed-orders" },
  ] : [
    { label: "Total Clients", value: s.total_clients, testid: "stat-total-clients" },
    { label: "Total Orders", value: s.total_orders, testid: "stat-total-orders" },
    { label: "Upcoming Deliveries", value: s.upcoming_cakes, testid: "stat-upcoming-cakes" },
    { label: "Pending Orders", value: s.pending_orders, testid: "stat-pending-orders" },
    { label: "In Progress", value: s.in_progress_orders, testid: "stat-in-progress-orders" },
    { label: "Orders This Month", value: s.orders_this_month, testid: "stat-orders-this-month" },
    { label: "Completed Orders", value: s.completed_orders, testid: "stat-completed-orders" },
    { label: "New Clients This Month", value: s.new_clients_this_month, testid: "stat-new-clients" },
  ];

  const actions = [
    { label: "New Client", icon: UserPlus, to: "/clients?new=1", testid: "quick-new-client" },
    { label: "New Order", icon: Plus, to: "/orders/new", testid: "quick-new-order" },
    ...(can("managePayments") ? [{ label: "Record Payment", icon: Banknote, to: "/orders?view=all", testid: "quick-record-payment" }] : []),
    { label: "Add Feedback", icon: MessageSquare, to: "/feedback?new=1", testid: "quick-add-feedback" },
    { label: "View Calendar", icon: CalendarDays, to: "/calendar", testid: "quick-view-calendar" },
  ];

  return (
    <div data-testid="dashboard-page">
      <h1 className="sr-only">Dashboard</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-8" data-testid="dashboard-stats">
        {stats.map((st) => (
          <StatCard key={st.label} {...st} />
        ))}
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 mb-7 sm:mb-9" data-testid="dashboard-quick-actions">
        {actions.map(({ label, icon: Icon, to, testid }) => (
          <Link key={label} to={to} data-testid={testid}
            className="pq-btn-outline !rounded-full !px-2.5 sm:!px-4 !py-2 text-xs sm:text-[13px]">
            <Icon size={14} strokeWidth={1.75} /> {label}
          </Link>
        ))}
      </div>

      <section aria-labelledby="upcoming-cakes-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 id="upcoming-cakes-title" className="font-serif text-2xl text-[#2B1B17]">Upcoming Cakes</h2>
          <Link to="/orders?view=upcoming" state={{ fromDashboard: true }}
            className="inline-flex min-h-11 items-center text-sm text-[#B76E60] hover:text-[#9E4A3B]"
            data-testid="view-all-orders-link">
            View all orders
          </Link>
        </div>

        {upcoming.length === 0 ? (
          <EmptyState
            testid="dashboard-empty-upcoming"
            title="No upcoming cakes yet"
            hint="When you create orders, the next cakes to bake will appear here in date order."
            action={<Link to="/orders/new" className="pq-btn-primary" data-testid="empty-new-order-btn"><Plus size={15} /> Commission New Cake Order</Link>}
          />
        ) : (
          <div className="pq-card divide-y divide-[#F2EAE1]" data-testid="dashboard-upcoming-list">
            {upcoming.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => navigate(`/orders/${o.id}`)}
                data-testid={`upcoming-order-${o.order_number}`}
                className="grid w-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-start gap-2 px-3 py-[1.125rem] text-left transition-colors hover:bg-[#FDFBF7] focus-visible:-outline-offset-2 min-[375px]:grid-cols-[3.25rem_minmax(0,1fr)_auto] min-[375px]:gap-3 sm:grid-cols-[3.5rem_minmax(0,1fr)_6rem_6.75rem] sm:items-center sm:gap-4 sm:px-5 sm:py-4 md:grid-cols-[3.5rem_minmax(0,1fr)_6rem_7.5rem_6.75rem]"
              >
                <div className="aspect-square w-full overflow-hidden rounded-xl border border-[#EDE5DE] bg-[#F5EFEA] sm:rounded-lg">
                  {o.final_image ? (
                    <img src={fileUrl(o.final_image)} alt={`${o.cake_type} cake design`} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-serif text-lg text-[#C9B8AE]">PQ</div>
                  )}
                </div>

                <div className="contents sm:block sm:min-w-0">
                  <div className="col-start-2 row-start-1 min-w-0 sm:flex sm:flex-wrap sm:items-center sm:gap-x-2 sm:gap-y-1">
                    <p className="text-base font-semibold leading-snug tracking-tight text-[#2B1B17] min-[375px]:text-[17px] sm:text-sm sm:font-medium sm:tracking-normal">{o.client_name}</p>
                    <div className="hidden sm:block"><CategoryBadge category={o.category} /></div>
                  </div>
                  <div className="col-span-2 col-start-2 row-start-2 min-w-0 sm:mt-1">
                    <p className="text-xs leading-relaxed text-[#78665E]">
                      {[o.cake_type, o.flavor, o.size, o.fulfillment === "delivery" ? "Delivery" : "Pickup"].filter(Boolean).join(" · ")}
                    </p>
                    <p className="mt-1.5 text-xs tabular-nums text-[#78665E] sm:hidden">
                      <time dateTime={o.date_needed}>{o.date_needed}</time>{o.time_needed && ` · ${o.time_needed}`}
                    </p>
                  </div>
                </div>

                <div className="col-start-3 row-start-1 flex flex-col items-end gap-1.5 sm:hidden">
                  <CategoryBadge category={o.category} />
                  <UrgencyPill dateNeeded={o.date_needed} testid={`urgency-mobile-${o.order_number}`} />
                </div>

                <div className="hidden text-right sm:block">
                  <time dateTime={o.date_needed} className="text-sm font-medium text-[#2B1B17]">{o.date_needed}</time>
                  <p className="text-xs text-[#78665E]">{o.time_needed || "—"}</p>
                </div>
                <div className="hidden flex-col items-end gap-1.5 md:flex">
                  <StatusBadge s={o.status} />
                  {showMoney && <PayBadge s={o.payment_status} />}
                </div>
                <div className="hidden justify-end text-right sm:flex">
                  <UrgencyPill dateNeeded={o.date_needed} testid={`urgency-${o.order_number}`} />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
