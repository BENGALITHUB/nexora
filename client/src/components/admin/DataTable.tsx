import React, {
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import {
    AlertCircle,
    ChevronLeft,
    ChevronRight,
    Download,
    Eye,
    Filter,
    LoaderCircle,
    RotateCcw,
    Search,
    X,
} from "lucide-react";
import { StatusBadge } from "./StatusBadge";

type TableRow = Record<string, any>;

export interface ColumnDef {
    key: string;
    label: string;
    isMono?: boolean;
    className?: string;
    headerClassName?: string;
    render?: (value: unknown, row: TableRow) => ReactNode;
}

export interface ServerPaginationConfig {
    page: number;
    pageSize: number;
    totalRecords: number;
    searchQuery?: string;
    selectedFilter?: string;
    onPageChange: (page: number) => void;
    onPageSizeChange: (pageSize: number) => void;
    onSearchChange?: (query: string) => void;
    onFilterChange?: (value: string) => void;
}

export interface BulkAction {
    label: string;
    onClick: (selectedRows: TableRow[], selectedIds: string[]) => void;
    disabled?: boolean;
    tone?: "default" | "danger";
}

interface DataTableProps {
    title: string;
    subtitle?: string;
    columns: ColumnDef[];
    rows: TableRow[];
    filterKey?: string;
    filterOptions?: { value: string; label: string }[];
    onInspect?: (row: TableRow) => void;
    onExport?: () => void;
    actionLabel?: string;
    renderActions?: (row: TableRow) => ReactNode;
    getRowId?: (row: TableRow) => string;
    selectionEnabled?: boolean;
    bulkActions?: BulkAction[];
    onSelectionChange?: (selectedIds: string[]) => void;
    loading?: boolean;
    error?: string | null;
    onRetry?: () => void;
    emptyTitle?: string;
    emptyMessage?: string;
    serverPagination?: ServerPaginationConfig;
}

const PAGE_SIZES = [10, 25, 50, 100] as const;
const checkboxClass =
    "size-4 shrink-0 rounded border-[#C9C4BA] accent-[#9E7F46] focus:ring-2 focus:ring-[#C6A56B]/40 dark:border-[#34506F] dark:bg-[#192336]";
const controlClass =
    "rounded-xl border border-[#EAE6DC] bg-white text-xs text-[#1C1B18] focus:border-[#C6A56B] focus:ring-2 focus:ring-[#C6A56B]/30 focus:outline-none dark:border-[#1E293B] dark:bg-[#192336] dark:text-[#F8FAFC]";

export const DataTable: React.FC<DataTableProps> = ({
    title,
    subtitle,
    columns,
    rows,
    filterKey = "status",
    filterOptions,
    onInspect,
    onExport,
    actionLabel = "Details",
    renderActions,
    getRowId = (row) => String(row._id ?? row.id),
    selectionEnabled = true,
    bulkActions = [],
    onSelectionChange,
    loading = false,
    error = null,
    onRetry,
    emptyTitle = "No records matched criteria",
    emptyMessage = "Try clearing filters or search keywords.",
    serverPagination,
}) => {
    const [searchQuery, setSearchQuery] = useState(
        serverPagination?.searchQuery ?? ""
    );
    const [selectedFilter, setSelectedFilter] = useState(
        serverPagination?.selectedFilter ?? "ALL"
    );
    const [localPage, setLocalPage] = useState(1);
    const [localPageSize, setLocalPageSize] = useState(10);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const selectedRows = useRef<Map<string, TableRow>>(new Map());
    const selectAllRef = useRef<HTMLInputElement>(null);

    const isServer = Boolean(serverPagination);
    const currentPage = serverPagination?.page ?? localPage;
    const pageSize = serverPagination?.pageSize ?? localPageSize;

    useEffect(() => {
        if (serverPagination?.searchQuery !== undefined)
            setSearchQuery(serverPagination.searchQuery);
    }, [serverPagination?.searchQuery]);

    useEffect(() => {
        if (serverPagination?.selectedFilter !== undefined)
            setSelectedFilter(serverPagination.selectedFilter);
    }, [serverPagination?.selectedFilter]);

    const filteredRows = useMemo(() => {
        if (isServer) return rows;
        return rows.filter((row) => {
            if (selectedFilter !== "ALL" && filterKey) {
                const value = String(row[filterKey] ?? "").toUpperCase();
                if (!value.includes(selectedFilter.toUpperCase())) return false;
            }
            if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase();
                return Object.values(row).some(
                    (value) =>
                        value !== null &&
                        typeof value !== "object" &&
                        String(value).toLowerCase().includes(query)
                );
            }
            return true;
        });
    }, [filterKey, isServer, rows, searchQuery, selectedFilter]);

    const totalRecords = serverPagination?.totalRecords ?? filteredRows.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const visibleRows = useMemo(() => {
        if (isServer) return filteredRows;
        const start = (currentPage - 1) * pageSize;
        return filteredRows.slice(start, start + pageSize);
    }, [currentPage, filteredRows, isServer, pageSize]);

    useEffect(() => {
        if (!isServer && localPage > totalPages) setLocalPage(totalPages);
    }, [isServer, localPage, totalPages]);

    const pageIds = useMemo(
        () =>
            visibleRows.map(getRowId).filter((id) => id && id !== "undefined"),
        [getRowId, visibleRows]
    );
    const selectedOnPage = pageIds.filter((id) => selectedIds.has(id)).length;
    const allOnPageSelected =
        pageIds.length > 0 && selectedOnPage === pageIds.length;
    const someOnPageSelected = selectedOnPage > 0 && !allOnPageSelected;

    useEffect(() => {
        if (selectAllRef.current)
            selectAllRef.current.indeterminate = someOnPageSelected;
    }, [someOnPageSelected]);

    const commitSelection = (next: Set<string>) => {
        setSelectedIds(next);
        onSelectionChange?.([...next]);
    };

    const toggleRow = (row: TableRow) => {
        const id = getRowId(row);
        if (!id || id === "undefined") return;
        const next = new Set(selectedIds);
        if (next.has(id)) {
            next.delete(id);
            selectedRows.current.delete(id);
        } else {
            next.add(id);
            selectedRows.current.set(id, row);
        }
        commitSelection(next);
    };

    const togglePage = () => {
        const next = new Set(selectedIds);
        visibleRows.forEach((row) => {
            const id = getRowId(row);
            if (allOnPageSelected) {
                next.delete(id);
                selectedRows.current.delete(id);
            } else if (id && id !== "undefined") {
                next.add(id);
                selectedRows.current.set(id, row);
            }
        });
        commitSelection(next);
    };

    const clearSelection = () => {
        selectedRows.current.clear();
        commitSelection(new Set());
    };

    const goToPage = (page: number) => {
        const next = Math.min(Math.max(page, 1), totalPages);
        if (serverPagination) serverPagination.onPageChange(next);
        else setLocalPage(next);
    };

    const changePageSize = (size: number) => {
        if (serverPagination) serverPagination.onPageSizeChange(size);
        else {
            setLocalPageSize(size);
            setLocalPage(1);
        }
    };

    const changeSearch = (value: string) => {
        setSearchQuery(value);
        serverPagination?.onSearchChange?.(value);
        if (!serverPagination) setLocalPage(1);
    };

    const changeFilter = (value: string) => {
        setSelectedFilter(value);
        serverPagination?.onFilterChange?.(value);
        if (!serverPagination) setLocalPage(1);
    };

    const resetFilters = () => {
        setSearchQuery("");
        setSelectedFilter("ALL");
        serverPagination?.onSearchChange?.("");
        serverPagination?.onFilterChange?.("ALL");
        goToPage(1);
    };

    const actionColumn = Boolean(onInspect || renderActions);
    const columnCount =
        columns.length + Number(selectionEnabled) + Number(actionColumn);
    const rangeStart =
        totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const rangeEnd = Math.min(currentPage * pageSize, totalRecords);
    const hasFilters = Boolean(searchQuery.trim() || selectedFilter !== "ALL");

    return (
        <section
            aria-label={title}
            className="overflow-hidden rounded-2xl border border-[#EAE6DC] bg-white shadow-[0_1px_2px_rgba(16,31,48,0.03)] transition-colors dark:border-[#1E293B] dark:bg-[#131B29]"
        >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAE6DC] bg-[#FAF8F4] p-4 dark:border-[#1E293B] dark:bg-[#0B111A]/70 md:p-5">
                <div className="min-w-0">
                    <h3 className="text-[15px] font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        {title}
                    </h3>
                    {subtitle && (
                        <p className="mt-0.5 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            {subtitle}
                        </p>
                    )}
                </div>
                <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
                    <label className="relative min-w-[210px] flex-1 sm:flex-none">
                        <span className="sr-only">Search {title}</span>
                        <Search
                            className="absolute top-2.5 left-3 size-4 text-[#8C877E]"
                            aria-hidden="true"
                        />
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(event) =>
                                changeSearch(event.target.value)
                            }
                            placeholder="Search records..."
                            className={`${controlClass} w-full py-1.5 pr-8 pl-9 placeholder-[#8C877E]`}
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => changeSearch("")}
                                className="absolute top-2 right-2.5 text-[#8C877E] hover:text-[#1C1B18] dark:hover:text-white"
                                aria-label="Clear search"
                            >
                                <X className="size-3.5" />
                            </button>
                        )}
                    </label>
                    {filterOptions?.length ? (
                        <label className="relative">
                            <span className="sr-only">Filter {title}</span>
                            <select
                                value={selectedFilter}
                                onChange={(event) =>
                                    changeFilter(event.target.value)
                                }
                                className={`${controlClass} appearance-none py-1.5 pr-8 pl-3`}
                            >
                                <option value="ALL">All Statuses</option>
                                {filterOptions.map((option) => (
                                    <option
                                        key={option.value}
                                        value={option.value}
                                    >
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                            <Filter
                                className="pointer-events-none absolute top-2.5 right-2.5 size-3.5 text-[#8C877E]"
                                aria-hidden="true"
                            />
                        </label>
                    ) : null}
                    {onExport && (
                        <button
                            type="button"
                            onClick={onExport}
                            className={`${controlClass} flex items-center gap-1.5 px-3 py-1.5 font-semibold shadow-2xs transition-colors hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]`}
                        >
                            <Download
                                className="size-3.5 text-[#9E7F46] dark:text-[#E2B94B]"
                                aria-hidden="true"
                            />{" "}
                            Export
                        </button>
                    )}
                </div>
            </div>

            {selectionEnabled && selectedIds.size > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE0C2] bg-[#FAF1DA] px-4 py-2.5 text-xs dark:border-[#D4AF37]/35 dark:bg-[#D4AF37]/20">
                    <div className="flex items-center gap-2 text-[#9E7F46] dark:text-[#E2B94B]">
                        <span className="font-bold">
                            {selectedIds.size} selected
                        </span>
                        <span className="text-[#6B675E] dark:text-[#94A3B8]">
                            across viewed pages
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {bulkActions.map((action) => (
                            <button
                                key={action.label}
                                type="button"
                                disabled={action.disabled}
                                onClick={() =>
                                    action.onClick(
                                        [...selectedRows.current.values()],
                                        [...selectedIds]
                                    )
                                }
                                className={`rounded-xl px-3 py-1 font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${action.tone === "danger" ? "bg-[#FEECEC] text-[#DC2626] dark:bg-[#DC2626]/20 dark:text-[#FCA5A5]" : "bg-[#1C1B18] text-white hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:text-[#0B111A] dark:hover:bg-[#E2B94B]"}`}
                            >
                                {action.label}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={clearSelection}
                            className="rounded-xl px-2.5 py-1 font-semibold text-[#6B675E] hover:bg-white/70 dark:text-[#94A3B8] dark:hover:bg-[#1C273A]"
                        >
                            Clear selection
                        </button>
                    </div>
                </div>
            )}

            <div className="overflow-x-auto">
                <table className="w-full min-w-max border-separate border-spacing-0 text-left text-xs">
                    <thead>
                        <tr className="bg-[#FAF8F4] text-[10.5px] font-bold tracking-[0.06em] text-[#8C877E] uppercase dark:bg-[#0B111A] dark:text-[#94A3B8]">
                            {selectionEnabled && (
                                <th
                                    scope="col"
                                    className="w-12 border-b border-[#EAE6DC] px-4 py-3 dark:border-[#1E293B]"
                                >
                                    <input
                                        ref={selectAllRef}
                                        type="checkbox"
                                        checked={allOnPageSelected}
                                        onChange={togglePage}
                                        disabled={!pageIds.length || loading}
                                        className={checkboxClass}
                                        aria-label={`Select all rows on page ${currentPage}`}
                                    />
                                </th>
                            )}
                            {columns.map((column, index) => (
                                <th
                                    key={column.key}
                                    scope="col"
                                    className={`border-b border-[#EAE6DC] px-4 py-3 whitespace-nowrap dark:border-[#1E293B] ${index > 0 || selectionEnabled ? "border-l border-l-[#EAE6DC] dark:border-l-[#2C2A25]" : ""} ${column.headerClassName ?? ""}`}
                                >
                                    {column.label}
                                </th>
                            ))}
                            {actionColumn && (
                                <th
                                    scope="col"
                                    className="border-b border-l border-[#EAE6DC] border-l-[#EAE6DC] px-4 py-3 text-right dark:border-[#1E293B] dark:border-l-[#2C2A25]"
                                >
                                    Actions
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {!loading &&
                            !error &&
                            visibleRows.map((row) => {
                                const rowId = getRowId(row);
                                const isSelected = selectedIds.has(rowId);
                                return (
                                    <tr
                                        key={rowId}
                                        className={`transition-colors ${isSelected ? "bg-[#FAF1DA]/80 dark:bg-[#FAF1DA]/70" : "bg-white hover:bg-[#FAF8F4] dark:bg-[#131B29] dark:hover:bg-[#1C273A]/55"}`}
                                    >
                                        {selectionEnabled && (
                                            <td className="border-b border-[#EAE6DC] px-4 py-3 dark:border-[#1E293B]">
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() =>
                                                        toggleRow(row)
                                                    }
                                                    className={checkboxClass}
                                                    aria-label={`Select row ${rowId}`}
                                                />
                                            </td>
                                        )}
                                        {columns.map((column, index) => {
                                            const value = row[column.key];
                                            const isStatus = [
                                                "status",
                                                "kyc",
                                                "bookingStatus",
                                                "matchingStatus",
                                                "account",
                                                "availability",
                                            ].includes(column.key);
                                            return (
                                                <td
                                                    key={column.key}
                                                    className={`border-b border-[#EAE6DC] px-4 py-3 align-middle dark:border-[#1E293B] ${index > 0 || selectionEnabled ? "border-l border-l-[#F2EFE9] dark:border-l-[#25231F]" : ""} ${column.isMono ? "font-semibold tabular-nums text-[#9E7F46] dark:text-[#E2B94B]" : "font-medium text-[#1C1B18] dark:text-[#F8FAFC]"} ${column.className ?? ""}`}
                                                >
                                                    {column.render ? (
                                                        column.render(
                                                            value,
                                                            row
                                                        )
                                                    ) : isStatus &&
                                                      typeof value ===
                                                          "string" ? (
                                                        <StatusBadge
                                                            status={value}
                                                        />
                                                    ) : (
                                                        String(value ?? "—")
                                                    )}
                                                </td>
                                            );
                                        })}
                                        {actionColumn && (
                                            <td className="border-b border-l border-[#EAE6DC] border-l-[#F2EFE9] px-4 py-3 text-right whitespace-nowrap dark:border-[#1E293B] dark:border-l-[#25231F]">
                                                {renderActions ? (
                                                    renderActions(row)
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onInspect?.(row)
                                                        }
                                                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#F2EFE9] px-3 py-1.5 font-semibold text-[#1C1B18] transition-colors hover:bg-[#1C1B18] hover:text-white focus:ring-2 focus:ring-[#C6A56B]/40 focus:outline-none dark:bg-[#192336] dark:text-[#F8FAFC] dark:hover:bg-[#C6A56B] dark:hover:text-[#1C1B18]"
                                                    >
                                                        <Eye
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        {actionLabel}
                                                    </button>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                        {(loading || error || visibleRows.length === 0) && (
                            <tr>
                                <td
                                    colSpan={columnCount}
                                    className="border-b border-[#EAE6DC] px-4 py-12 text-center dark:border-[#1E293B]"
                                >
                                    {loading ? (
                                        <div
                                            className="flex flex-col items-center gap-2 text-[#6B675E] dark:text-[#94A3B8]"
                                            role="status"
                                        >
                                            <LoaderCircle className="size-6 animate-spin text-[#B69348]" />
                                            <span className="font-semibold">
                                                Loading records…
                                            </span>
                                        </div>
                                    ) : error ? (
                                        <div
                                            className="flex flex-col items-center gap-2"
                                            role="alert"
                                        >
                                            <AlertCircle className="size-6 text-[#DC2626]" />
                                            <p className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                Unable to load records
                                            </p>
                                            <p className="max-w-md text-[#6B675E] dark:text-[#94A3B8]">
                                                {error}
                                            </p>
                                            {onRetry && (
                                                <button
                                                    type="button"
                                                    onClick={onRetry}
                                                    className="mt-1 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] px-3.5 py-1.5 font-semibold text-white dark:bg-[#D4AF37] dark:text-[#0B111A] dark:hover:bg-[#E2B94B]"
                                                >
                                                    Try again
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-1">
                                            <p className="text-sm font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {emptyTitle}
                                            </p>
                                            <p className="text-[#8C877E]">
                                                {emptyMessage}
                                            </p>
                                            {hasFilters && (
                                                <button
                                                    type="button"
                                                    onClick={resetFilters}
                                                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] px-3.5 py-1.5 font-semibold text-white dark:bg-[#D4AF37] dark:text-[#0B111A] dark:hover:bg-[#E2B94B]"
                                                >
                                                    <RotateCcw className="size-3.5" />
                                                    Reset filters
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE6DC] bg-[#FAF8F4]/70 p-3.5 text-xs text-[#6B675E] dark:border-[#1E293B] dark:bg-[#0B111A]/60 dark:text-[#94A3B8] tabular-nums">
                <div className="flex flex-wrap items-center gap-4">
                    <span aria-live="polite">
                        Showing {rangeStart} to {rangeEnd} of {totalRecords}{" "}
                        entries
                    </span>
                    <label className="flex items-center gap-2 whitespace-nowrap">
                        Show entries
                        <select
                            value={pageSize}
                            onChange={(event) =>
                                changePageSize(Number(event.target.value))
                            }
                            className={`${controlClass} px-2 py-1 font-semibold`}
                            aria-label="Rows per page"
                        >
                            {PAGE_SIZES.map((size) => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
                <nav
                    className="flex items-center gap-2"
                    aria-label={`${title} pagination`}
                >
                    <button
                        type="button"
                        onClick={() => goToPage(currentPage - 1)}
                        disabled={currentPage === 1 || loading}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#EAE6DC] bg-white px-3 py-1.5 font-semibold transition-colors hover:bg-[#F2EFE9] disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#1E293B] dark:bg-[#0B111A] dark:hover:bg-[#1C273A]"
                    >
                        <ChevronLeft className="size-3.5" />
                        <span className="hidden sm:inline">Previous</span>
                    </button>
                    <span className="min-w-[88px] text-center font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Page {currentPage} of {totalPages}
                    </span>
                    <button
                        type="button"
                        onClick={() => goToPage(currentPage + 1)}
                        disabled={
                            currentPage === totalPages ||
                            totalRecords === 0 ||
                            loading
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[#EAE6DC] bg-white px-3 py-1.5 font-semibold transition-colors hover:bg-[#F2EFE9] disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#1E293B] dark:bg-[#0B111A] dark:hover:bg-[#1C273A]"
                    >
                        <span className="hidden sm:inline">Next</span>
                        <ChevronRight className="size-3.5" />
                    </button>
                </nav>
            </div>
        </section>
    );
};

export default DataTable;
