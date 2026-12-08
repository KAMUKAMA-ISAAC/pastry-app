import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { money } from "../lib/api";
import { EmptyState, PageHeader, RecordCell } from "../components/ui-bits";

export default function Receipts() {
  const [items, setItems] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/receipts").then((r) => setItems(r.data)).catch(() => {});
  }, []);

  return (
    <div data-testid="receipts-page">
      <PageHeader eyebrow="Stationery" title="Receipts" testid="receipts-header" />
      {!items ? (
        <div className="pq-card h-64 animate-pulse" />
      ) : items.length === 0 ? (
        <EmptyState testid="receipts-empty" title="No receipts yet"
          hint="A branded receipt is generated automatically every time you record a payment." />
      ) : (
        <div className="pq-card overflow-x-auto" data-testid="receipts-table">
          <table role="table" className="pq-record-table w-full">
            <thead role="rowgroup" className="border-b border-[#EDE5DE] bg-[#FDFBF7]">
              <tr role="row"><th scope="col" role="columnheader" className="pq-th">Receipt</th><th scope="col" role="columnheader" className="pq-th">Date</th><th scope="col" role="columnheader" className="pq-th">Client</th><th scope="col" role="columnheader" className="pq-th">Order</th><th scope="col" role="columnheader" className="pq-th">Amount</th><th scope="col" role="columnheader" className="pq-th"></th></tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-[#F2EAE1]">
              {items.map((r) => (
                <tr role="row" key={r.id} onClick={() => navigate(`/receipts/${r.id}`)} className="hover:bg-[#FDFBF7] cursor-pointer transition-colors" data-testid={`receipt-row-${r.receipt_number}`}>
                  <RecordCell primary className="font-semibold text-[#2B1B17]">{r.receipt_number}</RecordCell>
                  <RecordCell label="Date">{r.created_at?.slice(0, 10)}</RecordCell>
                  <RecordCell label="Client">{r.client_name}</RecordCell>
                  <RecordCell label="Order">{r.order_number}</RecordCell>
                  <RecordCell label="Amount" className="font-medium">{money(r.amount)}</RecordCell>
                  <RecordCell actions className="text-[#B76E60] text-xs font-semibold"><Link to={`/receipts/${r.id}`} onClick={(event) => event.stopPropagation()}>View receipt</Link></RecordCell>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
