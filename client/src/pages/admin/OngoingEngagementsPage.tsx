import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AlertCircle, Loader2, RefreshCw, X } from "lucide-react";
import {
    adminUpdateOngoingEngagementStatus,
    getAdminOngoingEngagements,
    type AdminOngoingEngagementItem,
    type AdminOngoingEngagementStatus,
} from "../../features/admin/adminManagementApi";

type ToastContext = { showToast: (message: string, type?: "success" | "error" | "info") => void };
const controlClass = "rounded-lg border border-[#E9E5DD] bg-white dark:bg-[#131B29] px-3 py-2 text-sm text-[#101F30] dark:border-[#1E344F] dark:bg-[#101F30] dark:text-[#F8F6F1]";
const cardClass = "rounded-xl border border-[#E9E5DD] bg-white dark:bg-[#131B29] p-4 dark:border-[#1E344F] dark:bg-[#101F30]";
const STATUSES: Array<AdminOngoingEngagementStatus | "ALL"> = ["ALL", "ACTIVE", "PAUSED", "COMPLETED", "TERMINATED", "CANCELLED"];

function personName(person: AdminOngoingEngagementItem["customerId"]) {
    return typeof person === "string" ? person : person.fullName || "Unknown";
}
function dateText(value?: string) {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString("en-IN");
}
function transitions(status: AdminOngoingEngagementStatus): AdminOngoingEngagementStatus[] {
    if (status === "ACTIVE") return ["PAUSED", "COMPLETED", "TERMINATED", "CANCELLED"];
    if (status === "PAUSED") return ["ACTIVE", "COMPLETED", "TERMINATED", "CANCELLED"];
    return [];
}

export const OngoingEngagementsPage: React.FC = () => {
    const { showToast } = useOutletContext<ToastContext>();
    const [items, setItems] = useState<AdminOngoingEngagementItem[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState("ALL");
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selected, setSelected] = useState<AdminOngoingEngagementItem | null>(null);
    const [nextStatus, setNextStatus] = useState<AdminOngoingEngagementStatus | "">("");
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const result = await getAdminOngoingEngagements({ status, search: search || undefined, page, limit: 10 });
            setItems(result.items);
            setTotal(result.pagination.total);
        } catch (err) {
            const message = err instanceof Error ? err.message : "Unable to load ongoing engagements.";
            setError(message);
            showToast(message, "error");
        } finally {
            setLoading(false);
        }
    }, [status, search, page, showToast]);

    useEffect(() => { void load(); }, [load]);

    const updateStatus = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!selected || !nextStatus || reason.trim().length < 3) return;
        setBusy(true);
        try {
            await adminUpdateOngoingEngagementStatus(selected.engagementId, { status: nextStatus, reason: reason.trim() });
            showToast("Engagement status updated and audit logged.", "success");
            setSelected(null);
            setReason("");
            setNextStatus("");
            await load();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Unable to update engagement status.", "error");
        } finally {
            setBusy(false);
        }
    };

    return <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-[#101F30] dark:text-[#F8F6F1]">Ongoing Engagements</h1><p className="mt-1 text-sm text-[#576561] dark:text-[#B3C1BD]">Operational status oversight for customer selected agreements.</p></div><button onClick={() => void load()} className={`${controlClass} inline-flex items-center gap-2`}><RefreshCw size={15} /> Refresh</button></header>
        <section className={`${cardClass} grid gap-3 sm:grid-cols-2`} aria-label="Engagement filters">
            <label><span className="sr-only">Search engagements</span><input className={`${controlClass} w-full`} value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} placeholder="Search engagement ID or service" /></label>
            <label><span className="sr-only">Engagement status</span><select className={`${controlClass} w-full`} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>{STATUSES.map((value) => <option key={value} value={value}>{value === "ALL" ? "All statuses" : value}</option>)}</select></label>
        </section>
        {error && <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={17} />{error}<button className="ml-auto underline" onClick={() => void load()}>Retry</button></div>}
        <section className={`${cardClass} overflow-x-auto`}>
            <table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="border-b border-[#E9E5DD] text-xs uppercase tracking-wide text-[#83918D] dark:border-[#1E344F]">{["Engagement", "Customer", "Provider", "Requirements", "Agreed terms", "Schedule", "Dates", "Status", ""].map((heading) => <th className="px-3 py-3" key={heading}>{heading}</th>)}</tr></thead>
                <tbody>{loading ? <tr><td colSpan={9} className="py-12 text-center text-[#83918D]"><Loader2 className="mx-auto mb-2 animate-spin" />Loading engagements…</td></tr> : items.length === 0 ? <tr><td colSpan={9} className="py-12 text-center text-[#83918D]">No ongoing engagements found.</td></tr> : items.map((item) => <tr key={item._id} className="border-b border-[#F0EDE7] dark:border-[#1E344F]"><td className="px-3 py-3 font-mono text-xs">{item.engagementId}</td><td className="px-3 py-3">{personName(item.customerId)}</td><td className="px-3 py-3">{personName(item.providerId)}</td><td className="px-3 py-3">{item.serviceSnapshot.serviceName}</td><td className="px-3 py-3">{item.agreedPrice} / {item.pricingBasis}</td><td className="px-3 py-3">{item.agreedFrequency}<div className="text-xs text-[#83918D]">{item.recurringSchedule.preferredTimeWindow}</div></td><td className="px-3 py-3">{dateText(item.startDate)} – {dateText(item.endDate)}</td><td className="px-3 py-3"><span className="rounded-full bg-[#C6A56B]/15 px-2 py-1 text-[11px] font-bold">{item.status}</span></td><td className="px-3 py-3"><button className="font-semibold text-[#9E7F46] underline" onClick={() => { setSelected(item); setNextStatus(""); setReason(""); }}>Inspect</button></td></tr>)}</tbody>
            </table>
            <div className="flex items-center justify-between gap-2 pt-4 text-sm text-[#576561] dark:text-[#B3C1BD]"><span>{total.toLocaleString("en-IN")} engagements</span><div className="flex items-center gap-3"><button disabled={page <= 1 || loading} className={`${controlClass} disabled:opacity-40`} onClick={() => setPage((p) => p - 1)}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(total / 10))}</span><button disabled={page >= Math.ceil(total / 10) || loading} className={`${controlClass} disabled:opacity-40`} onClick={() => setPage((p) => p + 1)}>Next</button></div></div>
        </section>

        {selected && <div className="fixed inset-0 z-[90] flex justify-end bg-[#1C1B18] dark:bg-[#D4AF37]/55" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section role="dialog" aria-modal="true" aria-label="Ongoing engagement details" className="h-full w-full max-w-2xl overflow-y-auto bg-[#F8F6F1] p-5 shadow-2xl dark:bg-[#1C1B18] dark:bg-[#D4AF37] sm:p-7">
            <div className="mb-5 flex items-start justify-between"><div><h2 className="text-xl font-bold">Engagement details</h2><p className="font-mono text-sm text-[#83918D]">{selected.engagementId}</p></div><button aria-label="Close engagement details" className={controlClass} onClick={() => setSelected(null)}><X size={18} /></button></div>
            <div className={`${cardClass} space-y-2 text-sm`}><p><b>Customer:</b> {personName(selected.customerId)}</p><p><b>Provider:</b> {personName(selected.providerId)}</p><p><b>Requirements:</b> {selected.serviceSnapshot.description || selected.serviceSnapshot.serviceName}</p><p><b>Agreed price:</b> {selected.agreedPrice} / {selected.pricingBasis}</p><p><b>Agreed terms:</b> {selected.termsAndConditions || "No separate terms recorded."}</p><p><b>Frequency:</b> {selected.agreedFrequency}</p><p><b>Schedule:</b> {selected.recurringSchedule.preferredDays.join(", ") || "—"} · {selected.recurringSchedule.preferredTimeWindow}</p><p><b>Duration per visit:</b> {selected.recurringSchedule.expectedDurationPerVisitMinutes ?? "—"} minutes</p><p><b>Start / end:</b> {dateText(selected.startDate)} / {dateText(selected.endDate)}</p><p><b>Current status:</b> {selected.status}</p></div>
            <div className={`${cardClass} mt-4`}><h3 className="mb-3 font-bold">Stored status history</h3>{selected.statusHistory?.length ? <ol className="space-y-3">{selected.statusHistory.map((entry, index) => <li className="border-l-2 border-[#C6A56B] pl-3" key={`${entry.changedAt}-${index}`}><p className="text-sm font-semibold">{entry.previousStatus} → {entry.nextStatus}</p><p className="text-xs text-[#83918D]">{dateText(entry.changedAt)} · {entry.changedByRole}{entry.reason ? ` · ${entry.reason}` : ""}</p></li>)}</ol> : <p className="text-sm text-[#83918D]">No stored status changes.</p>}</div>
            {transitions(selected.status).length > 0 && <form onSubmit={updateStatus} className={`${cardClass} mt-4 space-y-3`}><h3 className="font-bold">Authorized status action</h3><p className="text-xs text-[#83918D]">Agreed price and schedule are read-only. Status changes are recorded with a reason.</p><label className="block text-sm">New status<select required className={`${controlClass} mt-1 block w-full`} value={nextStatus} onChange={(e) => setNextStatus(e.target.value as AdminOngoingEngagementStatus | "")}><option value="">Choose status</option>{transitions(selected.status).map((value) => <option key={value}>{value}</option>)}</select></label><label className="block text-sm">Reason<textarea required minLength={3} maxLength={500} className={`${controlClass} mt-1 block min-h-20 w-full`} value={reason} onChange={(e) => setReason(e.target.value)} /></label><button disabled={busy || !nextStatus || reason.trim().length < 3} className="rounded-lg bg-[#101F30] px-4 py-2 text-sm font-bold text-white disabled:opacity-50 dark:bg-[#C6A56B] dark:text-[#101F30]">{busy ? "Saving…" : "Confirm status change"}</button></form>}
        </section></div>}
    </div>;
};

export default OngoingEngagementsPage;
