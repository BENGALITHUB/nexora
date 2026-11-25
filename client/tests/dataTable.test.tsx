// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataTable } from "../src/components/admin/DataTable";

const rows = Array.from({ length: 12 }, (_, index) => ({
    id: `ROW-${index + 1}`,
    name: `Customer ${index + 1}`,
    status: index % 2 ? "PENDING" : "APPROVED",
}));

afterEach(cleanup);

describe("Admin DataTable", () => {
    it("selects the current page and exposes the indeterminate state", () => {
        render(
            <DataTable
                title="Customer ledger"
                columns={[
                    { key: "id", label: "ID" },
                    { key: "name", label: "Name" },
                ]}
                rows={rows}
            />
        );

        const selectAll = screen.getByRole("checkbox", {
            name: "Select all rows on page 1",
        });
        fireEvent.click(selectAll);
        expect(screen.getByText("10 selected")).toBeInTheDocument();
        expect(selectAll).toBeChecked();

        fireEvent.click(
            screen.getByRole("checkbox", { name: "Select row ROW-1" })
        );
        expect(selectAll).toBePartiallyChecked();
        expect(screen.getByText("9 selected")).toBeInTheDocument();
    });

    it("paginates ten rows by default and supports server controls", () => {
        const onPageChange = vi.fn();
        const onPageSizeChange = vi.fn();

        const { rerender } = render(
            <DataTable
                title="Provider ledger"
                columns={[{ key: "name", label: "Name" }]}
                rows={rows.slice(0, 10)}
                serverPagination={{
                    page: 1,
                    pageSize: 10,
                    totalRecords: 12,
                    onPageChange,
                    onPageSizeChange,
                }}
            />
        );

        expect(
            screen.getByText("Showing 1 to 10 of 12 entries")
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /next/i }));
        expect(onPageChange).toHaveBeenCalledWith(2);

        fireEvent.change(screen.getByLabelText("Rows per page"), {
            target: { value: "25" },
        });
        expect(onPageSizeChange).toHaveBeenCalledWith(25);

        rerender(
            <DataTable
                title="Provider ledger"
                columns={[{ key: "name", label: "Name" }]}
                rows={rows.slice(10)}
                serverPagination={{
                    page: 2,
                    pageSize: 10,
                    totalRecords: 12,
                    onPageChange,
                    onPageSizeChange,
                }}
            />
        );
        expect(
            screen.getByText("Showing 11 to 12 of 12 entries")
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /next/i })).toBeDisabled();
    });
});
