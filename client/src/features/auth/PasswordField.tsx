import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export const credentialInputClass =
    "block min-h-12 w-full rounded-xl border border-[#C4C0B8] bg-white px-4 text-sm font-medium text-[#101F30] outline-none focus:border-[#9E7F46] focus:ring-2 focus:ring-[#C6A56B]/40 dark:border-[#34506F] dark:bg-[#182C43] dark:text-[#F8F6F1]";

export function PasswordField({
    label,
    name,
    autoComplete,
    placeholder,
    inputClassName,
}: {
    label: string;
    name: string;
    autoComplete: "current-password" | "new-password";
    placeholder?: string;
    inputClassName?: string;
}) {
    const id = useId();
    const [visible, setVisible] = useState(false);
    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-bold">
                {label}
            </label>
            <div className="relative">
                <input
                    id={id}
                    name={name}
                    type={visible ? "text" : "password"}
                    autoComplete={autoComplete}
                    maxLength={72}
                    required
                    placeholder={placeholder}
                    className={`${inputClassName ?? credentialInputClass} pr-12`}
                />
                <button
                    type="button"
                    aria-controls={id}
                    aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
                    onClick={() => setVisible(!visible)}
                    className={`absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl ${
                        inputClassName
                            ? "text-[#7A857F] hover:text-[#E06236] focus-visible:outline-2 focus-visible:outline-[#E06236] dark:text-[#9FB0A7]"
                            : "text-[#576561] hover:text-[#9E7F46] focus-visible:outline-2 focus-visible:outline-[#9E7F46] dark:text-[#B3C1BD]"
                    }`}
                >
                    {visible ? (
                        <EyeOff size={18} aria-hidden />
                    ) : (
                        <Eye size={18} aria-hidden />
                    )}
                </button>
            </div>
        </div>
    );
}

export function validateNewPassword(
    password: string,
    confirmation: string
): string {
    if (password !== confirmation) return "The passwords do not match.";
    if ([...password].length < 15 || !password.trim())
        return "Use at least 15 characters.";
    if (new TextEncoder().encode(password).length > 72)
        return "Use a shorter password. The limit is 72 UTF-8 bytes.";
    return "";
}
