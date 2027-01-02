import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ImagePlus } from "lucide-react";
import api, { fmtErr } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Field, MultiSelectChips, PageHeader } from "../components/ui-bits";

const EMPTY = {
  client_id: "", category: "normal", cake_type: "", flavors: [], fillings: [], frostings: [],
  size: "", tiers: 1, colors: "", theme: "", message: "", decorations: "", quantity: 1,
  special_requests: "", date_needed: "", time_needed: "", fulfillment: "pickup",
  delivery_location: "", point_of_contact: "", total_price: "", status: "Inquiry", design_category: "",
  internal_notes: "", client_instructions: "", design_notes: "",
};

const orderDrafts = new Map();

const SMALL_CAKE_STEPS = ["Client Details", "Cake Details", "Schedule"];

export default function OrderForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, can, smallCakeWorkflow } = useAuth();
  const canPrice = can("managePrices");
  const canPay = can("managePayments");
  const [searchParams] = useSearchParams();
  const canSmallCakes = can("manageSmallCakes");
  const categoryFromLink = searchParams.get("category");
  const draftKey = JSON.stringify([user?.id || user?.email, categoryFromLink === "normal" && canSmallCakes ? "small" : "main"]);
  const [pendingDraft, setPendingDraft] = useState(() => !isEdit ? orderDrafts.get(draftKey) || null : null);
  const [form, setForm] = useState({
    ...EMPTY,
    category: !smallCakeWorkflow || (canSmallCakes && categoryFromLink === "normal") ? "normal" : "wedding_intro",
    client_id: searchParams.get("client") || "",
  });
  const smallCake = smallCakeWorkflow && form.category === "normal" && canSmallCakes;
  const canPriceSmallCake = smallCake && can("manageSmallCakePrices");
  const [step, setStep] = useState(1);
  const [loaded, setLoaded] = useState(!isEdit);
  const [loadError, setLoadError] = useState(false);
  const [referencePhoto, setReferencePhoto] = useState(null);
  const [referencePreview, setReferencePreview] = useState("");
  const referenceInput = useRef(null);
  const [clients, setClients] = useState([]);
  const [flavorOpts, setFlavorOpts] = useState([]);
  const [fillingOpts, setFillingOpts] = useState([]);
  const [frostingOpts, setFrostingOpts] = useState([]);
  const [types, setTypes] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [designCats, setDesignCats] = useState([]);
  const [meta, setMeta] = useState(null);
  const [clientMode, setClientMode] = useState("existing");
  const [newClient, setNewClient] = useState({ full_name: "", phone: "", whatsapp: "", email: "", address: "" });
  const [initialPayment, setInitialPayment] = useState({ amount: "", method: "Cash", reference: "", notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {

    api.get("/catalog/flavors").then((r) => setFlavorOpts(r.data.filter((x) => x.active))).catch(() => {});
    api.get("/catalog/fillings").then((r) => setFillingOpts(r.data.filter((x) => x.active))).catch(() => {});
    api.get("/catalog/frostings").then((r) => setFrostingOpts(r.data.filter((x) => x.active))).catch(() => {});
    api.get("/catalog/cake-types").then((r) => setTypes(r.data.filter((x) => x.active))).catch(() => {});
    api.get("/catalog/cake-sizes").then((r) => setSizes(r.data.filter((x) => x.active))).catch(() => {});
    api.get("/catalog/design-categories").then((r) => setDesignCats(r.data.filter((x) => x.active))).catch(() => {});
    api.get("/orders/meta").then((r) => setMeta(r.data)).catch(() => {});
    if (isEdit) {
      api.get(`/orders/${id}`).then((r) => {
        const o = r.data.order;
        setForm({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, o[k] ?? EMPTY[k]])) });
        setLoaded(true);
      }).catch(() => setLoadError(true));
    }
  }, [id, isEdit]);

  useEffect(() => {
    api.get(`/clients?limit=1000${smallCake ? "&scope=small" : ""}`).then((r) => setClients(r.data.items)).catch(() => {});
  }, [smallCake]);

  useEffect(() => {
    if (!referencePhoto) {
      setReferencePreview("");
      return;
    }
    const url = URL.createObjectURL(referencePhoto);
    setReferencePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [referencePhoto]);

  const backToOrders = () => {
    if (!isEdit && !pendingDraft) orderDrafts.set(draftKey, { form, step, clientMode, newClient, initialPayment, referencePhoto });
    navigate(smallCake ? "/orders?category=normal" : "/orders");
  };
  const resumeDraft = () => {
    setForm(pendingDraft.form);
    setStep(pendingDraft.step);
    setClientMode(pendingDraft.clientMode);
    setNewClient(pendingDraft.newClient);
    setInitialPayment(pendingDraft.initialPayment);
    setReferencePhoto(pendingDraft.referencePhoto);
    setPendingDraft(null);
  };
  const discardDraft = () => {
    orderDrafts.delete(draftKey);
    setPendingDraft(null);
  };
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const gotoStep = (nextStep) => {
    setStep(nextStep);
    window.scrollTo(0, 0);
  };
  const clientPhone = clientMode === "new" ? newClient.phone : clients.find((client) => client.id === form.client_id)?.phone;
  const contactDigits = form.point_of_contact.replace(/\D/g, "");
  const contactValid = /^[+\d\s().-]+$/.test(form.point_of_contact)
    && contactDigits.length >= 7 && contactDigits.length <= 15;
  const uploadReference = async (orderId) => {
    if (!referencePhoto) return;
    const data = new FormData();
    data.append("file", referencePhoto);
    try {
      await api.post(`/orders/${orderId}/images?kind=reference`, data);
    } catch {
      toast.error("Order saved. Add the reference photo again from the order page.");
    }
  };
  const valid = useMemo(
    () => (clientMode === "existing" ? form.client_id : newClient.full_name.trim()) && form.date_needed && (!canPrice || form.total_price !== ""),
    [clientMode, form.client_id, form.date_needed, form.total_price, newClient.full_name, canPrice]
  );

  const submit = async (e) => {
    e.preventDefault();
    if (smallCake && step < 3) {
      if (step === 1 && !(clientMode === "existing" ? form.client_id : newClient.full_name.trim())) {
        return toast.error("Choose a client or enter their name.");
      }
      if (step === 1 && form.point_of_contact.trim() && !contactValid) {
        return toast.error("Enter a valid phone number for the point of contact.");
      }
      return gotoStep(step + 1);
    }
    if (smallCake && form.fulfillment === "delivery" && !contactValid) {
      gotoStep(1);
      return toast.error("Enter the delivery recipient’s phone number.");
    }
    if (canPriceSmallCake && form.total_price !== "" && (!Number.isFinite(Number(form.total_price)) || Number(form.total_price) < 0)) {
      gotoStep(2);
      return toast.error("Enter a valid cake price.");
    }
    if (!valid) return toast.error(canPrice ? "Please complete client, date needed and total price." : "Please complete client and date needed.");
    setSaving(true);
    const payload = {
      ...form,
      total_price: Number(form.total_price) || 0,
      tiers: Number(form.tiers) || 1,
      quantity: Number(form.quantity) || 1,
      client_id: clientMode === "existing" ? form.client_id : null,
      new_client: clientMode === "new" ? newClient : null,
      initial_payment: canPay && !isEdit && Number(initialPayment.amount) > 0
        ? { ...initialPayment, amount: Number(initialPayment.amount) } : null,
    };
    if (!canPrice && !canPriceSmallCake) delete payload.total_price;
    if (!smallCake) delete payload.point_of_contact;
    try {
      const res = isEdit ? await api.put(`/orders/${id}`, payload) : await api.post("/orders", payload);
      toast.success(isEdit ? "Order updated" : `Order ${res.data.order_number} created`);
      const orderId = isEdit ? id : res.data.id;
      if (!isEdit) orderDrafts.delete(draftKey);
      await uploadReference(orderId);
      navigate(`/orders/${orderId}`);
    } catch (err) {
      toast.error(fmtErr(err));
    } finally {
      setSaving(false);
    }
  };

  const orderNotes = (
          <div className="grid gap-4">
            <Field label="Client instructions"><textarea value={form.client_instructions} onChange={(e) => set("client_instructions", e.target.value)} className="pq-input" rows={2} data-testid="order-client-instructions" /></Field>
            <Field label="Design notes"><textarea value={form.design_notes} onChange={(e) => set("design_notes", e.target.value)} className="pq-input" rows={2} data-testid="order-design-notes" /></Field>
            <Field label="Internal notes"><textarea value={form.internal_notes} onChange={(e) => set("internal_notes", e.target.value)} className="pq-input" rows={2} data-testid="order-internal-notes" /></Field>
          </div>
  );

  if (loadError) return <p className="text-sm text-[#78665E]" role="alert">This order is unavailable.</p>;
  if (!loaded) return <p className="text-sm text-[#78665E]" role="status">Loading order…</p>;

  return (
    <div data-testid="order-form-page" className="max-w-4xl">
      <PageHeader title={smallCake ? (isEdit ? "Edit Small Cake Order" : "New Small Cake Order") : (isEdit ? "Edit Cake Order" : "New Cake Order")} testid="order-form-header" />
      <button type="button" onClick={backToOrders} className="pq-btn-outline mb-5 !py-3" disabled={saving}>← Back to Orders</button>
      {pendingDraft ? (
        <section className="pq-card p-5">
          <h2 className="font-serif text-xl mb-2">Unfinished order</h2>
          <p className="text-sm mb-4">Resume your previous order or discard it and start again.</p>
          <div className="flex gap-3">
            <button type="button" onClick={resumeDraft} className="pq-btn-rose">Resume Draft</button>
            <button type="button" onClick={discardDraft} className="pq-btn-outline">Discard Draft</button>
          </div>
        </section>
      ) : <>
      {smallCake && (
        <ol aria-label="Order progress" className="mb-5 grid grid-cols-3 gap-2 sm:gap-4">
          {SMALL_CAKE_STEPS.map((label, index) => (
            <li key={label} aria-current={step === index + 1 ? "step" : undefined}
              className={`border-b-2 pb-2 text-xs font-medium leading-tight sm:text-sm ${step === index + 1 ? "border-[#B76E60] text-[#2B1B17]" : "border-[#EDE5DE] text-[#78665E]"}`}>
              {index + 1}. {label}
            </li>
          ))}
        </ol>
      )}
      <form onSubmit={submit} className="space-y-8" data-testid="order-form">
        <section className="pq-card p-4 sm:p-6" hidden={smallCake && step !== 1}>
          <p className="pq-eyebrow mb-4">{smallCake ? "Client Details" : "Step 1 — Client"}</p>
          <div className="flex gap-2 mb-4">
            <button type="button" onClick={() => setClientMode("existing")} data-testid="client-mode-existing"
              className={`pq-btn !py-2 text-xs ${clientMode === "existing" ? "bg-[#2B1B17] text-[#FAF8F5]" : "border border-[#EDE5DE] text-[#5A483E]"}`}>Existing client</button>
            <button type="button" onClick={() => setClientMode("new")} data-testid="client-mode-new"
              className={`pq-btn !py-2 text-xs ${clientMode === "new" ? "bg-[#2B1B17] text-[#FAF8F5]" : "border border-[#EDE5DE] text-[#5A483E]"}`}>New client</button>
          </div>
          {clientMode === "existing" ? (
            <Field label="Select client">
              <select value={form.client_id} onChange={(e) => set("client_id", e.target.value)} className="pq-input" data-testid="order-client-select">
                <option value="">Choose a client…</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name} {c.phone ? `· ${c.phone}` : ""}</option>)}
              </select>
            </Field>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Full name *"><input value={newClient.full_name} onChange={(e) => setNewClient({ ...newClient, full_name: e.target.value })} className="pq-input" data-testid="new-client-name" /></Field>
              <Field label="Phone"><input value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} className="pq-input" data-testid="new-client-phone" /></Field>
              {!smallCake && (
                <>
                  <Field label="WhatsApp"><input value={newClient.whatsapp} onChange={(e) => setNewClient({ ...newClient, whatsapp: e.target.value })} className="pq-input" data-testid="new-client-whatsapp" /></Field>
                  <Field label="Email"><input type="email" value={newClient.email} onChange={(e) => setNewClient({ ...newClient, email: e.target.value })} className="pq-input" data-testid="new-client-email" /></Field>
                </>
              )}
              <Field label="Address / location"><input value={newClient.address} onChange={(e) => setNewClient({ ...newClient, address: e.target.value })} className="pq-input sm:col-span-2" data-testid="new-client-address" /></Field>
            </div>
          )}
          {smallCake && (
            <div className="mt-4">
              <Field label="Point of Contact">
                <input type="tel" value={form.point_of_contact} onChange={(e) => set("point_of_contact", e.target.value)}
                  className="pq-input" placeholder="Recipient’s phone number" data-testid="order-point-of-contact" />
              </Field>
              {clientPhone && (
                <button type="button" className="mt-1 text-xs font-medium text-[#78665E] underline underline-offset-4" onClick={() => set("point_of_contact", clientPhone)}>
                  Use client’s number
                </button>
              )}
            </div>
          )}
        </section>

        <section className="pq-card p-4 sm:p-6" hidden={smallCake && step !== 2}>
          <p className="pq-eyebrow mb-4">{smallCake ? "Cake Details" : "Step 2 — Cake Details"}</p>
          {!smallCake && !smallCakeWorkflow && (!isEdit || !smallCakeWorkflow) && canSmallCakes && <div className="grid sm:grid-cols-2 gap-4 mb-4">
            {[
              { id: "wedding_intro", label: "Wedding & Introduction", desc: "Multi-tier couture centerpieces" },
              { id: "normal", label: "Normal (Small Cakes)", desc: "Birthdays, celebrations & bento cakes" },
            ].map((c) => (
              <button type="button" key={c.id} onClick={() => { set("category", c.id); gotoStep(1); }} data-testid={`order-category-${c.id}`}
                className={`text-left rounded-xl border p-4 transition-colors ${form.category === c.id ? "border-[#B76E60] bg-[#F7EBE8]" : "border-[#EDE5DE] hover:border-[#D8A49B]"}`}>
                <p className="font-serif text-lg text-[#2B1B17]">{c.label}</p>
                <p className="text-xs text-[#78665E] mt-0.5">{c.desc}</p>
              </button>
            ))}
          </div>}
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Cake type">
              <select value={form.cake_type} onChange={(e) => set("cake_type", e.target.value)} className="pq-input" data-testid="order-cake-type">
                <option value="">Select…</option>
                {smallCakeWorkflow && !smallCake ? [...new Set(["Wedding", "Introduction", ...(isEdit && form.cake_type ? [form.cake_type] : [])])].map((name) => <option key={name} value={name}>{name}</option>) : types.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
              </select>
            </Field>
            <Field label={smallCake ? "Size (optional)" : "Size"}>
              <select value={form.size} onChange={(e) => set("size", e.target.value)} className="pq-input" data-testid="order-size">
                <option value="">Select…</option>
                {form.size && !sizes.some((size) => size.name === form.size) && <option value={form.size}>{form.size}</option>}
                {sizes.map((size) => <option key={size.id} value={size.name}>{size.name}</option>)}
              </select>
            </Field>
            {canPriceSmallCake && (
              <Field label="Cake Price (UGX)">
                <input type="number" min="0" step="1" inputMode="numeric" value={form.total_price || ""}
                  onChange={(e) => set("total_price", e.target.value)} className="pq-input" data-testid="order-small-cake-price" />
              </Field>
            )}
            {!smallCake && (<Field label="Tiers"><input type="number" min="1" value={form.tiers} onChange={(e) => set("tiers", e.target.value)} className="pq-input" data-testid="order-tiers" /></Field>)}
            <Field label="Colors"><input value={form.colors} onChange={(e) => set("colors", e.target.value)} className="pq-input" placeholder="e.g. blush, ivory" data-testid="order-colors" /></Field>
            <Field label="Theme"><input value={form.theme} onChange={(e) => set("theme", e.target.value)} className="pq-input" data-testid="order-theme" /></Field>
            <Field label="Quantity"><input type="number" min="1" value={form.quantity} onChange={(e) => set("quantity", e.target.value)} className="pq-input" data-testid="order-quantity" /></Field>
            <Field label={smallCake ? "Cake Message (optional)" : "Cake message"}><input value={form.message} onChange={(e) => set("message", e.target.value)} className="pq-input sm:col-span-2" placeholder='e.g. "Happy 30th, Sarah"' data-testid="order-message" /></Field>
            {!smallCake && (<Field label="Design category">
              <select value={form.design_category} onChange={(e) => set("design_category", e.target.value)} className="pq-input" data-testid="order-design-category">
                <option value="">Select…</option>
                {designCats.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
              </select>
            </Field>)}
            {!smallCake && (<Field label="Decorations"><input value={form.decorations} onChange={(e) => set("decorations", e.target.value)} className="pq-input sm:col-span-2" data-testid="order-decorations" /></Field>)}
            {!smallCake && (
              <Field label="Special requests"><textarea value={form.special_requests} onChange={(e) => set("special_requests", e.target.value)} className="pq-input sm:col-span-3" rows={2} data-testid="order-special-requests" /></Field>
            )}
          </div>
          {smallCake ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <MultiSelectChips label="Flavors (one or more)" options={flavorOpts} selected={form.flavors}
                onChange={(v) => set("flavors", v)} testid="order-flavors" />
              <Field label="Preferred Design (optional)">
                <input value={form.design_notes} onChange={(e) => set("design_notes", e.target.value)}
                  className="pq-input" data-testid="order-preferred-design" />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Notes">
                  <textarea value={form.special_requests} onChange={(e) => set("special_requests", e.target.value)}
                    className="pq-input" rows={2} data-testid="order-special-requests" />
                </Field>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 mt-4 pt-4 border-t border-[#F2EAE1]">
              <MultiSelectChips label="Flavors (one or more)" options={flavorOpts} selected={form.flavors}
                onChange={(v) => set("flavors", v)} testid="order-flavors" />
              <MultiSelectChips label="Fillings (one or more)" options={fillingOpts} selected={form.fillings}
                onChange={(v) => set("fillings", v)} testid="order-fillings" />
              <MultiSelectChips label="Frostings (one or more)" options={frostingOpts} selected={form.frostings}
                onChange={(v) => set("frostings", v)} testid="order-frostings" />
            </div>
          )}
          {smallCake && (
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[#EDE5DE] bg-[#FAF8F5] p-3 sm:p-4">
              {referencePreview ? (
                <img src={referencePreview} alt="Selected reference photo" className="size-16 rounded-lg object-cover" />
              ) : (
                <span className="grid size-16 shrink-0 place-items-center rounded-lg bg-[#F2EAE1] text-[#78665E]" aria-hidden="true">
                  <ImagePlus size={22} strokeWidth={1.5} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-medium text-[#2B1B17]">Reference Photo <span className="text-xs font-normal text-[#78665E]">(optional)</span></p>
                {referencePhoto && <p className="mt-1 truncate text-xs text-[#78665E]">{referencePhoto.name}</p>}
              </div>
              <div className="flex w-full items-center gap-3 sm:w-auto">
                <input ref={referenceInput} id="order-reference-photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif"
                  className="peer sr-only" data-testid="order-reference-photo" onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) || file.size > 10 * 1024 * 1024) {
                      e.target.value = "";
                      return toast.error("Choose a JPG, PNG, WebP or GIF under 10 MB.");
                    }
                    setReferencePhoto(file);
                  }} />
                <label htmlFor="order-reference-photo"
                  className="pq-btn-outline min-h-11 cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                  {referencePhoto ? "Change photo" : "Add photo"}
                </label>
                {referencePhoto && (
                  <button type="button" className="min-h-11 text-sm text-[#78665E] underline underline-offset-4" onClick={() => {
                    setReferencePhoto(null);
                    referenceInput.current.value = "";
                  }}>Remove</button>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="pq-card p-4 sm:p-6" hidden={smallCake && step !== 3}>
          <p className="pq-eyebrow mb-4">{smallCake ? "Schedule" : "Step 3 — Schedule & Fulfilment"}</p>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Date needed *"><input type="date" value={form.date_needed} onChange={(e) => set("date_needed", e.target.value)} className="pq-input" data-testid="order-date-needed" /></Field>
            <Field label="Time needed"><input type="time" value={form.time_needed} onChange={(e) => set("time_needed", e.target.value)} className="pq-input" data-testid="order-time-needed" /></Field>
            <Field label="Pickup or delivery">
              <select value={form.fulfillment} onChange={(e) => set("fulfillment", e.target.value)} className="pq-input" data-testid="order-fulfillment">
                <option value="pickup">Pickup</option>
                <option value="delivery">Delivery</option>
              </select>
            </Field>
            {form.fulfillment === "delivery" && (
              <Field label="Delivery location"><input value={form.delivery_location} onChange={(e) => set("delivery_location", e.target.value)} className="pq-input sm:col-span-2" data-testid="order-delivery-location" /></Field>
            )}
            {!smallCake && (
              <Field label="Order status">
                <select value={form.status} onChange={(e) => set("status", e.target.value)} className="pq-input" data-testid="order-status">
                  {meta?.statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
            )}
          </div>
        </section>

        {canPrice && <section className="pq-card p-4 sm:p-6">
          <p className="pq-eyebrow mb-4">Step 4 — Pricing {isEdit || !canPay ? "" : "& First Payment"}</p>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Total agreed price (UGX) *">
              <input type="number" min="0" value={form.total_price} onChange={(e) => set("total_price", e.target.value)} className="pq-input" placeholder="350000" data-testid="order-total-price" />
            </Field>
            {!isEdit && canPay && (
              <>
                <Field label="Payment received now (optional)">
                  <input type="number" min="0" value={initialPayment.amount} onChange={(e) => setInitialPayment({ ...initialPayment, amount: e.target.value })} className="pq-input" placeholder="100000" data-testid="order-initial-payment" />
                </Field>
                <Field label="Payment method">
                  <select value={initialPayment.method} onChange={(e) => setInitialPayment({ ...initialPayment, method: e.target.value })} className="pq-input" data-testid="order-initial-method">
                    {["Cash", "Mobile Money", "Bank", "Card", "Other"].map((m) => <option key={m}>{m}</option>)}
                  </select>
                </Field>
                <Field label="Payment reference"><input value={initialPayment.reference} onChange={(e) => setInitialPayment({ ...initialPayment, reference: e.target.value })} className="pq-input" data-testid="order-initial-reference" /></Field>
              </>
            )}
          </div>
        </section>}

        {!smallCake && (
          <section className="pq-card p-4 sm:p-6">
            <p className="pq-eyebrow mb-4">Step {canPrice ? 5 : 4} — Notes</p>
            {orderNotes}
            <p className="text-xs text-[#78665E] mt-4">Reference and final confirmed design images are uploaded on the order page after saving.</p>
          </section>
        )}

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 pb-4 sm:pb-8">
          {smallCake && step > 1 && (
            <button type="button" disabled={saving} onClick={() => gotoStep(step - 1)} className="pq-btn-outline">Back</button>
          )}
          <button type="submit" disabled={saving || ((!smallCake || step === 3) && !valid)}
            className="pq-btn-primary max-sm:flex-1" data-testid="order-submit-btn">
            {saving ? "Saving…" : smallCake && step < 3 ? "Next" : isEdit ? "Save changes" : smallCake ? "Save order" : "Confirm & Create Order"}
          </button>
          <button type="button" onClick={() => navigate(-1)} className="pq-btn-outline" data-testid="order-cancel-btn">Cancel</button>
        </div>
      </form>
      </>}
    </div>
  );
}
