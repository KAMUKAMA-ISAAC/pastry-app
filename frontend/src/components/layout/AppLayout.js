import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ShoppingBag, CalendarDays, Users, Images, Camera, Sparkles, Cake,
  Banknote, Receipt, MessageSquare, ChartPie, Bell, Settings, Plus, Search, Landmark, Wallet,
  LogOut, Menu, X,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import api, { fileUrl } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";

// `perm` hides an item from users who lack that permission (the API enforces it too).
const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/orders", label: "All Orders", icon: ShoppingBag, category: "" },
  { to: "/wedding-introduction-cakes", label: "Wedding & Introduction Cakes", icon: Cake, category: "wedding_intro" },
  { to: "/small-cakes", label: "Small Cakes", icon: Cake, category: "normal", perm: "manageSmallCakes" },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/clients", label: "Clients", icon: Users },
  { to: "/designs", label: "Cake Designs", icon: Images },
  { to: "/gallery", label: "Gallery", icon: Camera, perm: "manageDesigns" },
  { to: "/flavors", label: "Flavors", icon: Sparkles },
  { to: "/cake-types", label: "Cake Types", icon: Cake },
  { to: "/payments", label: "Payments", icon: Banknote, perm: "viewPayments" },
  { to: "/expenses", label: "Expenses", icon: Wallet, perm: "manageExpenses" },
  { to: "/bank-transfer", label: "Bank Transfer", icon: Landmark, perm: "manageBankTransfers" },
  { to: "/receipts", label: "Receipts", icon: Receipt, perm: "viewReceipts" },
  { to: "/feedback", label: "Feedback", icon: MessageSquare },
  { to: "/reports", label: "Reports", icon: ChartPie, perm: "viewOperationalReports" },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: Settings },
];

function SidebarContent({ settings, onNavigate, footer }) {
  const { can } = useAuth();
  const { pathname, search } = useLocation();
  const orderCategory = new URLSearchParams(search).get("category") || "";
  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-7 pb-6 border-b border-[#EDE5DE] shrink-0">
        {settings?.logo_path ? (
          <img src={fileUrl(settings.logo_path)} alt="PASTRY QUIN logo" className="h-10 object-contain mb-1" data-testid="sidebar-logo" />
        ) : (
          <p className="font-serif text-[22px] tracking-[0.18em] text-[#2B1B17]" data-testid="sidebar-wordmark">PASTRY QUIN</p>
        )}
        <p className="text-[9px] font-semibold tracking-[0.3em] uppercase text-[#8C6D62] mt-1">{settings?.tagline || "Taste Royalty"}</p>
      </div>
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-4 space-y-0.5" data-testid="sidebar-nav">
        {NAV.filter((item) => !item.perm || can(item.perm)).map(({ to, label, icon: Icon, category }) => {
          const active = pathname === "/orders" && category !== undefined
            ? orderCategory === category
            : pathname === to || pathname.startsWith(`${to}/`);
          return (
            <Link
              key={to}
              to={to}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              data-testid={`nav-${label.toLowerCase().replace(/\s+/g, "-")}`}
              className={`px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center gap-3 min-h-11 lg:min-h-0 ${
                active
                  ? "bg-[#2B1B17] text-[#FAF8F5] shadow-sm"
                  : "text-[#5A483E] hover:text-[#2B1B17] hover:bg-[#F2EAE1]"
              }`}
            >
              <Icon size={16} strokeWidth={1.75} className="shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>
      {footer && <div className="px-4 py-3 border-t border-[#EDE5DE] shrink-0">{footer}</div>}
    </div>
  );
}

export default function AppLayout() {
  const { user, logout, can, smallCakeWorkflow } = useAuth();
  const { pathname, search } = useLocation();
  const smallCakeSection = smallCakeWorkflow && can("manageSmallCakes") && (pathname === "/small-cakes" || pathname === "/small-cake-orders" || (pathname.startsWith("/orders") && new URLSearchParams(search).get("category") === "normal"));
  const newOrderUrl = smallCakeSection ? "/orders/new?category=normal" : "/orders/new";
  const navigate = useNavigate();
  const [settings, setSettings] = useState(null);
  const [unread, setUnread] = useState(0);
  const [q, setQ] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    api.get("/settings").then((r) => setSettings(r.data)).catch(() => {});
    api.get("/notifications").then((r) => setUnread(r.data.unread)).catch(() => {});
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = (event) => {
      if (event.matches) setMobileOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const submitSearch = (e) => {
    e.preventDefault();
    if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-[#FAF8F5] border-r border-[#EDE5DE] z-30">
        <SidebarContent settings={settings} />
      </aside>

      <div className="min-w-0 lg:pl-64">
        <header className="pq-studio-header sticky top-0 z-40 border-b border-[#EDE5DE]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2 py-2 sm:gap-3 sm:py-3.5">
            <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
              <Dialog.Trigger asChild>
                <button type="button" aria-label="Open studio menu" className="pq-icon-button lg:hidden" data-testid="mobile-menu-open">
                  <Menu size={20} />
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-[#2B1B17]/45 lg:hidden" />
                <Dialog.Content aria-describedby={undefined} className="pq-mobile-menu fixed inset-y-0 left-0 z-50 w-72 max-w-[calc(100%-2rem)] bg-[#FAF8F5] border-r border-[#EDE5DE] shadow-xl lg:hidden">
                  <Dialog.Title className="sr-only">Studio menu</Dialog.Title>
                  <Dialog.Close asChild>
                    <button type="button" aria-label="Close studio menu" className="pq-icon-button absolute right-2.5 top-2.5" data-testid="mobile-menu-close">
                      <X size={20} />
                    </button>
                  </Dialog.Close>
                  <SidebarContent
                    settings={settings}
                    onNavigate={() => setMobileOpen(false)}
                    footer={<button type="button" onClick={logout} className="pq-btn-outline w-full"><LogOut size={16} /> Sign out</button>}
                  />
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <Link to="/" className="min-w-0 flex-1 font-serif text-lg font-semibold leading-tight tracking-[0.07em] text-[#2B1B17] sm:hidden">
              PASTRY QUIN
            </Link>
            <form onSubmit={submitSearch} role="search" className="order-last basis-full min-w-0 relative sm:order-none sm:basis-auto sm:flex-1 sm:max-w-md">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B9ABA2]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search clients, orders, and flavors"
                placeholder="Search clients, orders, flavors…"
                data-testid="global-search-input"
                className="pq-input pl-9 py-2"
              />
            </form>
            <div className="flex shrink-0 items-center gap-1 ml-auto sm:gap-2">
              <button onClick={() => navigate(newOrderUrl)} aria-label="New order" className="pq-btn-primary min-w-11 max-sm:px-0" data-testid="header-new-order-btn">
                <Plus size={15} /> <span className="hidden sm:inline">New Order</span>
              </button>
              <button
                onClick={() => navigate("/notifications")}
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
                className="pq-icon-button relative"
                data-testid="header-notifications-btn"
              >
                <Bell size={18} strokeWidth={1.75} />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] rounded-full bg-[#9E2A2B] text-white text-[10px] font-bold flex items-center justify-center px-1" data-testid="header-unread-badge">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </button>
              <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-[#EDE5DE]">
                <div className="w-8 h-8 rounded-full bg-[#B76E60] text-white flex items-center justify-center text-xs font-bold" data-testid="header-user-avatar">
                  {(user?.name || "Q")[0].toUpperCase()}
                </div>
                <button onClick={logout} className="p-2 rounded-lg text-[#5A483E] hover:bg-[#F2EAE1] transition-colors" aria-label="Sign out" title="Sign out" data-testid="header-logout-btn">
                  <LogOut size={16} strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </div>
        </header>
        <main className="pq-studio-main min-w-0 max-w-[1400px] pt-5 sm:pt-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
