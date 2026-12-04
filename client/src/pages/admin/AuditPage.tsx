import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { RefreshCw, Info } from "lucide-react";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { getAdminAuditLogs } from "../../features/admin/adminManagementApi";

export interface AuditLogEntry {
    id: string;
    timestamp: string;
    admin: string;
    action: string;
    module: string;
    recordId: string;
    reason: string;
    ip: string;
    details?: unknown;
}

const AUDIT_FETCH_LIMIT = 50;

export const AuditPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [logs, setLogs] = useState<AuditLogEntry[]>([]);
    const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const loadAuditLogs = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const dbLogs = await getAdminAuditLogs(AUDIT_FETCH_LIMIT);
            setLogs(Array.isArray(dbLogs) ? dbLogs : []);
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Failed to load persisted audit logs from server.";
            setLogs([]);
            setLoadError(msg);
            showToast(msg, "error");
        } finally {
            setIsLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        void loadAuditLogs();
    }, [loadAuditLogs]);

    const moduleFilterOptions = useMemo(() => {
        const modules = Array.from(
            new Set(logs.map((l) => l.module).filter(Boolean))
        ).sort();
        return modules.map((mod) => ({ value: mod, label: mod }));
    }, [logs]);

    const summaryCounts = useMemo(() => {
        const distinctAdmins = new Set(logs.map((l) => l.admin).filter(Boolean));
        const distinctModules = new Set(
            logs.map((l) => l.module).filter(Boolean)
        );
        return {
            loadedCount: logs.length,
            distinctAdmins: distinctAdmins.size,
            distinctModules: distinctModules.size,
            latestTimestamp: logs[0]?.timestamp || "—",
        };
    }, [logs]);

    const columns = [
        { key: "id", label: "Log ID", isMono: true },
        { key: "timestamp", label: "Timestamp (IST)" },
        { key: "admin", label: "Admin" },
        { key: "action", label: "Action Executed" },
        { key: "module", label: "Subsystem Module" },
        { key: "recordId", label: "Target Entity / Record", isMono: true },
        { key: "ip", label: "Source IP", isMono: true },
    ];

    const handleInspect = (row: Record<string, any>) => {
        const entry =
            logs.find((l) => l.id === row.id) || (row as AuditLogEntry);
        setSelectedLog(entry);
    };

    const handleExportCsv = () => {
        if (!logs.length) {
            showToast("No persisted audit logs to export.", "info");
            return;
        }
        const headers = [
            "Log ID",
            "Timestamp (IST)",
            "Admin",
            "Action",
            "Module",
            "Target Record",
            "Reason",
            "Source IP",
        ];
        const rows = logs.map((l) => [
            `"${l.id}"`,
            `"${l.timestamp}"`,
            `"${l.admin.replace(/"/g, '""')}"`,
            `"${l.action.replace(/"/g, '""')}"`,
            `"${l.module.replace(/"/g, '""')}"`,
            `"${l.recordId.replace(/"/g, '""')}"`,
            `"${(l.reason || "").replace(/"/g, '""')}"`,
            `"${l.ip}"`,
        ]);
        const csv =
            "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((x) => x.join(","))].join("\n");
        const link = document.createElement("a");
        link.href = encodeURI(csv);
        link.download = `nexora_audit_logs_latest_${logs.length}_${Date.now()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(
            `Exported ${logs.length} persisted audit log(s) to CSV.`,
            "info"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Audit Logs
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Persisted chronological audit trail from MongoDB (latest{" "}
                        {AUDIT_FETCH_LIMIT} entries)
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void loadAuditLogs()}
                    disabled={isLoading}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43] disabled:opacity-50"
                >
                    <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
                    />
                    <span>Refresh</span>
                </button>
            </div>

            {/* Dataset Scope Notice */}
            <div className="p-3 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#101F30] text-xs text-[#576561] dark:text-[#B3C1BD] flex items-start gap-2">
                <Info className="w-4 h-4 text-[#C6A56B] shrink-0 mt-0.5" />
                <span>
                    Showing up to the latest {AUDIT_FETCH_LIMIT} persisted audit
                    entries returned by{" "}
                    <code className="font-mono text-[11px]">
                        getAdminAuditLogs({AUDIT_FETCH_LIMIT})
                    </code>
                    . Counts below reflect this retrieved slice rather than all
                    historical logs.
                </span>
            </div>

            {/* Live KPI Stats derived strictly from retrieved records */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title={`Loaded Entries (Max ${AUDIT_FETCH_LIMIT})`}
                    value={String(summaryCounts.loadedCount)}
                    change="Latest persisted slice"
                    isPositive={true}
                    icon="ScrollText"
                    subtext="Retrieved from AdminAuditLog"
                />
                <StatCard
                    title="Admins (In View)"
                    value={String(summaryCounts.distinctAdmins)}
                    change="Distinct actors"
                    isPositive={true}
                    icon="ShieldCheck"
                    subtext={`Across ${summaryCounts.loadedCount} loaded logs`}
                />
                <StatCard
                    title="Modules (In View)"
                    value={String(summaryCounts.distinctModules)}
                    change="Distinct subsystems"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Derived from loaded logs"
                />
                <StatCard
                    title="Latest Entry"
                    value={summaryCounts.latestTimestamp}
                    change="IST timestamp"
                    isPositive={true}
                    icon="Lock"
                    subtext="Most recent persisted event"
                />
            </div>

            {/* Data Table */}
            <DataTable
                title="Administrative Event Ledger"
                subtitle={`Latest ${logs.length} persisted administrative actions`}
                columns={columns}
                rows={logs}
                getRowId={(row) => String(row.id)}
                loading={isLoading}
                error={loadError}
                onRetry={loadAuditLogs}
                emptyTitle="No audit logs persisted yet"
                emptyMessage="Administrative actions recorded in MongoDB will appear here."
                filterKey="module"
                filterOptions={moduleFilterOptions}
                onInspect={handleInspect}
                onExport={handleExportCsv}
                actionLabel="Inspect Audit Entry"
            />

            {/* Audit Detail Preview Box if selected */}
            {selectedLog && (
                <div className="p-4 rounded-xl border border-[#C6A56B]/30 dark:border-[#C6A56B]/30 bg-[#FAF8F5] dark:bg-[#101F30] space-y-2 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-xs text-[#9E7F46] dark:text-[#E0C797]">
                            Audit Entry: {selectedLog.id} ({selectedLog.action})
                        </span>
                        <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD] font-mono">
                            {selectedLog.timestamp}
                        </span>
                    </div>
                    <p className="text-xs md:text-sm text-[#101F30] dark:text-[#F8F6F1] font-medium">
                        &ldquo;{selectedLog.reason}&rdquo;
                    </p>
                    <div className="text-[11px] text-[#576561] dark:text-[#B3C1BD] pt-1 flex flex-wrap items-center gap-4">
                        <span>
                            Admin:{" "}
                            <strong className="text-[#101F30] dark:text-[#F8F6F1]">
                                {selectedLog.admin}
                            </strong>
                        </span>
                        <span>
                            Module:{" "}
                            <strong className="text-[#101F30] dark:text-[#F8F6F1]">
                                {selectedLog.module}
                            </strong>
                        </span>
                        <span>
                            Target Record:{" "}
                            <strong className="text-[#101F30] dark:text-[#F8F6F1]">
                                {selectedLog.recordId}
                            </strong>
                        </span>
                        <span>
                            IP:{" "}
                            <strong className="text-[#101F30] dark:text-[#F8F6F1]">
                                {selectedLog.ip}
                            </strong>
                        </span>
                    </div>
                    {selectedLog.details !== undefined &&
                        selectedLog.details !== null && (
                            <details className="pt-1 text-[11px]">
                                <summary className="cursor-pointer font-semibold text-[#9E7F46] dark:text-[#E0C797]">
                                    Metadata Details
                                </summary>
                                <pre className="mt-1.5 p-2 rounded-lg bg-white dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] overflow-x-auto text-[11px]">
                                    {JSON.stringify(
                                        selectedLog.details,
                                        null,
                                        2
                                    )}
                                </pre>
                            </details>
                        )}
                </div>
            )}
        </div>
    );
};

export default AuditPage;
