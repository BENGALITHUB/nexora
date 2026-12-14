import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AlertCircle, FileText, Loader2, RefreshCw, Search, X } from "lucide-react";
import {
    adminCancelOngoingEnquiry,
    adminExtendOngoingEnquiry,
    adminInviteProviderToOngoingEnquiry,
    adminRepostOngoingEnquiry,
    getAdminEligibleOngoingProviders,
    getAdminOngoingAttachmentAccess,
    getAdminOngoingEnquiries,
    getAdminOngoingEnquiryDetail,
    getAdminOngoingEnquiryOverview,
    type AdminOngoingEnquiryItem,
    type AdminOngoingEnquiryStatus,
    type AdminOngoingProposalItem,
} from "../../features/admin/adminManagementApi";

type ToastContext = { showToast: (message: string, type?: "success" | "error" | "info") => void };
type Detail = Awaited<ReturnType<typeof getAdminOngoingEnquiryDetail>>;
type Stats = Awaited<ReturnType<typeof getAdminOngoingEnquiryOverview>>;

const STATUS_OPTIONS: Array<AdminOngoingEnquiryStatus | "ALL"> = [
    "ALL", "OPEN", "RESPONSES_RECEIVED", "ENGAGEMENT_CREATED", "EXPIRED", "CANCELLED",
];
const controlClass = "rounded-lg border border-[#E9E5DD] bg-white dark:bg-[#131B29] px-3 py-2 text-sm text-[#101F30] dark:border-[#1E344F] dark:bg-[#101F30] dark:text-[#F8F6F1]";
const cardClass = "rounded-xl border border-[#E9E5DD] bg-white dark:bg-[#131B29] p-4 dark:border-[#1E344F] dark:bg-[#101F30]";

function personName(person: AdminOngoingEnquiryItem["customerId"] | AdminOngoingProposalItem["providerId"]) {
    return typeof person === "string" ? person : person.fullName || "Unknown";
}

function dateText(value?: string) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-IN");
}

export const OngoingEnquiriesPage: React.FC = () => {
    const { showToast } = useOutletContext<ToastContext>();
    const [items, setItems] = useState<AdminOngoingEnquiryItem[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const [locality, setLocality] = useState("");
    const [city, setCity] = useState("");
    const [pinCode, setPinCode] = useState("");
    const [status, setStatus] = useState("ALL");
    const [dispatchMode, setDispatchMode] = useState("ALL");
    const [createdFrom, setCreatedFrom] = useState("");
    const [createdTo, setCreatedTo] = useState("");
    const [expiresFrom, setExpiresFrom] = useState("");
    const [expiresTo, setExpiresTo] = useState("");
    const [sortBy, setSortBy] = useState<"createdAt" | "expiresAt">("createdAt");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
    const [detail, setDetail] = useState<Detail | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [action, setAction] = useState<"extend" | "cancel" | "repost" | "invite" | null>(null);
    const [reason, setReason] = useState("");
    const [extraDays, setExtraDays] = useState(7);
    const [providerSearch, setProviderSearch] = useState("");
    const [providerId, setProviderId] = useState("");
    const [eligibleProviders, setEligibleProviders] = useState<Awaited<ReturnType<typeof getAdminEligibleOngoingProviders>>>([]);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [result, overview] = await Promise.all([
                getAdminOngoingEnquiries({
                    search: search || undefined,
                    category: category || undefined,
                    locality: locality || undefined,
                    city: city || undefined,
                    pinCode: pinCode || undefined,
                    status,
                    dispatchMode,
                    createdFrom: createdFrom || undefined,
                    createdTo: createdTo || undefined,
                    expiresFrom: expiresFrom || undefined,
                    expiresTo: expiresTo || undefined,
                    sortBy,
                    sortOrder,
                    page,
                    limit: 10,
                }),
                getAdminOngoingEnquiryOverview(),
            ]);
            setItems(result.items);
            setTotal(result.pagination.total);
            setStats(overview);
        } catch (err) {
            const message = err instanceof Error ? err.message : "Unable to load ongoing enquiries.";
            setError(message);
            showToast(message, "error");
        } finally {
            setLoading(false);
        }
    }, [search, category, locality, city, pinCode, status, dispatchMode, createdFrom, createdTo, expiresFrom, expiresTo, sortBy, sortOrder, page, showToast]);

    useEffect(() => { void load(); }, [load]);

    const openDetail = async (item: AdminOngoingEnquiryItem) => {
        setDetailLoading(true);
        setDetail(null);
        setAction(null);
        try {
            setDetail(await getAdminOngoingEnquiryDetail(item.enquiryId));
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Unable to load enquiry details.", "error");
        } finally {
            setDetailLoading(false);
        }
    };

    useEffect(() => {
        if (!detail || action !== "invite") return;
        let cancelled = false;
        getAdminEligibleOngoingProviders(detail.enquiry.enquiryId, providerSearch)
            .then((providers) => { if (!cancelled) setEligibleProviders(providers); })
            .catch((err: unknown) => showToast(err instanceof Error ? err.message : "Unable to find eligible providers.", "error"));
        return () => { cancelled = true; };
    }, [detail, action, providerSearch, showToast]);

    const submitAction = async () => {
        if (!detail || !action || reason.trim().length < 3) return;
        setBusy(true);
        try {
            const id = detail.enquiry.enquiryId;
            if (action === "extend") await adminExtendOngoingEnquiry(id, { extraDays, reason: reason.trim() });
            if (action === "cancel") await adminCancelOngoingEnquiry(id, reason.trim());
            if (action === "repost") await adminRepostOngoingEnquiry(id, reason.trim());
            if (action === "invite") {
                if (!providerId) throw new Error("Choose an eligible provider first.");
                await adminInviteProviderToOngoingEnquiry(id, { providerId, reason: reason.trim() });
            }
            showToast("Admin action completed.", "success");
            setAction(null);
            setReason("");
            setProviderId("");
            await load();
            await openDetail(detail.enquiry);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "The admin action failed.", "error");
        } finally {
            setBusy(false);
        }
    };

    const openAttachment = async (attachmentId: string) => {
        if (!detail) return;
        try {
            const access = await getAdminOngoingAttachmentAccess(detail.enquiry.enquiryId, attachmentId);
            window.open(access.url, "_blank", "noopener,noreferrer");
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Attachment access failed.", "error");
        }
    };

    const statsCards = useMemo(() => stats ? [
        ["Total enquiries", stats.totalEnquiries], ["Open", stats.openEnquiries],
        ["Receiving proposals", stats.receivingProposals], ["Engagements created", stats.confirmedEngagements],
        ["Expired", stats.expiredEnquiries], ["Cancelled", stats.cancelledEnquiries],
        ["No eligible providers", stats.noEligibleProviders], ["Proposals received", stats.totalProposalsReceived],
    ] as const : [], [stats]);

    const selected = detail?.enquiry;
    const canManageOpen = selected && ["OPEN", "RESPONSES_RECEIVED"].includes(selected.status);

    return (
        <div className="space-y-6">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-[#101F30] dark:text-[#F8F6F1]">Ongoing Service Enquiries</h1>
                    <p className="mt-1 text-sm text-[#576561] dark:text-[#B3C1BD]">Review recurring service requests, provider proposals, and enquiry activity.</p>
                </div>
                <button type="button" onClick={() => void load()} className={`${controlClass} inline-flex items-center gap-2`}><RefreshCw size={15} /> Refresh</button>
            </header>

            {statsCards.length > 0 && <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ongoing enquiry statistics">
                {statsCards.map(([label, value]) => <div className={cardClass} key={label}><p className="text-xs font-bold uppercase tracking-wide text-[#83918D]">{label}</p><p className="mt-2 text-2xl font-bold text-[#101F30] dark:text-[#F8F6F1]">{value.toLocaleString("en-IN")}</p></div>)}
            </section>}

            <section className={`${cardClass} space-y-3`} aria-label="Enquiry filters">
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <label className="relative"><span className="sr-only">Search enquiry ID or customer</span><Search size={16} className="absolute left-3 top-3 text-[#83918D]" /><input className={`${controlClass} w-full pl-9`} placeholder="Enquiry ID or customer" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} /></label>
                    <label><span className="sr-only">Service category</span><input className={`${controlClass} w-full`} placeholder="Service category" value={category} onChange={(e) => { setPage(1); setCategory(e.target.value); }} /></label>
                    <label><span className="sr-only">Location</span><input className={`${controlClass} w-full`} placeholder="Locality or city" value={locality} onChange={(e) => { setPage(1); setLocality(e.target.value); }} /></label>
                    <label><span className="sr-only">City</span><input className={`${controlClass} w-full`} placeholder="City" value={city} onChange={(e) => { setPage(1); setCity(e.target.value); }} /></label>
                    <label><span className="sr-only">PIN code</span><input inputMode="numeric" maxLength={6} className={`${controlClass} w-full`} placeholder="PIN code" value={pinCode} onChange={(e) => { setPage(1); setPinCode(e.target.value.replace(/\D/g, "")); }} /></label>
                    <label><span className="sr-only">Enquiry status</span><select className={`${controlClass} w-full`} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>{STATUS_OPTIONS.map((value) => <option key={value} value={value}>{value === "ALL" ? "All statuses" : value.replaceAll("_", " ")}</option>)}</select></label>
                    <label><span className="sr-only">Targeting mode</span><select className={`${controlClass} w-full`} value={dispatchMode} onChange={(e) => { setPage(1); setDispatchMode(e.target.value); }}><option value="ALL">All targeting modes</option><option value="DIRECT">Direct</option><option value="BROADCAST">Broadcast</option></select></label>
                    <label><span className="sr-only">Created from</span><input aria-label="Created from" type="date" className={`${controlClass} w-full`} value={createdFrom} onChange={(e) => { setPage(1); setCreatedFrom(e.target.value); }} /></label>
                    <label><span className="sr-only">Created to</span><input aria-label="Created to" type="date" className={`${controlClass} w-full`} value={createdTo} onChange={(e) => { setPage(1); setCreatedTo(e.target.value); }} /></label>
                    <label><span className="sr-only">Expiry from</span><input aria-label="Expiry from" type="date" className={`${controlClass} w-full`} value={expiresFrom} onChange={(e) => { setPage(1); setExpiresFrom(e.target.value); }} /></label>
                    <label><span className="sr-only">Expiry to</span><input aria-label="Expiry to" type="date" className={`${controlClass} w-full`} value={expiresTo} onChange={(e) => { setPage(1); setExpiresTo(e.target.value); }} /></label>
                    <label><span className="sr-only">Sort by</span><select className={`${controlClass} w-full`} value={sortBy} onChange={(e) => setSortBy(e.target.value as "createdAt" | "expiresAt")}><option value="createdAt">Sort by created</option><option value="expiresAt">Sort by expiry</option></select></label>
                    <label><span className="sr-only">Sort direction</span><select className={`${controlClass} w-full`} value={sortOrder} onChange={(e) => setSortOrder(e.target.value as "asc" | "desc")}><option value="desc">Newest first</option><option value="asc">Oldest first</option></select></label>
                </div>
            </section>

            {error && <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={17} />{error}<button className="ml-auto underline" onClick={() => void load()}>Retry</button></div>}

            <section className={`${cardClass} overflow-x-auto`}>
                <table className="w-full min-w-[850px] text-left text-sm">
                    <thead><tr className="border-b border-[#E9E5DD] text-xs uppercase tracking-wide text-[#83918D] dark:border-[#1E344F]">{["Enquiry", "Customer", "Service / location", "Targeting", "Proposals", "Status", "Expires", ""].map((heading) => <th className="px-3 py-3" key={heading}>{heading}</th>)}</tr></thead>
                    <tbody>{loading ? <tr><td colSpan={8} className="py-12 text-center text-[#83918D]"><Loader2 className="mx-auto mb-2 animate-spin" />Loading enquiries…</td></tr> : items.length === 0 ? <tr><td colSpan={8} className="py-12 text-center text-[#83918D]">No ongoing enquiries match these filters.</td></tr> : items.map((item) => <tr key={item._id} className="border-b border-[#F0EDE7] dark:border-[#1E344F]">
                        <td className="px-3 py-3 font-mono text-xs">{item.enquiryId}<div className="mt-1 font-sans text-[11px] text-[#83918D]">{dateText(item.createdAt)}</div></td>
                        <td className="px-3 py-3">{personName(item.customerId)}</td>
                        <td className="px-3 py-3"><strong>{item.serviceName}</strong><div className="text-xs text-[#83918D]">{item.categoryName} · {item.location.locality}, {item.location.pinCode}</div></td>
                        <td className="px-3 py-3">{item.dispatchMode}</td><td className="px-3 py-3">{item.proposalCount || 0} / {item.invitedCount || 0}</td>
                        <td className="px-3 py-3"><span className="rounded-full bg-[#C6A56B]/15 px-2 py-1 text-[11px] font-bold">{item.status.replaceAll("_", " ")}</span></td>
                        <td className="px-3 py-3 text-xs">{dateText(item.expiresAt)}</td><td className="px-3 py-3"><button className="font-semibold text-[#9E7F46] underline" onClick={() => void openDetail(item)}>Inspect</button></td>
                    </tr>)}</tbody>
                </table>
                <div className="flex items-center justify-between gap-2 pt-4 text-sm text-[#576561] dark:text-[#B3C1BD]">
                    <span>{total.toLocaleString("en-IN")} enquiries</span>
                    <div className="flex items-center gap-3"><button disabled={page <= 1 || loading} className={`${controlClass} disabled:opacity-40`} onClick={() => setPage((p) => p - 1)}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(total / 10))}</span><button disabled={page >= Math.ceil(total / 10) || loading} className={`${controlClass} disabled:opacity-40`} onClick={() => setPage((p) => p + 1)}>Next</button></div>
                </div>
            </section>

            {(detailLoading || detail) && <div className="fixed inset-0 z-[90] flex justify-end bg-[#1C1B18] dark:bg-[#D4AF37]/55" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
                <section role="dialog" aria-modal="true" aria-label="Ongoing enquiry details" className="h-full w-full max-w-3xl overflow-y-auto bg-[#F8F6F1] p-5 shadow-2xl dark:bg-[#1C1B18] dark:bg-[#D4AF37] sm:p-7">
                    <div className="mb-5 flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-[#101F30] dark:text-[#F8F6F1]">Enquiry details</h2><p className="font-mono text-sm text-[#83918D]">{selected?.enquiryId}</p></div><button aria-label="Close enquiry details" onClick={() => setDetail(null)} className={controlClass}><X size={18} /></button></div>
                    {detailLoading || !detail ? <div className="grid min-h-48 place-items-center"><Loader2 className="animate-spin" /></div> : <div className="space-y-5">
                        <div className={`${cardClass} grid gap-3 sm:grid-cols-2`}><p><b>Status:</b> {selected!.status}</p><p><b>Targeting:</b> {selected!.dispatchMode}</p><p><b>Customer:</b> {personName(selected!.customerId)}</p><p><b>Selected provider:</b> {personName(detail.responses.find((response) => response.status === "SELECTED")?.providerId || "Not selected")}</p><p><b>Service:</b> {selected!.categoryName} / {selected!.serviceName}</p><p><b>Location:</b> {selected!.location.address}, {selected!.location.locality}, {selected!.location.city || ""} {selected!.location.pinCode}</p><p><b>Schedule:</b> {selected!.frequency}, {selected!.preferredDays.join(", ") || "any day"}, {selected!.preferredTimeWindow}</p><p><b>Duration:</b> {selected!.durationType} · {selected!.startDate}{selected!.endDate ? ` to ${selected!.endDate}` : ""}</p><p><b>Expiry deadline:</b> {dateText(selected!.expiresAt)} · {selected!.extensionCount} extensions</p>{selected!.expiredAt && <p><b>Expiry recorded:</b> {dateText(selected!.expiredAt)}</p>}<p><b>Budget:</b> {selected!.budgetMin ?? "—"}–{selected!.budgetMax ?? "—"} {selected!.pricingBasis || ""}</p><p><b>Engagement:</b> {detail.engagement?.engagementId || "Not created"}</p>{selected!.repostedFromEnquiryObjectId && <p><b>Reposted from:</b> {selected!.repostedFromEnquiryObjectId}</p>}{selected!.repostHistory?.length ? <p><b>Repost history:</b> {selected!.repostHistory.length} stored record(s)</p> : null}<p className="sm:col-span-2"><b>Requirements:</b> {selected!.description}</p>{selected!.cancellationReason && <p className="sm:col-span-2"><b>Cancellation:</b> {selected!.cancellationReason} · {dateText(selected!.cancelledAt)}</p>}</div>

                        {!!selected!.attachments?.length && <div className={cardClass}><h3 className="mb-2 font-bold">Attachments</h3><div className="flex flex-wrap gap-2">{selected!.attachments.map((attachment) => <button key={attachment.attachmentId} onClick={() => void openAttachment(attachment.attachmentId)} className={`${controlClass} inline-flex items-center gap-2`}><FileText size={15} />{attachment.originalName || "Open attachment"}</button>)}</div><p className="mt-2 text-xs text-[#83918D]">Files open through time-limited authorized links.</p></div>}

                        <div className={cardClass}><h3 className="mb-3 font-bold">Invitations and proposals ({detail.responses.length})</h3>{detail.responses.length === 0 ? <p className="text-sm text-[#83918D]">No provider responses are stored.</p> : <div className="space-y-3">{detail.responses.map((response) => <article key={response._id} className="rounded-lg border border-[#E9E5DD] p-3 dark:border-[#1E344F]"><div className="flex flex-wrap justify-between gap-2"><strong>{personName(response.providerId)}</strong><span className="text-xs font-bold">{response.status}</span></div><p className="mt-1 text-sm">{response.proposedRate !== undefined ? `${response.proposedRate} · ${response.pricingBasis || ""}` : "No proposal submitted"}</p>{response.proposedSchedule && <p className="text-sm">{response.proposedSchedule}</p>}{response.termsAndConditions && <p className="mt-2 whitespace-pre-wrap text-sm">{response.termsAndConditions}</p>}{response.proposalHistory?.length ? <details className="mt-2 text-xs"><summary className="cursor-pointer font-semibold">Proposal revision history ({response.proposalHistory.length})</summary><pre className="mt-2 overflow-x-auto whitespace-pre-wrap">{JSON.stringify(response.proposalHistory, null, 2)}</pre></details> : null}</article>)}</div>}</div>

                        {detail.engagement && <div className={cardClass}><h3 className="font-bold">Selected engagement</h3><p className="mt-2 text-sm">{detail.engagement.engagementId} · {personName(detail.engagement.providerId)} · {detail.engagement.agreedPrice} per {detail.engagement.pricingBasis}</p><p className="text-sm">{detail.engagement.agreedFrequency} · {detail.engagement.recurringSchedule.preferredTimeWindow}</p></div>}

                        <div className={cardClass}><h3 className="mb-3 font-bold">Activity timeline</h3>{detail.timeline.length === 0 ? <p className="text-sm text-[#83918D]">No activity records are available.</p> : <ol className="space-y-3">{detail.timeline.map((entry, index) => <li key={`${entry.timestamp}-${entry.type}-${index}`} className="border-l-2 border-[#C6A56B] pl-3"><p className="text-sm font-semibold">{entry.label}</p><p className="text-xs text-[#83918D]">{dateText(entry.timestamp)}{entry.actor ? ` · ${entry.actor}` : ""}</p>{entry.details && <p className="mt-1 text-xs">{entry.details}</p>}</li>)}</ol>}</div>

                        <div className="flex flex-wrap gap-2">{canManageOpen && <><button className={controlClass} onClick={() => setAction("extend")}>Extend deadline</button><button className={controlClass} onClick={() => setAction("invite")}>Invite eligible provider</button><button className={`${controlClass} border-red-300 text-red-700`} onClick={() => setAction("cancel")}>Cancel enquiry</button></>}{selected!.status === "EXPIRED" && <button className={controlClass} onClick={() => setAction("repost")}>Repost as new enquiry</button>}</div>

                        {action && <form className={`${cardClass} space-y-3`} onSubmit={(e) => { e.preventDefault(); void submitAction(); }}><div className="flex justify-between"><h3 className="font-bold capitalize">{action === "invite" ? "Invite additional provider" : `${action} enquiry`}</h3><button type="button" aria-label="Close action form" onClick={() => setAction(null)}><X size={16} /></button></div>
                            {action === "extend" && <label className="block text-sm">Additional days<input type="number" min={1} max={30} value={extraDays} onChange={(e) => setExtraDays(Number(e.target.value))} className={`${controlClass} mt-1 block w-full`} /></label>}
                            {action === "invite" && <><label className="block text-sm">Find eligible provider<input value={providerSearch} onChange={(e) => setProviderSearch(e.target.value)} placeholder="Search name or category" className={`${controlClass} mt-1 block w-full`} /></label><label className="block text-sm">Provider<select required value={providerId} onChange={(e) => setProviderId(e.target.value)} className={`${controlClass} mt-1 block w-full`}><option value="">Choose provider</option>{eligibleProviders.map((provider) => <option key={provider.id} value={provider.id}>{provider.fullName} · {provider.mainCategory}{provider.locality ? ` · ${provider.locality}` : ""}</option>)}</select></label>{eligibleProviders.length === 0 && <p className="text-xs text-[#83918D]">No eligible, not-yet-invited providers found.</p>}</>}
                            <label className="block text-sm">Reason (required)<textarea required minLength={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className={`${controlClass} mt-1 block min-h-20 w-full`} /></label>
                            <p className="text-xs text-[#83918D]">This action is recorded in the admin audit log and notifies affected participants when applicable.</p>
                            <button disabled={busy || reason.trim().length < 3} className="rounded-lg bg-[#101F30] px-4 py-2 text-sm font-bold text-white disabled:opacity-50 dark:bg-[#C6A56B] dark:text-[#101F30]">{busy ? "Saving…" : `Confirm ${action}`}</button>
                        </form>}
                    </div>}
                </section>
            </div>}
        </div>
    );
};

export default OngoingEnquiriesPage;
