export type PostalPostOffice = {
    name: string;
    branchType: string;
    deliveryStatus: string;
    state: string;
    district: string;
    block: string;
    division: string;
    region: string;
    circle: string;
    pincode: string;
};

export type PostalLookupResponse =
    | {
          status: "success";
          pinCode: string;
          message: string;
          postOffices: PostalPostOffice[];
      }
    | {
          status: "invalid";
          pinCode: string;
          message: string;
      }
    | {
          status: "network_error";
          pinCode: string;
          message: string;
      };

type RawPostOffice = Record<string, unknown>;

type RawPostalApiEntry = {
    Message?: unknown;
    Status?: unknown;
    PostOffice?: unknown;
};

const POSTAL_API_BASE = "https://api.postalpincode.in/pincode";
const REQUEST_TIMEOUT_MS = 10_000;
const pinCodeCache = new Map<string, PostalLookupResponse>();

/**
 * Strips non-digit characters and limits PIN code input to 6 digits.
 */
export function sanitizePinCodeInput(value: string): string {
    return value.replace(/\D/g, "").slice(0, 6);
}

/**
 * Normalizes API string values while treating "NA", "N/A", and empty placeholders as unavailable.
 */
export function sanitizePostalValue(value: unknown): string {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!trimmed || /^(n\/?a|null|undefined|-+)$/i.test(trimmed)) {
        return "";
    }
    return trimmed;
}

function normalizePostOffice(raw: unknown): PostalPostOffice | null {
    if (!raw || typeof raw !== "object") return null;
    const item = raw as RawPostOffice;
    const name = sanitizePostalValue(item.Name);
    const state = sanitizePostalValue(item.State);
    const district = sanitizePostalValue(item.District);
    const block = sanitizePostalValue(item.Block);
    const division = sanitizePostalValue(item.Division);
    const region = sanitizePostalValue(item.Region);

    if (!name && !state && !district) {
        return null;
    }

    return {
        name,
        branchType: sanitizePostalValue(item.BranchType),
        deliveryStatus: sanitizePostalValue(item.DeliveryStatus),
        state,
        district,
        block,
        division,
        region,
        circle: sanitizePostalValue(item.Circle),
        pincode: sanitizePostalValue(item.Pincode),
    };
}

export function clearPostalPinCodeCache(): void {
    pinCodeCache.clear();
}

/**
 * Dynamically fetches postal metadata for a 6-digit Indian PIN code.
 * Never throws for API or network failures; only rethrows caller-initiated aborts.
 */
export async function fetchPostalPinCode(
    pinCode: string,
    options?: { signal?: AbortSignal; forceRefresh?: boolean }
): Promise<PostalLookupResponse> {
    const cleanPin = sanitizePinCodeInput(pinCode);
    if (!/^\d{6}$/.test(cleanPin)) {
        return {
            status: "invalid",
            pinCode: cleanPin,
            message: "Enter a valid 6-digit Indian PIN code.",
        };
    }

    if (!options?.forceRefresh) {
        const cached = pinCodeCache.get(cleanPin);
        if (cached) {
            return cached;
        }
    }

    const controller = new AbortController();
    const externalSignal = options?.signal;
    const abortFromCaller = () => controller.abort(externalSignal?.reason);

    if (externalSignal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
    }

    externalSignal?.addEventListener("abort", abortFromCaller, { once: true });
    const timeoutId = window.setTimeout(() => {
        controller.abort(new DOMException("Request timed out", "TimeoutError"));
    }, REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(`${POSTAL_API_BASE}/${cleanPin}`, {
            method: "GET",
            signal: controller.signal,
            headers: {
                Accept: "application/json",
            },
        });

        if (!response.ok) {
            return {
                status: "network_error",
                pinCode: cleanPin,
                message:
                    "Postal lookup service is temporarily unavailable. Retry or enter your address manually.",
            };
        }

        const payload = (await response.json().catch(() => null)) as unknown;
        if (!Array.isArray(payload) || payload.length === 0 || !payload[0] || typeof payload[0] !== "object") {
            return {
                status: "network_error",
                pinCode: cleanPin,
                message:
                    "Received an unexpected response from the postal service. Retry or enter your address manually.",
            };
        }

        const entry = payload[0] as RawPostalApiEntry;
        const apiStatus =
            typeof entry.Status === "string" ? entry.Status.trim().toLowerCase() : "";

        if (apiStatus === "success" && Array.isArray(entry.PostOffice)) {
            const postOffices = entry.PostOffice.map(normalizePostOffice).filter(
                (item): item is PostalPostOffice => item !== null
            );

            if (postOffices.length === 0) {
                const invalidEmpty: PostalLookupResponse = {
                    status: "invalid",
                    pinCode: cleanPin,
                    message:
                        "No post office details were found for this PIN code. Check the PIN or enter your address manually.",
                };
                pinCodeCache.set(cleanPin, invalidEmpty);
                return invalidEmpty;
            }

            const successResult: PostalLookupResponse = {
                status: "success",
                pinCode: cleanPin,
                message:
                    sanitizePostalValue(entry.Message) ||
                    `${postOffices.length} post office${postOffices.length === 1 ? "" : "s"} found.`,
                postOffices,
            };
            pinCodeCache.set(cleanPin, successResult);
            return successResult;
        }

        const invalidResult: PostalLookupResponse = {
            status: "invalid",
            pinCode: cleanPin,
            message:
                "Invalid PIN code. No postal records found—please verify the 6-digit PIN or enter your address manually.",
        };
        pinCodeCache.set(cleanPin, invalidResult);
        return invalidResult;
    } catch (error) {
        if (externalSignal?.aborted) {
            throw error;
        }
        return {
            status: "network_error",
            pinCode: cleanPin,
            message:
                "Could not verify PIN code due to a network or timeout issue. Retry or enter your address manually.",
        };
    } finally {
        window.clearTimeout(timeoutId);
        externalSignal?.removeEventListener("abort", abortFromCaller);
    }
}
