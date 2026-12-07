import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { StatCard } from "../../components/admin/StatCard";
import {
    AlertTriangle,
    CheckCircle2,
    Eye,
    EyeOff,
    Plus,
    RefreshCw,
    RotateCcw,
    Search,
    Star,
    ToggleLeft,
    ToggleRight,
} from "lucide-react";
import {
    createAdminModerationRule,
    getAdminModerationRules,
    getAdminReviewsModeration,
    getAdminUserWarnings,
    hideAdminReviewComment,
    issueAdminReviewWarning,
    requestAdminReviewRevision,
    restoreAdminReviewComment,
    updateAdminModerationRule,
    type AdminModerationReviewItem,
    type AdminModerationRuleItem,
    type AdminReviewsDashboardResponse,
    type AdminUserWarningItem,
} from "../../features/admin/adminManagementApi";

const VIOLATION_CATEGORIES = [
    { value: "PROFANITY", label: "Profanity / Inappropriate Language" },
    { value: "ABUSE_HARASSMENT", label: "Abuse / Harassment" },
    { value: "SPAM_PROMOTION", label: "Spam / Unsolicited Promotion" },
    { value: "FALSE_CLAIM", label: "False Claim / Misrepresentation" },
    { value: "PRIVACY_VIOLATION", label: "Privacy Violation" },
    { value: "POLICY_VIOLATION", label: "General Policy Violation" },
] as const;

export const ReviewsPage: React.FC = () => {
    const outletContext = useOutletContext<{
        showToast?: (msg: string, type?: "success" | "error" | "info") => void;
    } | null>();
    const showToast = outletContext?.showToast ?? (() => undefined);

    const [activeTab, setActiveTab] = useState<"queue" | "rules">("queue");
    const [dashboard, setDashboard] = useState<AdminReviewsDashboardResponse | null>(null);
    const [rules, setRules] = useState<AdminModerationRuleItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Queue filters
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [roleFilter, setRoleFilter] = useState("ALL");
    const [ratingFilter, setRatingFilter] = useState<number | "ALL">("ALL");

    // Rules filters & add form
    const [ruleSearch, setRuleSearch] = useState("");
    const [ruleStatus, setRuleStatus] = useState<"all" | "active" | "inactive">("all");
    const [newTerm, setNewTerm] = useState("");
    const [newAction, setNewAction] = useState<"MASK" | "HOLD">("MASK");
    const [newSeverity, setNewSeverity] = useState<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL">("MEDIUM");
    const [newNotes, setNewNotes] = useState("");
    const [savingRule, setSavingRule] = useState(false);

    // Action modals
    const [actionModal, setActionModal] = useState<{
        type: "hide" | "revision" | "warn";
        review: AdminModerationReviewItem;
    } | null>(null);
    const [actionReason, setActionReason] = useState("");
    const [warningCategory, setWarningCategory] =
        useState<(typeof VIOLATION_CATEGORIES)[number]["value"]>("PROFANITY");
    const [warningMessage, setWarningMessage] = useState("");
    const [actionBusy, setActionBusy] = useState(false);

    // Warning history modal
    const [warningsModal, setWarningsModal] = useState<{
        userName: string;
        items: AdminUserWarningItem[];
    } | null>(null);

    const loadQueue = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await getAdminReviewsModeration({
                search: searchQuery,
                status: statusFilter,
                reviewerRole: roleFilter,
                rating: ratingFilter,
            });
            setDashboard(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load moderation queue.");
        } finally {
            setLoading(false);
        }
    }, [searchQuery, statusFilter, roleFilter, ratingFilter]);

    const loadRules = useCallback(async () => {
        try {
            const list = await getAdminModerationRules({
                search: ruleSearch,
                status: ruleStatus,
            });
            setRules(list);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to load word rules.", "error");
        }
    }, [ruleSearch, ruleStatus, showToast]);

    useEffect(() => {
        void loadQueue();
    }, [loadQueue]);

    useEffect(() => {
        if (activeTab === "rules") {
            void loadRules();
        }
    }, [activeTab, loadRules]);

    const handleRestore = async (rev: AdminModerationReviewItem) => {
        setActionBusy(true);
        try {
            await restoreAdminReviewComment(rev.reviewId, "Restored by Admin moderation review");
            showToast(`Review ${rev.reviewId} restored to published status.`, "success");
            await loadQueue();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to restore review.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleSubmitModal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!actionModal || actionReason.trim().length < 5) {
            showToast("Please enter a reason of at least 5 characters.", "error");
            return;
        }
        setActionBusy(true);
        try {
            if (actionModal.type === "hide") {
                await hideAdminReviewComment(actionModal.review.reviewId, actionReason.trim());
                showToast(`Review ${actionModal.review.reviewId} comment hidden.`, "success");
            } else if (actionModal.type === "revision") {
                await requestAdminReviewRevision(actionModal.review.reviewId, actionReason.trim());
                showToast(`Revision requested for ${actionModal.review.reviewId}.`, "info");
            } else {
                const warn = await issueAdminReviewWarning(actionModal.review.reviewId, {
                    violationCategory: warningCategory,
                    reason: actionReason.trim(),
                    message: warningMessage.trim() || undefined,
                });
                showToast(`Warning ${warn.warningId} issued to ${warn.userName}.`, "success");
            }
            setActionModal(null);
            setActionReason("");
            setWarningMessage("");
            await loadQueue();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Moderation action failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleCreateRule = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newTerm.trim().length < 2) {
            showToast("Word or phrase must be at least 2 characters.", "error");
            return;
        }
        setSavingRule(true);
        try {
            await createAdminModerationRule({
                term: newTerm.trim(),
                action: newAction,
                severity: newSeverity,
                notes: newNotes.trim() || undefined,
            });
            showToast(`Added moderation rule "${newTerm.trim()}".`, "success");
            setNewTerm("");
            setNewNotes("");
            await loadRules();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to add rule.", "error");
        } finally {
            setSavingRule(false);
        }
    };

    const handleToggleRule = async (rule: AdminModerationRuleItem) => {
        try {
            await updateAdminModerationRule(rule.ruleId, { active: !rule.active });
            showToast(
                `Rule "${rule.term}" ${rule.active ? "deactivated" : "activated"}.`,
                "info"
            );
            await loadRules();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to update rule.", "error");
        }
    };

    const openWarningsHistory = async (rev: AdminModerationReviewItem) => {
        try {
            const list = await getAdminUserWarnings(rev.reviewerId);
            setWarningsModal({ userName: rev.reviewerName, items: list });
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to load warning history.", "error");
        }
    };

    const summary = dashboard?.summary;
    const items = dashboard?.items ?? [];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Review Management &amp; Content Moderation
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Moderate written comments, manage word-filter rules, request revisions, and issue policy warnings without altering star ratings.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setActiveTab("queue")}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                            activeTab === "queue"
                                ? "bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#0A1420]"
                                : "bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD]"
                        }`}
                    >
                        Moderation Queue
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("rules")}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                            activeTab === "rules"
                                ? "bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#0A1420]"
                                : "bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD]"
                        }`}
                    >
                        Word Filter Rules
                    </button>
                    <button
                        type="button"
                        onClick={() => void (activeTab === "queue" ? loadQueue() : loadRules())}
                        className="p-2 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30]"
                        aria-label="Refresh moderation data"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                    </button>
                </div>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard
                    title="Total Reviews"
                    value={String(summary?.totalReviews ?? 0)}
                    change="All two-way reviews"
                    isPositive={true}
                    icon="Star"
                    subtext="MongoDB reviews"
                />
                <StatCard
                    title="Flagged Comments"
                    value={String(summary?.flaggedComments ?? 0)}
                    change="Auto-held by rules"
                    isPositive={(summary?.flaggedComments ?? 0) === 0}
                    icon="Flag"
                    subtext="Serious violations"
                />
                <StatCard
                    title="Awaiting Moderation"
                    value={String(summary?.awaitingModeration ?? 0)}
                    change="Flagged or revision"
                    isPositive={(summary?.awaitingModeration ?? 0) === 0}
                    icon="Clock"
                    subtext="Action required"
                />
                <StatCard
                    title="Hidden Comments"
                    value={String(summary?.hiddenComments ?? 0)}
                    change="Ratings preserved"
                    isPositive={true}
                    icon="EyeOff"
                    subtext="Hidden from public"
                />
                <StatCard
                    title="Warnings Issued"
                    value={String(summary?.warningsIssued ?? 0)}
                    change="Audit-logged"
                    isPositive={true}
                    icon="ShieldAlert"
                    subtext="Policy notices"
                />
            </div>

            {error && (
                <div
                    role="alert"
                    className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300"
                >
                    {error}
                </div>
            )}

            {activeTab === "queue" ? (
                <>
                    {/* Search & Filter Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs">
                        <div className="relative flex-1 min-w-[220px] max-w-md">
                            <Search className="w-4 h-4 text-[#83918D] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Search booking, reviewer, reviewee, comment..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-3 py-1.5 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1]"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                aria-label="Filter by moderation status"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                <option value="ALL">All Statuses</option>
                                <option value="FLAGGED">Flagged (Held)</option>
                                <option value="REVISION_REQUIRED">Revision Requested</option>
                                <option value="PUBLISHED">Published</option>
                                <option value="HIDDEN">Hidden</option>
                            </select>

                            <select
                                aria-label="Filter by reviewer role"
                                value={roleFilter}
                                onChange={(e) => setRoleFilter(e.target.value)}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                <option value="ALL">All Roles</option>
                                <option value="customer">Customer → Provider</option>
                                <option value="provider">Provider → Customer</option>
                            </select>

                            <select
                                aria-label="Filter by rating"
                                value={String(ratingFilter)}
                                onChange={(e) =>
                                    setRatingFilter(
                                        e.target.value === "ALL" ? "ALL" : Number(e.target.value)
                                    )
                                }
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                <option value="ALL">All Ratings</option>
                                {[5, 4, 3, 2, 1].map((s) => (
                                    <option key={s} value={s}>
                                        {s} ★
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Reviews Queue */}
                    <div className="space-y-4">
                        {items.length === 0 ? (
                            <div className="p-8 text-center bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] text-sm text-[#576561] dark:text-[#B3C1BD]">
                                {loading ? "Loading review moderation queue…" : "No reviews match your filters."}
                            </div>
                        ) : (
                            items.map((rev) => (
                                <div
                                    key={rev.id}
                                    className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-3"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-mono text-xs font-bold text-[#9E7F46] dark:text-[#C6A56B]">
                                                    {rev.reviewId}
                                                </span>
                                                <span className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                    {rev.reviewerName} ({rev.reviewerRole}) → {rev.revieweeName} ({rev.revieweeRole})
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-200 dark:bg-slate-800">
                                                    {rev.moderationStatus}
                                                </span>
                                            </div>
                                            <p className="text-xs text-[#83918D] mt-0.5">
                                                Booking: {rev.bookingId} • {rev.serviceName} • Warnings: {rev.reviewerWarningsCount}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-1">
                                            {[...Array(rev.rating)].map((_, idx) => (
                                                <Star key={idx} className="w-4 h-4 text-amber-500 fill-amber-500" />
                                            ))}
                                            <span className="ml-1 text-xs font-bold">{rev.rating}/5</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                        <div className="p-3 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                            <p className="text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                                Original Submitted Comment (Admin Only)
                                            </p>
                                            <p className="text-[#101F30] dark:text-[#F8F6F1]">
                                                {rev.originalComment || <span className="italic text-[#83918D]">(No written comment)</span>}
                                            </p>
                                        </div>
                                        <div className="p-3 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                            <p className="text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                                Filtered Public Comment
                                            </p>
                                            <p className="text-[#101F30] dark:text-[#F8F6F1]">
                                                {rev.filteredComment || <span className="italic text-[#83918D]">(No written comment)</span>}
                                            </p>
                                        </div>
                                    </div>

                                    {rev.matchedRules.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                            <span className="font-bold text-[#83918D]">Matched Rules:</span>
                                            {rev.matchedRules.map((m) => (
                                                <span
                                                    key={m.ruleId}
                                                    className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold"
                                                >
                                                    {m.term} ({m.action}/{m.severity})
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                        {rev.moderationStatus !== "HIDDEN" && (
                                            <button
                                                type="button"
                                                disabled={actionBusy}
                                                onClick={() => {
                                                    setActionModal({ type: "hide", review: rev });
                                                    setActionReason("");
                                                }}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                                            >
                                                <EyeOff className="w-3.5 h-3.5" />
                                                <span>Hide Comment</span>
                                            </button>
                                        )}

                                        {rev.moderationStatus !== "PUBLISHED" && (
                                            <button
                                                type="button"
                                                disabled={actionBusy}
                                                onClick={() => void handleRestore(rev)}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>
                                                    {rev.moderationStatus === "FLAGGED"
                                                        ? "Approve & Publish"
                                                        : rev.moderationStatus === "HIDDEN"
                                                          ? "Restore Comment"
                                                          : "Publish Comment"}
                                                </span>
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            disabled={actionBusy}
                                            onClick={() => {
                                                setActionModal({ type: "revision", review: rev });
                                                setActionReason("");
                                            }}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#C6A56B] text-[#9E7F46] dark:text-[#C6A56B] text-xs font-bold hover:bg-[#C6A56B]/10"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Request Revision</span>
                                        </button>

                                        <button
                                            type="button"
                                            disabled={actionBusy}
                                            onClick={() => {
                                                setActionModal({ type: "warn", review: rev });
                                                setActionReason("");
                                                setWarningMessage("");
                                            }}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold"
                                        >
                                            <AlertTriangle className="w-3.5 h-3.5" />
                                            <span>Issue Warning</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => void openWarningsHistory(rev)}
                                            className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                        >
                                            <Eye className="w-3.5 h-3.5" />
                                            <span>Warning History ({rev.reviewerWarningsCount})</span>
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </>
            ) : (
                /* Moderation Word List Rules Tab */
                <div className="space-y-4">
                    <form
                        onSubmit={handleCreateRule}
                        className="p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                    >
                        <div className="sm:col-span-3">
                            <label className="block text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                Word or Phrase
                            </label>
                            <input
                                type="text"
                                value={newTerm}
                                onChange={(e) => setNewTerm(e.target.value)}
                                placeholder="e.g. scam, abusive phrase"
                                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                Action
                            </label>
                            <select
                                value={newAction}
                                onChange={(e) => setNewAction(e.target.value as "MASK" | "HOLD")}
                                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold"
                            >
                                <option value="MASK">MASK (Publish masked)</option>
                                <option value="HOLD">HOLD (Queue for Admin)</option>
                            </select>
                        </div>
                        <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                Severity
                            </label>
                            <select
                                value={newSeverity}
                                onChange={(e) => setNewSeverity(e.target.value as any)}
                                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold"
                            >
                                <option value="LOW">LOW</option>
                                <option value="MEDIUM">MEDIUM</option>
                                <option value="HIGH">HIGH</option>
                                <option value="CRITICAL">CRITICAL</option>
                            </select>
                        </div>
                        <div className="sm:col-span-3">
                            <label className="block text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                Notes (Optional)
                            </label>
                            <input
                                type="text"
                                value={newNotes}
                                onChange={(e) => setNewNotes(e.target.value)}
                                placeholder="Policy rationale"
                                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <button
                                type="submit"
                                disabled={savingRule}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#C6A56B] text-[#0A1420] text-xs font-black"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Rule</span>
                            </button>
                        </div>
                    </form>

                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30]">
                        <input
                            type="text"
                            value={ruleSearch}
                            onChange={(e) => setRuleSearch(e.target.value)}
                            placeholder="Search word rules..."
                            className="px-3 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs w-64"
                        />
                        <select
                            value={ruleStatus}
                            onChange={(e) => setRuleStatus(e.target.value as any)}
                            className="px-3 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold"
                        >
                            <option value="all">All Rules</option>
                            <option value="active">Active Only</option>
                            <option value="inactive">Inactive Only</option>
                        </select>
                    </div>

                    <div className="space-y-2">
                        {rules.map((r) => (
                            <div
                                key={r.ruleId}
                                className="p-3.5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] flex flex-wrap items-center justify-between gap-3 text-xs"
                            >
                                <div>
                                    <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        "{r.term}"
                                    </span>{" "}
                                    <span className="px-2 py-0.5 rounded bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#C6A56B] font-bold text-[10px]">
                                        {r.action}
                                    </span>{" "}
                                    <span className="text-[11px] text-[#83918D]">
                                        • {r.severity} {r.notes ? `• ${r.notes}` : ""}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => void handleToggleRule(r)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] font-bold"
                                >
                                    {r.active ? (
                                        <>
                                            <ToggleRight className="w-4 h-4 text-emerald-500" /> Active
                                        </>
                                    ) : (
                                        <>
                                            <ToggleLeft className="w-4 h-4 text-slate-400" /> Inactive
                                        </>
                                    )}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Moderation Action Modal */}
            {actionModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/75 backdrop-blur-sm">
                    <form
                        onSubmit={handleSubmitModal}
                        className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4"
                    >
                        <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            {actionModal.type === "hide"
                                ? `Hide Comment (${actionModal.review.reviewId})`
                                : actionModal.type === "revision"
                                  ? `Request Revision (${actionModal.review.reviewId})`
                                  : `Issue Warning to ${actionModal.review.reviewerName}`}
                        </h3>

                        {actionModal.type === "warn" && (
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-[#83918D] mb-1">
                                    Violation Category
                                </label>
                                <select
                                    value={warningCategory}
                                    onChange={(e) => setWarningCategory(e.target.value as any)}
                                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                                >
                                    {VIOLATION_CATEGORIES.map((c) => (
                                        <option key={c.value} value={c.value}>
                                            {c.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div>
                            <label className="block text-[11px] font-bold uppercase text-[#83918D] mb-1">
                                Reason * (min 5 characters)
                            </label>
                            <textarea
                                rows={3}
                                value={actionReason}
                                onChange={(e) => setActionReason(e.target.value)}
                                placeholder="Enter audit-logged reason..."
                                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                            />
                        </div>

                        {actionModal.type === "warn" && (
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-[#83918D] mb-1">
                                    Optional Message to User
                                </label>
                                <textarea
                                    rows={2}
                                    value={warningMessage}
                                    onChange={(e) => setWarningMessage(e.target.value)}
                                    placeholder="Guidance for future reviews..."
                                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                                />
                            </div>
                        )}

                        <div className="flex items-center gap-2">
                            <button
                                type="submit"
                                disabled={actionBusy}
                                className="flex-1 py-2 rounded-xl bg-[#C6A56B] text-[#0A1420] text-xs font-black"
                            >
                                {actionBusy ? "Saving…" : "Confirm Action"}
                            </button>
                            <button
                                type="button"
                                onClick={() => setActionModal(null)}
                                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* User Warning History Modal */}
            {warningsModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/75 backdrop-blur-sm">
                    <div className="w-full max-w-lg p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Warning History — {warningsModal.userName}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setWarningsModal(null)}
                                className="text-xs font-bold text-[#83918D]"
                            >
                                Close
                            </button>
                        </div>

                        {warningsModal.items.length === 0 ? (
                            <p className="text-xs text-[#83918D]">No warnings issued to this user.</p>
                        ) : (
                            <div className="space-y-2 max-h-80 overflow-y-auto">
                                {warningsModal.items.map((w) => (
                                    <div
                                        key={w.warningId}
                                        className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs space-y-1"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-mono font-bold text-amber-600">
                                                {w.warningId} · {w.violationCategory}
                                            </span>
                                            <span className="text-[10px] text-[#83918D]">
                                                Booking {w.bookingId}
                                            </span>
                                        </div>
                                        <p className="font-semibold">{w.reason}</p>
                                        {w.message && <p className="text-[#83918D]">{w.message}</p>}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
