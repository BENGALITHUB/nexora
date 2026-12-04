import { useCallback, useEffect, useRef, useState } from "react";
import type { Path, PathValue, UseFormSetValue } from "react-hook-form";
import {
    fetchPostalPinCode,
    sanitizePinCodeInput,
    type PostalPostOffice,
} from "./postalPinCodeApi";

export type PostalAddressFields = {
    state: string;
    district: string;
    city: string;
    pinCode: string;
    postOffice?: string;
    block?: string;
    division?: string;
    region?: string;
};

export type PostalFieldKey =
    | "state"
    | "district"
    | "city"
    | "postOffice"
    | "block"
    | "division"
    | "region";

export type PinLookupStatus =
    | "idle"
    | "loading"
    | "success"
    | "invalid"
    | "network_error";

type UsePinCodeLookupOptions<TFieldValues extends PostalAddressFields> = {
    pinCode: string;
    setValue: UseFormSetValue<TFieldValues>;
    onStatus?: (message: string) => void;
};

export function usePinCodeLookup<TFieldValues extends PostalAddressFields>({
    pinCode,
    setValue,
    onStatus,
}: UsePinCodeLookupOptions<TFieldValues>) {
    const [lookupStatus, setLookupStatus] = useState<PinLookupStatus>("idle");
    const [lookupMessage, setLookupMessage] = useState<string | null>(null);
    const [postOffices, setPostOffices] = useState<PostalPostOffice[]>([]);
    const [selectedPostOfficeName, setSelectedPostOfficeName] = useState("");
    const [isManualPostOffice, setIsManualPostOffice] = useState(false);

    const onStatusRef = useRef(onStatus);
    onStatusRef.current = onStatus;
    const manuallyEditedRef = useRef<Set<PostalFieldKey>>(new Set());
    const abortControllerRef = useRef<AbortController | null>(null);
    const requestIdRef = useRef(0);
    const activePinRef = useRef("");
    const completedPinRef = useRef("");

    const setFieldValue = useCallback(
        (
            field: PostalFieldKey,
            value: string,
            options?: { force?: boolean; shouldValidate?: boolean }
        ) => {
            if (!options?.force && manuallyEditedRef.current.has(field)) {
                return;
            }
            setValue(
                field as Path<TFieldValues>,
                value as PathValue<TFieldValues, Path<TFieldValues>>,
                {
                    shouldValidate: options?.shouldValidate ?? Boolean(value),
                    shouldDirty: true,
                }
            );
        },
        [setValue]
    );

    const applyPostOfficeDetails = useCallback(
        (office: PostalPostOffice, forcePostOffice = false) => {
            setSelectedPostOfficeName(office.name);
            setFieldValue("state", office.state);
            setFieldValue("district", office.district);
            setFieldValue("city", office.block || office.name || office.district);
            setFieldValue("postOffice", office.name, { force: forcePostOffice });
            setFieldValue("block", office.block, { shouldValidate: false });
            setFieldValue("division", office.division, { shouldValidate: false });
            setFieldValue("region", office.region, { shouldValidate: false });
        },
        [setFieldValue]
    );

    const markFieldManuallyEdited = useCallback(
        (field: PostalFieldKey, currentValue: string) => {
            if (currentValue.trim() === "") {
                manuallyEditedRef.current.delete(field);
            } else {
                manuallyEditedRef.current.add(field);
            }
        },
        []
    );

    const runLookup = useCallback(
        async (rawPin: string, forceRefresh = false) => {
            const cleanPin = sanitizePinCodeInput(rawPin);
            if (!/^\d{6}$/.test(cleanPin)) {
                abortControllerRef.current?.abort();
                abortControllerRef.current = null;
                requestIdRef.current += 1;
                activePinRef.current = "";
                completedPinRef.current = "";
                setLookupStatus("idle");
                setLookupMessage(null);
                setPostOffices([]);
                setSelectedPostOfficeName("");
                setIsManualPostOffice(false);
                return;
            }

            if (
                !forceRefresh &&
                (activePinRef.current === cleanPin || completedPinRef.current === cleanPin)
            ) {
                return;
            }

            abortControllerRef.current?.abort();
            const controller = new AbortController();
            abortControllerRef.current = controller;
            const requestId = ++requestIdRef.current;
            activePinRef.current = cleanPin;

            setLookupStatus("loading");
            setLookupMessage("Looking up postal details…");
            onStatusRef.current?.(`Fetching postal details for PIN code ${cleanPin}…`);

            try {
                const result = await fetchPostalPinCode(cleanPin, {
                    signal: controller.signal,
                    forceRefresh,
                });

                if (requestId !== requestIdRef.current) {
                    return;
                }

                activePinRef.current = "";

                if (result.status === "success") {
                    completedPinRef.current = cleanPin;
                    setPostOffices(result.postOffices);
                    setIsManualPostOffice(manuallyEditedRef.current.has("postOffice"));
                    const primaryOffice = result.postOffices[0];
                    applyPostOfficeDetails(primaryOffice, false);
                    const countText =
                        result.postOffices.length === 1
                            ? `1 post office found (${primaryOffice.name}).`
                            : `${result.postOffices.length} post offices found. Select one if needed.`;
                    setLookupStatus("success");
                    setLookupMessage(`PIN code verified · ${countText}`);
                    onStatusRef.current?.(`PIN code ${cleanPin} verified. ${countText}`);
                } else if (result.status === "invalid") {
                    completedPinRef.current = cleanPin;
                    setPostOffices([]);
                    setSelectedPostOfficeName("");
                    setIsManualPostOffice(false);
                    setLookupStatus("invalid");
                    setLookupMessage(result.message);
                    onStatusRef.current?.(result.message);
                } else {
                    completedPinRef.current = "";
                    setPostOffices([]);
                    setSelectedPostOfficeName("");
                    setLookupStatus("network_error");
                    setLookupMessage(result.message);
                    onStatusRef.current?.(result.message);
                }
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") {
                    return;
                }
                if (requestId !== requestIdRef.current) {
                    return;
                }
                activePinRef.current = "";
                completedPinRef.current = "";
                const fallbackMessage =
                    "Could not verify PIN code due to a network error. Retry or enter your address manually.";
                setLookupStatus("network_error");
                setLookupMessage(fallbackMessage);
                onStatusRef.current?.(fallbackMessage);
            }
        },
        [applyPostOfficeDetails]
    );

    useEffect(() => {
        const cleanPin = sanitizePinCodeInput(pinCode || "");
        if (cleanPin.length === 6) {
            void runLookup(cleanPin, false);
        } else {
            abortControllerRef.current?.abort();
            abortControllerRef.current = null;
            requestIdRef.current += 1;
            activePinRef.current = "";
            completedPinRef.current = "";
            setLookupStatus("idle");
            setLookupMessage(null);
            setPostOffices([]);
            setSelectedPostOfficeName("");
            setIsManualPostOffice(false);
        }
    }, [pinCode, runLookup]);

    useEffect(() => {
        return () => {
            abortControllerRef.current?.abort();
        };
    }, []);

    const handlePostOfficeSelect = useCallback(
        (nextValue: string) => {
            if (nextValue === "__manual__") {
                setIsManualPostOffice(true);
                setSelectedPostOfficeName("");
                manuallyEditedRef.current.add("postOffice");
                return;
            }
            const matched = postOffices.find((office) => office.name === nextValue);
            if (!matched) return;
            setIsManualPostOffice(false);
            manuallyEditedRef.current.delete("postOffice");
            applyPostOfficeDetails(matched, true);
            onStatusRef.current?.(`Selected post office ${matched.name}.`);
        },
        [applyPostOfficeDetails, postOffices]
    );

    const retryLookup = useCallback(() => {
        const cleanPin = sanitizePinCodeInput(pinCode || "");
        if (cleanPin.length === 6) {
            void runLookup(cleanPin, true);
        }
    }, [pinCode, runLookup]);

    const switchToPostOfficeDropdown = useCallback(() => {
        if (postOffices.length <= 1) return;
        setIsManualPostOffice(false);
        manuallyEditedRef.current.delete("postOffice");
        const fallbackOffice =
            postOffices.find((office) => office.name === selectedPostOfficeName) ??
            postOffices[0];
        if (fallbackOffice) {
            applyPostOfficeDetails(fallbackOffice, true);
        }
    }, [applyPostOfficeDetails, postOffices, selectedPostOfficeName]);

    return {
        lookupStatus,
        lookupMessage,
        postOffices,
        selectedPostOfficeName,
        isManualPostOffice,
        markFieldManuallyEdited,
        handlePostOfficeSelect,
        switchToPostOfficeDropdown,
        retryLookup,
    };
}
