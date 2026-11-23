import React, { useState, useMemo } from "react";
import {
    Search,
    Download,
    Filter,
    RotateCcw,
    ChevronLeft,
    ChevronRight,
    Eye,
} from "lucide-react";
import { StatusBadge } from "./StatusBadge";

export interface ColumnDef {
    key: string;
    label: string;
    isMono?: boolean;
}

interface DataTableProps {
    title: string;
    subtitle?: string;
    columns: ColumnDef[];
    rows: Record<string, any>[];
    filterKey?: string;
    filterOptions?: { value: string; label: string }[];
    onInspect: (row: Record<string, any>) => void;
    onExport: () => void;
    actionLabel?: string;
}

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
}) => {
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedFilter, setSelectedFilter] = useState("ALL");
    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 6;

    // Filter rows
    const filteredRows = useMemo(() => {
        return rows.filter((row) => {
            // Filter key
            if (selectedFilter !== "ALL" && filterKey) {
                const rowVal = String(row[filterKey] || "");
                if (
                    !rowVal.toUpperCase().includes(selectedFilter.toUpperCase())
                ) {
                    return false;
                }
            }

            // Search query filter
            if (searchQuery.trim() !== "") {
                const query = searchQuery.toLowerCase();
                const matches = Object.values(row).some((val) =>
                    String(val).toLowerCase().includes(query)
                );
                if (!matches) return false;
            }

            return true;
        });
    }, [rows, selectedFilter, filterKey, searchQuery]);

    // Pagination calculation
    const totalRecords = filteredRows.length;
    const totalPages = Math.ceil(totalRecords / pageSize) || 1;
    const paginatedRows = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredRows.slice(start, start + pageSize);
    }, [filteredRows, currentPage, pageSize]);

    const handleResetFilters = () => {
        setSearchQuery("");
        setSelectedFilter("ALL");
        setCurrentPage(1);
    };

    return (
        <div className="bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] shadow-xs overflow-hidden transition-colors">
            {/* Table Toolbar */}
            <div className="p-4 md:p-5 border-b border-[#E9E5DD] dark:border-[#1E344F] flex flex-wrap items-center justify-between gap-4 bg-[#FAF8F5] dark:bg-[#0A1420]/60">
                <div>
                    <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        {title}
                    </h3>
                    {subtitle && (
                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                            {subtitle}
                        </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Search Input */}
                    <div className="relative min-w-[200px]">
                        <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#83918D]" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setCurrentPage(1);
                            }}
                            placeholder="Search records..."
                            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] placeholder-[#83918D] focus:outline-hidden focus:ring-2 focus:ring-[#C6A56B] focus:border-[#C6A56B]"
                        />
                    </div>

                    {/* Status Select Filter */}
                    {filterOptions && filterOptions.length > 0 && (
                        <div className="relative">
                            <select
                                value={selectedFilter}
                                onChange={(e) => {
                                    setSelectedFilter(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="px-3 py-1.5 pr-8 text-xs rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:outline-hidden focus:ring-2 focus:ring-[#C6A56B] focus:border-[#C6A56B] cursor-pointer"
                            >
                                <option value="ALL">All Statuses</option>
                                {filterOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                            <Filter className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-[#83918D] pointer-events-none" />
                        </div>
                    )}

                    {/* Export Button */}
                    <button
                        onClick={onExport}
                        className="px-3 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#FAF8F5] dark:hover:bg-[#1E344F] flex items-center gap-1.5 transition-colors shadow-2xs"
                    >
                        <Download className="w-3.5 h-3.5 text-[#9E7F46] dark:text-[#E0C797]" />
                        <span>Export</span>
                    </button>
                </div>
            </div>

            {/* Table Content */}
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr className="bg-[#FAF8F5] dark:bg-[#0A1420]/80 border-b border-[#E9E5DD] dark:border-[#1E344F] text-[#83918D] font-semibold font-headline uppercase tracking-wider text-[11px]">
                            {columns.map((col) => (
                                <th
                                    key={col.key}
                                    scope="col"
                                    className="py-3 px-4"
                                >
                                    {col.label}
                                </th>
                            ))}
                            <th scope="col" className="py-3 px-4 text-right">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                        {paginatedRows.length > 0 ? (
                            paginatedRows.map((row, idx) => (
                                <tr
                                    key={row.id || idx}
                                    className="hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]/40 transition-colors"
                                >
                                    {columns.map((col) => {
                                        const val = row[col.key];
                                        const isStatus =
                                            col.key === "status" ||
                                            col.key === "kyc" ||
                                            col.key === "bookingStatus" ||
                                            col.key === "matchingStatus" ||
                                            col.key === "account" ||
                                            col.key === "availability";

                                        if (
                                            isStatus &&
                                            typeof val === "string"
                                        ) {
                                            return (
                                                <td
                                                    key={col.key}
                                                    className="py-3 px-4 whitespace-nowrap"
                                                >
                                                    <StatusBadge status={val} />
                                                </td>
                                            );
                                        }

                                        return (
                                            <td
                                                key={col.key}
                                                className={`py-3 px-4 ${
                                                    col.isMono
                                                        ? "font-mono font-bold text-[#9E7F46] dark:text-[#E0C797]"
                                                        : "text-[#101F30] dark:text-[#F8F6F1] font-medium"
                                                }`}
                                            >
                                                {val}
                                            </td>
                                        );
                                    })}
                                    <td className="py-3 px-4 text-right whitespace-nowrap">
                                        <button
                                            onClick={() => onInspect(row)}
                                            className="px-2.5 py-1 rounded-md text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] bg-[#F2EFE9] dark:bg-[#182C43] hover:bg-[#101F30] dark:hover:bg-[#C6A56B] hover:text-white dark:hover:text-[#101F30] transition-colors inline-flex items-center gap-1"
                                        >
                                            <Eye className="w-3.5 h-3.5" />
                                            <span>{actionLabel}</span>
                                        </button>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td
                                    colSpan={columns.length + 1}
                                    className="py-10 text-center"
                                >
                                    <div className="flex flex-col items-center justify-center">
                                        <p className="text-sm font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                            No records matched criteria
                                        </p>
                                        <p className="text-xs text-[#83918D] mt-0.5">
                                            Try clearing filters or search
                                            keywords.
                                        </p>
                                        <button
                                            onClick={handleResetFilters}
                                            className="mt-3 px-3 py-1.5 rounded-lg bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] text-xs font-semibold hover:bg-[#182C43] dark:hover:bg-[#E0C797] transition-colors inline-flex items-center gap-1.5"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Reset Filters</span>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Footer */}
            <div className="p-3.5 border-t border-[#E9E5DD] dark:border-[#1E344F] flex flex-wrap items-center justify-between gap-3 text-xs text-[#576561] dark:text-[#B3C1BD] bg-[#FAF8F5]/50 dark:bg-[#0A1420]/50">
                <span>
                    Showing{" "}
                    {totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1}{" "}
                    to {Math.min(currentPage * pageSize, totalRecords)} of{" "}
                    {totalRecords} entries
                </span>

                <div className="flex items-center gap-1.5">
                    <button
                        onClick={() =>
                            setCurrentPage((p) => Math.max(p - 1, 1))
                        }
                        disabled={currentPage === 1}
                        className="p-1 rounded border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-2 font-medium text-[#101F30] dark:text-[#F8F6F1]">
                        Page {currentPage} of {totalPages}
                    </span>
                    <button
                        onClick={() =>
                            setCurrentPage((p) => Math.min(p + 1, totalPages))
                        }
                        disabled={
                            currentPage === totalPages || totalRecords === 0
                        }
                        className="p-1 rounded border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DataTable;
