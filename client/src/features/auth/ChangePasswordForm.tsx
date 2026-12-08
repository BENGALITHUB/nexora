import { useState, type FormEvent } from "react";
import { changeAccountPassword } from "./authApi";
import { PasswordField, validateNewPassword } from "./PasswordField";

const customerInputClass =
    "block min-h-12 w-full rounded-xl border border-[#EAE6DC] bg-[#FAF8F4] px-4 text-sm font-medium text-[#1C1B18] outline-none focus:border-[#B89A56] focus:ring-2 focus:ring-[#B89A56]/25 dark:border-[#1E293B] dark:bg-[#0B111A] dark:text-[#F8FAFC] dark:focus:border-[#D4AF37]";

export function ChangePasswordForm({
    variant = "default",
}: {
    variant?: "default" | "customer";
} = {}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);

    const isCustomer = variant === "customer";

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        const currentPassword = String(fields.get("currentPassword"));
        const password = String(fields.get("password"));
        const validation = validateNewPassword(
            password,
            String(fields.get("confirmPassword"))
        );
        setError(validation);
        setSaved(false);
        if (validation) return;
        setBusy(true);
        try {
            await changeAccountPassword(currentPassword, password);
            form.reset();
            setSaved(true);
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : "The password could not be changed."
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <section
            className={
                isCustomer
                    ? "space-y-4 rounded-[20px] border border-[#EAE6DC] bg-white p-6 text-[#1C1B18] shadow-[0_2px_8px_rgba(17,49,34,0.03)] dark:border-[#1E293B] dark:bg-[#131B29] dark:text-[#F8FAFC]"
                    : "space-y-4 rounded-2xl border border-[#EAE6DC] bg-white p-6 text-[#1C1B18] shadow-sm dark:border-[#1E293B] dark:bg-[#131B29] dark:text-[#F8FAFC]"
            }
        >
            <div>
                <h2 className="text-base font-extrabold">Change password</h2>
                <p
                    className={`mt-1 text-sm ${
                        isCustomer
                            ? "text-[#6B675E] dark:text-[#94A3B8]"
                            : "text-[#6B675E] dark:text-[#94A3B8]"
                    }`}
                >
                    Use at least 15 characters. Changing your password signs you
                    out on other devices.
                </p>
            </div>
            <form className="max-w-md space-y-4" onSubmit={submit}>
                <PasswordField
                    label="Current password"
                    name="currentPassword"
                    autoComplete="current-password"
                    inputClassName={isCustomer ? customerInputClass : undefined}
                />
                <PasswordField
                    label="New password"
                    name="password"
                    autoComplete="new-password"
                    inputClassName={isCustomer ? customerInputClass : undefined}
                />
                <PasswordField
                    label="Confirm new password"
                    name="confirmPassword"
                    autoComplete="new-password"
                    inputClassName={isCustomer ? customerInputClass : undefined}
                />
                {error && (
                    <p
                        role="alert"
                        className="text-sm text-red-700 dark:text-red-300"
                    >
                        {error}
                    </p>
                )}
                {saved && (
                    <p
                        role="status"
                        className="text-sm text-emerald-700 dark:text-emerald-300"
                    >
                        Your password was changed successfully.
                    </p>
                )}
                <button
                    type="submit"
                    disabled={busy}
                    className={
                        isCustomer
                            ? "min-h-11 rounded-xl bg-[#1C1B18] px-5 py-2 text-sm font-bold text-white hover:bg-[#2E2C27] disabled:opacity-60 dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A]"
                            : "min-h-11 rounded-xl bg-[#1C1B18] px-5 py-2 text-sm font-bold text-white hover:bg-[#2E2C27] disabled:opacity-60 dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A]"
                    }
                >
                    {busy ? "Saving password…" : "Change password"}
                </button>
            </form>
        </section>
    );
}
