import { useState, type FormEvent } from "react";
import { changeAccountPassword } from "./authApi";
import { PasswordField, validateNewPassword } from "./PasswordField";

export function ChangePasswordForm() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);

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
        <section className="space-y-4 rounded-2xl border border-[#E9E5DD] bg-white p-6 text-[#101F30] shadow-sm dark:border-[#1E344F] dark:bg-[#101F30] dark:text-[#F8F6F1]">
            <div>
                <h2 className="text-base font-black">Change password</h2>
                <p className="mt-1 text-sm text-[#576561] dark:text-[#B3C1BD]">
                    Use at least 15 characters. Changing your password signs you
                    out on other devices.
                </p>
            </div>
            <form className="max-w-md space-y-4" onSubmit={submit}>
                <PasswordField
                    label="Current password"
                    name="currentPassword"
                    autoComplete="current-password"
                />
                <PasswordField
                    label="New password"
                    name="password"
                    autoComplete="new-password"
                />
                <PasswordField
                    label="Confirm new password"
                    name="confirmPassword"
                    autoComplete="new-password"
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
                    className="min-h-11 rounded-xl bg-[#101F30] px-5 py-2 text-sm font-bold text-white hover:bg-[#182C43] disabled:opacity-60 dark:bg-[#C6A56B] dark:text-[#101F30]"
                >
                    {busy ? "Saving password…" : "Change password"}
                </button>
            </form>
        </section>
    );
}
