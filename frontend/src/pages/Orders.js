import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import api, { fmtErr, money } from "../lib/api";
import { todayInKampala } from "../lib/studio-date";
import CakePhoto from "../components/CakePhoto";
import { useAuth } from "../context/AuthContext";
import { CategoryBadge, EmptyState, PageHeader, PayBadge, StatusBadge, UrgencyPill } from "../components/ui-bits";

const TABS = [
  { id: "", label: "All Categories", shortLabel: "All Categories", testid: "tab-all-orders" },
  { id: "wedding_intro", label: "Wedding & Introduction", shortLabel: "Wedding & Intro", testid: "tab-wedding-intro" },
  { id: "normal", label: "Normal (Small Cakes)", shortLabel: "Small Cakes", testid: "tab-normal-cakes" },
];

const ORDER_VIEWS = [
  { id: "upcoming", label: "Upcoming & today" },
  { id: "all", label: "All orders" },
  { id: "archived", label: "Archived" },
];

function ordersApiQuery(params, view) {
  const query = new URLSearchParams(params);
  query.delete("view");
  query.delete("page");
  if (view !== "archived") query.delete("archived");
  if (view === "upcoming") {
    const today = todayInKampala();
    if (!query.has("date_from") || query.get("date_from") < today) {
      query.set("date_from", today);
    }
  }
  return query.toString();
}

const ORDERS_BATCH_SIZE = 25;
const PAYMENT_STATUSES = ["Unpaid", "Partially Paid", "Fully Paid", "Overpaid"];

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const [result, setResult] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [scrollSentinel, setScrollSentinel] = useState(null);
  const activeRequest = useRef(null);
  const [meta, setMeta] = useState(null);
  const [flavors, setFlavors] = useState([]);
  const [types, setTypes] = useState([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const navigate = useNavigate();
  const { can } = useAuth();
  const showMoney = can("viewFinancials");

  useLayoutEffect(() => {
    if (state?.fromDashboard) window.scrollTo(0, 0);
  }, [state]);

  const get = (k) => params.get(k) || "";
  const explicitView = get("view");
  const archived = ["true", "1"].includes(get("archived"));
  const view = explicitView === "all" || explicitView === "upcoming"
    ? explicitView
    : archived ? "archived" : "upcoming";
  const query = ordersApiQuery(params, view);
  const currentResult = result?.query === query && result.refresh === refresh ? result : null;
  const items = currentResult?.items;
  const { error, hasMore, loading } = currentResult || {};

  const setView = (nextView) => {
    if (nextView === view) return;
    const next = new URLSearchParams(params);
    ["view", "archived", "page", "date_from", "date_to"].forEach((key) => next.delete(key));
    if (nextView === "archived") next.set("archived", "true");
    else next.set("view", nextView);
    setParams(next);
  };
  const setParam = (k, v) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    p.delete("page");
    setParams(p);
  };

  const loadOrders = useCallback(async () => {
    const request = activeRequest.current;
    if (!request || request.loading || !request.hasMore || request.controller.signal.aborted) return;

    const { controller, query, refresh } = request;
    const page = request.page + 1;
    const search = new URLSearchParams(query);
    search.set("page", String(page));
    search.set("limit", String(ORDERS_BATCH_SIZE));

    request.loading = true;
    const showResult = (error = null) => setResult({
      query, refresh, items: request.items, hasMore: request.hasMore, loading: request.loading, error,
    });
    showResult();

    try {
      const { data } = await api.get("/orders", { params: search, signal: controller.signal });
      if (controller.signal.aborted) return;
      const byId = new Map((request.items || []).map((order) => [order.id, order]));
      data.items.forEach((order) => byId.set(order.id, order));
      request.items = [...byId.values()];
      request.page = page;
      request.hasMore = data.items.length === ORDERS_BATCH_SIZE && page * ORDERS_BATCH_SIZE < data.total;
      request.loading = false;
      showResult();
    } catch (error) {
      if (controller.signal.aborted) return;
      request.loading = false;
      showResult(fmtErr(error));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    activeRequest.current = { controller, query, refresh, page: 0, items: null, hasMore: true, loading: false };
    loadOrders();
    return () => controller.abort();
  }, [query, refresh, loadOrders]);

  useEffect(() => {
    if (!scrollSentinel || !hasMore || loading || error) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) loadOrders();
    }, { rootMargin: "0px 0px 240px" });
    observer.observe(scrollSentinel);
    return () => observer.disconnect();
  }, [scrollSentinel, hasMore, loading, error, loadOrders]);

  useEffect(() => {
    api.get("/orders/meta").then((r) => setMeta(r.data)).catch(() => {});
    api.get("/catalog/flavors").then((r) => setFlavors(r.data.filter((f) => f.active))).catch(() => {});
    api.get("/catalog/cake-types").then((r) => setTypes(r.data.filter((t) => t.active))).catch(() => {});
  }, []);

  const deleteOrder = async (order) => {
    if (!can("deleteOrders")) return;
    if (!window.confirm(`Permanently delete ${order.order_number}? This also removes its payment records and receipts. Dashboard totals, reports, client order counts and balances will refresh from the remaining records. This cannot be undone.`)) return;
    try {
      await api.delete(`/orders/${order.id}`);
      toast.success(`Order ${order.order_number} deleted. Totals have been recalculated.`);
      setRefresh((value) => value + 1);
    } catch (err) {
      toast.error(fmtErr(err));
    }
  };

  const tab = get("category");
  const categoryTitle = tab === "wedding_intro"
    ? "Wedding & Introduction Cake Orders"
    : tab === "normal"
      ? "Small Cake Orders"
      : "Cake Orders";

  /* Count active filters (excluding category tab and page) */
  const FILTER_KEYS = ["q", "status", ...(showMoney ? ["payment_status"] : []), "flavor", "cake_type", "fulfillment", "date_from", "date_to"];
  const activeFilterCount = FILTER_KEYS.filter((k) => get(k)).length;

  const clearFilters = () => {
    const p = new URLSearchParams(params);
    FILTER_KEYS.forEach((k) => p.delete(k));
    p.delete("page");
    setParams(p);
  };

  return (
    <div data-testid="orders-page">
      <PageHeader title={categoryTitle} testid="orders-header">
        <Link to="/orders/new" className="pq-btn-primary w-full sm:w-auto" data-testid="new-order-btn">
          <Plus size={15} /> New Order
        </Link>
      </PageHeader>

      <div role="group" aria-label="Order date and archive view"
        className="mb-3 grid grid-cols-3 gap-1 rounded-xl border border-[#EDE5DE] bg-white p-1 sm:inline-grid lg:grid lg:w-full"
        data-testid="orders-view-switch">
        {ORDER_VIEWS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
            className={`min-h-11 rounded-lg px-1.5 py-2 text-xs font-semibold leading-tight sm:px-4 sm:text-sm ${
              view === id ? "bg-[#2B1B17] text-white" : "text-[#5A483E] hover:bg-[#F2EAE1]"
            }`}
            data-testid={`orders-view-${id}`}>
            {label}
          </button>
        ))}
      </div>

      <div
        className="grid grid-cols-3 gap-1 mb-5 rounded-xl bg-[#F2EAE1] p-1 sm:flex sm:gap-2 sm:rounded-none sm:border-b sm:border-[#EDE5DE] sm:bg-transparent sm:p-0"
        data-testid="orders-category-tabs"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setParam("category", t.id)}
            data-testid={t.testid}
            aria-pressed={tab === t.id}
            className={`min-h-11 rounded-lg px-1 py-2 text-xs font-semibold leading-tight transition-colors sm:min-h-0 sm:rounded-none sm:border-b-2 sm:-mb-px sm:px-4 sm:py-2.5 sm:text-sm sm:font-medium ${
              tab === t.id
                ? "bg-white text-[#2B1B17] shadow-sm sm:border-[#2B1B17] sm:bg-transparent sm:shadow-none"
                : "text-[#78665E] hover:text-[#2B1B17] sm:border-transparent"
            }`}
          >
            <span className="sm:hidden">{t.shortLabel}</span>
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {/* ============================================================
          Filters — search always visible, rest collapses on mobile
      ============================================================ */}
      <div className="mb-5" data-testid="orders-filters">
        {/* Search input — always visible */}
        <input
          value={get("q")}
          onChange={(e) => setParam("q", e.target.value)}
          placeholder="Search order no, flavor, theme…"
          className="pq-input !py-2 w-full sm:!w-72 mb-3"
          data-testid="orders-search-input"
        />

        {/* Mobile: toggle for advanced filters */}
        <button
          onClick={() => setFiltersOpen((v) => !v)}
          className="sm:hidden w-full flex items-center justify-between pq-btn-outline !py-2.5 !px-4 mb-3"
          aria-expanded={filtersOpen}
          data-testid="orders-filters-toggle"
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <SlidersHorizontal size={15} />
            Filters
            {activeFilterCount > 0 && (
              <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#2B1B17] text-[#FAF8F5] text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </span>
          <span className="text-xs text-[#78665E]">
            {filtersOpen ? "Hide" : "Show"}
          </span>
        </button>

        {/* Desktop inline filters */}
        <div className="hidden sm:flex flex-wrap gap-2.5">
          <select value={get("status")} onChange={(e) => setParam("status", e.target.value)} className="pq-input !w-44 !py-2" data-testid="filter-status">
            <option value="">All statuses</option>
            {meta?.statuses.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {showMoney && (
            <select value={get("payment_status")} onChange={(e) => setParam("payment_status", e.target.value)} className="pq-input !w-40 !py-2" data-testid="filter-payment-status">
              <option value="">All payments</option>
              {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          <select value={get("flavor")} onChange={(e) => setParam("flavor", e.target.value)} className="pq-input !w-40 !py-2" data-testid="filter-flavor">
            <option value="">All flavors</option>
            {flavors.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
          </select>
          <select value={get("cake_type")} onChange={(e) => setParam("cake_type", e.target.value)} className="pq-input !w-40 !py-2" data-testid="filter-cake-type">
            <option value="">All types</option>
            {types.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
          </select>
          <select value={get("fulfillment")} onChange={(e) => setParam("fulfillment", e.target.value)} className="pq-input !w-40 !py-2" data-testid="filter-fulfillment">
            <option value="">Pickup & Delivery</option>
            <option value="pickup">Pickup</option>
            <option value="delivery">Delivery</option>
          </select>
          <input type="date" aria-label="Date needed from" value={get("date_from")} onChange={(e) => setParam("date_from", e.target.value)} className="pq-input !w-40 !py-2" data-testid="filter-date-from" />
          <input type="date" aria-label="Date needed to" value={get("date_to")} onChange={(e) => setParam("date_to", e.target.value)} className="pq-input !w-40 !py-2" data-testid="filter-date-to" />
        </div>

        {/* Mobile expanded filter panel */}
        {filtersOpen && (
          <div className="sm:hidden pq-card p-4 space-y-3.5" data-testid="orders-filters-panel">
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-[#5D4A43] mb-1.5">
                Order Status
              </label>
              <select
                value={get("status")}
                onChange={(e) => setParam("status", e.target.value)}
                className="pq-input !py-2 w-full"
                data-testid="filter-status-mobile"
              >
                <option value="">All statuses</option>
                {meta?.statuses.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            {showMoney && <div>
              <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-[#5D4A43] mb-1.5">
                Payment Status
              </label>
              <select
                value={get("payment_status")}
                onChange={(e) => setParam("payment_status", e.target.value)}
                className="pq-input !py-2 w-full"
                data-testid="filter-payment-status-mobile"
              >
                <option value="">All payments</option>
                {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>}

            <div>
              <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-[#5D4A43] mb-1.5">
                Flavor
              </label>
              <select
                value={get("flavor")}
                onChange={(e) => setParam("flavor", e.target.value)}
                className="pq-input !py-2 w-full"
                data-testid="filter-flavor-mobile"
              >
                <option value="">All flavors</option>
                {flavors.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-[#5D4A43] mb-1.5">
                Cake Type
              </label>
              <select
                value={get("cake_type")}
                onChange={(e) => setParam("cake_type", e.target.value)}
                className="pq-input !py-2 w-full"
                data-testid="filter-cake-type-mobile"
              >
                <option value="">All types</option>
                {types.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-[#5D4A43] mb-1.5">
                Fulfillment
              </label>
              <select
                value={get("fulfillment")}
                onChange={(e) => setParam("fulfillment", e.target.value)}
                className="pq-input !py-2 w-full"
                data-testid="filter-fulfillment-mobile"
              >
                <option value="">Pickup & Delivery</option>
                <option value="pickup">Pickup</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-[#5D4A43] mb-1.5">
                  Needed From
                </label>
                <input
                  type="date"
                  aria-label="Date needed from"
                  value={get("date_from")}
                  onChange={(e) => setParam("date_from", e.target.value)}
                  className="pq-input !py-2 w-full"
                  data-testid="filter-date-from-mobile"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-[#5D4A43] mb-1.5">
                  Needed To
                </label>
                <input
                  type="date"
                  aria-label="Date needed to"
                  value={get("date_to")}
                  onChange={(e) => setParam("date_to", e.target.value)}
                  className="pq-input !py-2 w-full"
                  data-testid="filter-date-to-mobile"
                />
              </div>
            </div>

            {activeFilterCount > 0 && (
              <button
                onClick={clearFilters}
                className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-[#B76E60] hover:text-[#9E4A3B] py-2 transition-colors border-t border-[#F2EAE1] pt-3"
                data-testid="orders-clear-filters"
              >
                <X size={13} />
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* ============================================================
          Results
      ============================================================ */}
      {error && !items ? (
        <div role="alert" className="pq-card p-4 text-sm text-[#5A483E]">
          <p>{error}</p>
          <button type="button" className="pq-btn-outline mt-3" onClick={loadOrders}>Try again</button>
        </div>
      ) : !items ? (
        <div className="pq-card h-64 animate-pulse" aria-label="Loading orders" />
      ) : items.length === 0 ? (
        <EmptyState
          testid="orders-empty"
          title={view === "upcoming" ? "No upcoming orders found" : "No orders found"}
          action={
            <Link to="/orders/new" className="pq-btn-primary" data-testid="orders-empty-new-btn">
              <Plus size={15} /> New Order
            </Link>
          }
        />
      ) : (
        <>
          {/* Mobile: card list instead of table */}
          <div className="sm:hidden space-y-3" data-testid="orders-list-mobile">
            {items.map((o) => (
              <div key={o.id} className="pq-card p-4 hover:border-[#D8A49B]/60 transition-colors" data-testid={`order-card-${o.order_number}`}>
                <div className="relative w-full text-left">
                  <Link to={`/orders/${o.id}`} aria-label={`Open order ${o.order_number}, ${o.client_name}`}
                    className="absolute inset-0 z-10 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#8C6D62]" />
                  <div className="flex items-start gap-3">
                    <CakePhoto path={o.final_image} orderNumber={o.order_number} className={`w-12 ${o.final_image ? "z-20" : ""}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                        <p className="text-xs font-semibold tabular-nums text-[#78665E]">{o.order_number}</p>
                        <StatusBadge s={o.status} />
                      </div>
                      <p className="mt-1 text-base font-semibold leading-snug tracking-tight text-[#2B1B17]">{o.client_name}</p>
                      <p className="text-xs text-[#78665E] mt-0.5">
                        {[o.cake_type, o.flavor, o.size].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-[#F2EAE1]">
                    <div className="flex flex-wrap items-center gap-2">
                      <time dateTime={o.date_needed} className="text-xs text-[#78665E]">{o.date_needed}</time>
                      {o.time_needed && <span className="text-xs font-semibold tabular-nums text-[#4A3B32]">{o.time_needed}</span>}
                      <UrgencyPill dateNeeded={o.date_needed} />
                    </div>
                    {showMoney && <PayBadge s={o.payment_status} />}
                  </div>

                  {showMoney && <div className="grid grid-cols-2 gap-2 mt-3 text-right text-xs">
                    <span className="text-[#78665E]">
                      Total <span className="pq-amount block mt-0.5 font-medium text-[#2B1B17]">{money(o.total_price)}</span>
                    </span>
                    <span className="text-[#78665E]">
                      Balance <span className={`pq-amount block mt-0.5 ${Number(o.balance) > 0 ? "pq-balance" : "text-[#4A3B32]"}`}>{money(o.balance)}</span>
                    </span>
                  </div>}
                </div>
                {can("deleteOrders") && (
                  <div className="flex justify-end mt-3 pt-3 border-t border-[#F2EAE1]">
                    <button
                      type="button"
                      onClick={() => deleteOrder(o)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#F5CDCD] px-3 py-2 text-xs font-semibold text-[#9E2A2B] hover:bg-[#FDF0F0]"
                      title={`Delete ${o.order_number}`}
                      aria-label={`Delete order ${o.order_number}`}
                      data-testid={`delete-order-mobile-${o.order_number}`}
                    >
                      <Trash2 size={13} /> Delete Order
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Desktop/tablet: existing table */}
          <div className="hidden sm:block pq-card overflow-x-auto" data-testid="orders-table">
            <table className="w-full">
              <thead className="border-b border-[#EDE5DE] bg-[#FDFBF7]">
                <tr>
                  <th className="pq-th">Order</th>
                  <th className="pq-th">Client</th>
                  <th className="pq-th">Category</th>
                  <th className="pq-th">Cake</th>
                  <th className="pq-th">Needed</th>
                  {showMoney && <th className="pq-th pq-amount">Total</th>}
                  {showMoney && <th className="pq-th pq-amount">Balance</th>}
                  {showMoney && <th className="pq-th">Payment</th>}
                  <th className="pq-th">Status</th>
                  <th className="pq-th"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EAE1]">
                {items.map((o) => (
                  <tr
                    key={o.id}
                    onClick={(event) => {
                      if (event.currentTarget.contains(event.target) && !event.target.closest("button, a")) navigate(`/orders/${o.id}`);
                    }}
                    className="hover:bg-[#FDFBF7] cursor-pointer transition-colors"
                    data-testid={`order-row-${o.order_number}`}
                  >
                    <td className="pq-td">
                      <div className="flex items-center gap-3">
                        <CakePhoto path={o.final_image} orderNumber={o.order_number} className="w-10" />
                        <Link to={`/orders/${o.id}`} className="font-semibold text-[#2B1B17] hover:underline">{o.order_number}</Link>
                      </div>
                    </td>
                    <td className="pq-td font-semibold">{o.client_name}</td>
                    <td className="pq-td"><CategoryBadge category={o.category} /></td>
                    <td className="pq-td">{[o.cake_type, o.flavor, o.size].filter(Boolean).join(" · ")}</td>
                    <td className="pq-td">
                      <div className="flex items-center gap-2">
                        <span><time dateTime={o.date_needed}>{o.date_needed}</time>{o.time_needed && <strong className="block text-xs font-semibold tabular-nums">{o.time_needed}</strong>}</span>
                        <UrgencyPill dateNeeded={o.date_needed} />
                      </div>
                    </td>
                    {showMoney && <td className="pq-td pq-amount font-medium text-[#2B1B17]">{money(o.total_price)}</td>}
                    {showMoney && <td className={`pq-td pq-amount ${Number(o.balance) > 0 ? "pq-balance" : ""}`} data-testid={`balance-${o.order_number}`}>{money(o.balance)}</td>}
                    {showMoney && <td className="pq-td"><PayBadge s={o.payment_status} /></td>}
                    <td className="pq-td"><StatusBadge s={o.status} /></td>
                    <td className="pq-td">
                      <div className="flex items-center justify-end gap-3">
                        <span className="text-[#B76E60] text-xs font-semibold">Open →</span>
                        {can("deleteOrders") && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); deleteOrder(o); }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#F5CDCD] px-2 py-1.5 text-xs font-semibold text-[#9E2A2B] hover:bg-[#FDF0F0]"
                            title={`Delete ${o.order_number}`}
                            aria-label={`Delete order ${o.order_number}`}
                            data-testid={`delete-order-${o.order_number}`}
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hasMore && <div ref={setScrollSentinel} aria-hidden="true" className="h-px" />}
          {loading && <p role="status" className="mt-3 text-center text-xs text-[#78665E]">Loading more orders…</p>}
          {error && (
            <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[#5A483E]">
              <p>{error}</p>
              <button type="button" className="pq-btn-outline" onClick={loadOrders}>Try again</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
