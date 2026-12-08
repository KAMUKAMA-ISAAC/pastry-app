import { CakeSlice } from "lucide-react";
import { todayInKampala } from "../lib/studio-date";

const NEUTRAL = "bg-[#F5EFEA] text-[#5A483E] border-[#EDE5DE]";
const SAGE = "bg-[#EEF4EB] text-[#315630] border-[#CADBC2]";
const HONEY = "bg-[#FAF1E5] text-[#825425] border-[#EDDCC5]";
const ROSE = "bg-[#F7EBE8] text-[#8F463B] border-[#EAC9C1]";
const ATTENTION = "bg-[#FDF0F0] text-[#9E2A2B] border-[#F5CDCD]";

export const STATUS_STYLES = {
  Inquiry: NEUTRAL,
  Confirmed: SAGE,
  "Deposit Pending": ATTENTION,
  "Deposit Paid": SAGE,
  "In Preparation": HONEY,
  Baking: HONEY,
  Decorating: ROSE,
  Ready: SAGE,
  "Picked Up": SAGE,
  Delivered: SAGE,
  Completed: SAGE,
  Cancelled: NEUTRAL,
};

export const PAY_STYLES = {
  Unpaid: HONEY,
  "Partially Paid": HONEY,
  "Fully Paid": SAGE,
  Overpaid: NEUTRAL,
};

export const CAKE_CATEGORIES = {
  wedding_intro: { label: "Wedding & Intro", pill: ROSE, dot: "bg-[#AD6156]" },
  normal: { label: "Small Cake", pill: HONEY, dot: "bg-[#AC7F47]" },
};

export function cakeCategory(category) {
  return category === "wedding_intro" ? CAKE_CATEGORIES.wedding_intro : CAKE_CATEGORIES.normal;
}

const badgeClassName = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-snug";

export function Badge({ label, styles, testid }) {
  return <span data-testid={testid} className={`${badgeClassName} ${styles[label] || NEUTRAL}`}>{label}</span>;
}

export const StatusBadge = ({ s, testid }) => <Badge label={s} styles={STATUS_STYLES} testid={testid} />;
export const PayBadge = ({ s, testid }) => <Badge label={s} styles={PAY_STYLES} testid={testid} />;

export function CategoryBadge({ category, testid }) {
  const { label, pill } = cakeCategory(category);
  return <span data-testid={testid} className={`${badgeClassName} ${pill}`}>{label}</span>;
}

export function UrgencyPill({ dateNeeded, testid }) {
  if (!dateNeeded) return null;
  const days = (Date.parse(dateNeeded) - Date.parse(todayInKampala())) / 86_400_000;
  if (!Number.isFinite(days) || days < 0) return null;
  if (days === 0)
    return (
      <span data-testid={testid} className="inline-flex items-center gap-1.5 rounded-full bg-[#9E2A2B] px-2.5 py-0.5 text-[11px] font-bold text-white">
        ● DUE TODAY
      </span>
    );
  if (days <= 3)
    return (
      <span data-testid={testid} className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF1E5] border border-[#EDDCC5] px-2.5 py-0.5 text-[11px] font-bold text-[#825425]">
        ▲ {days} day{days > 1 ? "s" : ""} left
      </span>
    );
  if (days <= 7)
    return (
      <span data-testid={testid} className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF1E8] border border-[#F0D5BD] px-2.5 py-0.5 text-[11px] font-semibold text-[#9E5A20]">
        ◆ {days} days left
      </span>
    );
  return (
    <span data-testid={testid} className="inline-flex items-center rounded-full bg-[#F5EFEA] border border-[#EDE5DE] px-2.5 py-0.5 text-[11px] font-medium text-[#78665E]">
      {days} days left
    </span>
  );
}

export function EmptyState({ title, hint, action, testid }) {
  return (
    <div data-testid={testid} className="pq-card flex flex-col items-center justify-center py-10 px-4 sm:py-16 sm:px-6 text-center">
      <div className="w-12 h-12 rounded-full bg-[#F7EBE8] flex items-center justify-center mb-4">
        <CakeSlice size={20} className="text-[#B76E60]" strokeWidth={1.5} />
      </div>
      <p className="font-serif text-xl text-[#2B1B17]">{title}</p>
      {hint && <p className="text-sm text-[#78665E] mt-1.5 max-w-sm">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, children, testid }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5 sm:gap-4 sm:mb-7" data-testid={testid}>
      <div className="min-w-0">
        <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#2B1B17]">{title}</h1>
      </div>
      {children && <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">{children}</div>}
    </div>
  );
}

export function StatCard({ label, value, sub, testid, attention = false }) {
  return (
    <div data-testid={testid} className={`pq-card min-w-0 p-3.5 sm:p-5 transition-colors ${attention ? "!border-[#E8C4BF] !bg-[#FBF2F0]" : "hover:border-[#D8A49B]/50"}`}>
      <p className="pq-eyebrow mb-2">{label}</p>
      <p className={`font-serif text-xl leading-tight sm:text-3xl tracking-tight tabular-nums ${attention ? "font-semibold text-[#913C36]" : "font-light text-[#2B1B17]"}`}>{value}</p>
      {sub && <p className="text-xs text-[#78665E] mt-1">{sub}</p>}
    </div>
  );
}

export function RecordCell({ label, primary, actions, amount = false, className = "", children }) {
  return (
    <td className={`pq-td ${className}`} role="cell" data-primary={primary || undefined} data-actions={actions || undefined}>
      {!primary && !actions && <span aria-hidden="true" className="pq-record-label sm:hidden">{label}</span>}
      <div className={`min-w-0 ${amount ? "pq-amount" : ""}`}>{children}</div>
    </td>
  );
}

export function Field({ label, children, testid }) {
  return (
    <div className="min-w-0" data-testid={testid}>
      <label className="pq-label">{label}</label>
      {children}
    </div>
  );
}

// A clean multi-select: click a chip to add/remove it from the selection.
// Used for order flavors/fillings/frostings, which can be one or many.
export function MultiSelectChips({ label, options, selected, onChange, testid, emptyHint }) {
  const toggle = (name) => {
    onChange(selected.includes(name) ? selected.filter((s) => s !== name) : [...selected, name]);
  };
  return (
    <div className="min-w-0" data-testid={testid}>
      <label className="pq-label">{label}</label>
      {options.length === 0 ? (
        <p className="text-xs text-[#B9ABA2] mt-1">{emptyHint || "None active yet — add some in the catalog."}</p>
      ) : (
        <div className="flex flex-wrap gap-2 mt-1.5">
          {options.map((opt) => {
            const active = selected.includes(opt.name);
            return (
              <button
                type="button"
                key={opt.id}
                onClick={() => toggle(opt.name)}
                aria-pressed={active}
                data-testid={`${testid}-opt-${opt.id}`}
                className={`max-w-full min-h-10 sm:min-h-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  active ? "bg-[#2B1B17] text-[#FAF8F5] border-[#2B1B17]" : "border-[#EDE5DE] text-[#5A483E] hover:border-[#D8A49B]"
                }`}
              >
                {opt.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
