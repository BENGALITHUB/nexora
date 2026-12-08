import React, { useState, useEffect, useCallback, useMemo } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { Link, useSearchParams, useOutletContext } from "react-router-dom";
import {
    Zap,
    Plus,
    Clock,
    MapPin,
    Send,
    AlertCircle,
    AlertTriangle,
    RefreshCw,
    Upload,
    X,
    CheckCircle2,
    FileVideo,
    Image as ImageIcon,
    Compass,
    Edit3,
    XCircle,
} from "lucide-react";
import { LocationManagerPanel } from "../../components/customer/LocationManagerPanel";
import {
    GoogleMapsLocationPicker,
    type ConfirmedGoogleLocation,
} from "../../components/customer/GoogleMapsLocationPicker";
import {
    getCustomerRequests,
    createServiceRequest,
    cancelServiceRequest,
    getSavedAddresses,
    getServiceCategories,
    getServiceLocations,
    checkProviderServiceability,
    type CustomerServiceRequestItem,
    type CustomerSavedAddressItem,
    type ResolvedLocationResult,
    type ServiceCategoryItem,
    type ServiceLocationRegion,
    type ServiceRequestQuestionAnswer,
    type CustomerProfileData,
} from "../../features/customer/customerApi";

interface OptionalOutletContext {
    profile?: CustomerProfileData;
    locations?: ServiceLocationRegion[];
    showToast?: (msg: string) => void;
    refreshData?: () => Promise<void>;
}

const MAX_ATTACHMENT_COUNT = 3;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MEDIA_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
    "video/quicktime",
]);

function getTodayYmd(now: Date = new Date()): string {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function getDefaultFutureTime(now: Date = new Date()): string {
    const future = new Date(now.getTime() + 60 * 60 * 1000);
    if (getTodayYmd(future) !== getTodayYmd(now)) {
        return "23:59";
    }
    const hh = String(future.getHours()).padStart(2, "0");
    const mm = String(future.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
}

function validateScheduleInput(
    dateStr: string,
    timeStr: string,
    urgency: "IMMEDIATE" | "TODAY" | "SCHEDULED",
    now: Date = new Date()
): string | null {
    const today = getTodayYmd(now);
    if (!dateStr.trim()) {
        return "Please select a preferred date.";
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        if (dateStr < today) {
            return "Preferred date cannot be in the past.";
        }
        if (urgency === "TODAY" && dateStr !== today) {
            return "Requests with Today urgency must use today's date.";
        }
        if (dateStr === today && urgency !== "IMMEDIATE") {
            const hhmm = timeStr.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
            if (hhmm) {
                const [y, m, d] = dateStr.split("-").map(Number);
                const chosen = new Date(y, m - 1, d, Number(hhmm[1]), Number(hhmm[2]), 0, 0);
                if (chosen.getTime() < now.getTime() - 60_000) {
                    return "Preferred time cannot be in the past. Pick a future time today or choose Scheduled for another date.";
                }
            }
        }
    }
    if (!timeStr.trim()) {
        return "Please choose a preferred time.";
    }
    return null;
}

export const ServiceRequestsPage: React.FC = () => {
    const outlet = useOutletContext<OptionalOutletContext | null>();
    const profile = outlet?.profile;
    const notify = useCallback(
        (msg: string) => {
            outlet?.showToast?.(msg);
        },
        [outlet]
    );

    const [searchParams] = useSearchParams();
    const queryCat = searchParams.get("cat") || "";
    const querySub = searchParams.get("sub") || "";
    const queryService = searchParams.get("service") || "";
    const queryProviderId = searchParams.get("providerId") || "";

    const [activeTab, setActiveTab] = useState<"LIST" | "NEW">(
        queryCat || querySub || queryService ? "NEW" : "LIST"
    );
    const [formStep, setFormStep] = useState<"EDIT" | "REVIEW">("EDIT");
    const [requests, setRequests] = useState<CustomerServiceRequestItem[]>([]);
    const [addresses, setAddresses] = useState<CustomerSavedAddressItem[]>([]);
    const [categories, setCategories] = useState<ServiceCategoryItem[]>([]);
    const [regions, setRegions] = useState<ServiceLocationRegion[]>(
        outlet?.locations || []
    );

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [actionMessage, setActionMessage] = useState<string | null>(null);
    const [latestConfirmation, setLatestConfirmation] =
        useState<CustomerServiceRequestItem | null>(null);

    // Core form state
    const [category, setCategory] = useState(queryCat);
    const [subcategory, setSubcategory] = useState(querySub);
    const [serviceName, setServiceName] = useState(queryService || querySub);
    const [description, setDescription] = useState("");
    const [address, setAddress] = useState(profile?.location?.address || "");
    const [city, setCity] = useState(profile?.location?.city || "");
    const [pinCode, setPinCode] = useState(profile?.location?.pinCode || "");
    const [latitude, setLatitude] = useState<number | undefined>(undefined);
    const [longitude, setLongitude] = useState<number | undefined>(undefined);
    const [formattedAddress, setFormattedAddress] = useState("");
    const [placeId, setPlaceId] = useState<string | undefined>(undefined);
    const [locationConfirmed, setLocationConfirmed] = useState(false);
    const [showGoogleMapPicker, setShowGoogleMapPicker] = useState(false);
    const [urgency, setUrgency] = useState<"IMMEDIATE" | "TODAY" | "SCHEDULED">(
        "TODAY"
    );
    const [preferredDate, setPreferredDate] = useState(() => getTodayYmd());
    const [preferredTime, setPreferredTime] = useState(() => getDefaultFutureTime());
    const [budgetInput, setBudgetInput] = useState<string>("");
    const [attachments, setAttachments] = useState<File[]>([]);
    const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>({});
    const [showLocationPicker, setShowLocationPicker] = useState(false);

    const [submitting, setSubmitting] = useState(false);
    const [cancellingId, setCancellingId] = useState<string | null>(null);
    const [checkingServiceability, setCheckingServiceability] = useState(false);
    const [serviceabilityError, setServiceabilityError] = useState<string | null>(null);

    useEffect(() => {
        if (!queryProviderId || latitude === undefined || longitude === undefined) {
            setCheckingServiceability(false);
            setServiceabilityError(null);
            return;
        }
        let cancelled = false;
        const timer = setTimeout(async () => {
            setCheckingServiceability(true);
            try {
                const res = await checkProviderServiceability(queryProviderId, latitude, longitude);
                if (cancelled) return;
                if (!res.serviceable) {
                    setServiceabilityError(
                        res.message || "This area is not serviceable, try another location."
                    );
                } else {
                    setServiceabilityError(null);
                }
            } catch {
                if (cancelled) return;
                setServiceabilityError(
                    "Unable to verify service area coverage. Please try another location."
                );
            } finally {
                if (!cancelled) {
                    setCheckingServiceability(false);
                }
            }
        }, 250);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [queryProviderId, latitude, longitude]);

const ACCEPTED_OR_BEYOND_BOOKING_STATUSES = new Set([
    "PROVIDER_ACCEPTED",
    "PROVIDER_EN_ROUTE",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
]);

    const loadRequestsData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [reqs, addrs, cats, locs] = await Promise.all([
                getCustomerRequests(),
                getSavedAddresses().catch(() => [] as CustomerSavedAddressItem[]),
                getServiceCategories(),
                outlet?.locations?.length
                    ? Promise.resolve(outlet.locations)
                    : getServiceLocations().catch(() => [] as ServiceLocationRegion[]),
            ]);
            setRequests(
                reqs.filter(
                    (req) => !ACCEPTED_OR_BEYOND_BOOKING_STATUSES.has(req.bookingStatus || "")
                )
            );
            setAddresses(addrs);
            setCategories(cats);
            setRegions(locs);

            setCategory((prevCat) => {
                if (prevCat) return prevCat;
                if (queryCat) return queryCat;
                return cats[0]?.name || "";
            });

            if (!address) {
                const defaultSaved = addrs.find((a) => a.isDefault) || addrs[0];
                if (defaultSaved) {
                    setAddress(defaultSaved.addressLine);
                    setCity(defaultSaved.city);
                    setPinCode(defaultSaved.pinCode);
                }
            }
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load service requests."
            );
        } finally {
            setLoading(false);
        }
    }, [address, outlet?.locations, queryCat]);

    useEffect(() => {
        void loadRequestsData();
    }, [loadRequestsData]);

    const selectedCategoryObj = useMemo(
        () =>
            categories.find(
                (c) =>
                    c.name.toLowerCase() === category.toLowerCase() ||
                    c.slug.toLowerCase() === category.toLowerCase()
            ) || null,
        [categories, category]
    );

    const availableSubcategories = useMemo(() => {
        if (!selectedCategoryObj) return [];
        if (selectedCategoryObj.subcategoryDetails?.length) {
            return selectedCategoryObj.subcategoryDetails.filter((s) => s.active !== false);
        }
        return (selectedCategoryObj.subcategories || []).map((name, idx) => ({
            id: `${selectedCategoryObj.id}-sub-${idx}`,
            name,
            slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            description: "",
            active: true,
            services: [],
        }));
    }, [selectedCategoryObj]);

    const selectedSubcategoryObj = useMemo(
        () =>
            availableSubcategories.find(
                (s) =>
                    s.name.toLowerCase() === subcategory.toLowerCase() ||
                    s.slug.toLowerCase() === subcategory.toLowerCase()
            ) || null,
        [availableSubcategories, subcategory]
    );

    const availableServices = useMemo(
        () => selectedSubcategoryObj?.services || [],
        [selectedSubcategoryObj]
    );

    // Sync query params if navigating from catalogue/provider pages
    useEffect(() => {
        if (queryCat) {
            setCategory(queryCat);
            setActiveTab("NEW");
            setFormStep("EDIT");
        }
        if (querySub) {
            setSubcategory(querySub);
        }
        if (queryService) {
            setServiceName(queryService);
        } else if (querySub) {
            setServiceName(querySub);
        } else if (queryCat && !serviceName) {
            setServiceName(`${queryCat} Inspection & Repair`);
        }
    }, [queryCat, querySub, queryService, serviceName]);

    // Default first subcategory / service when category changes & none selected
    useEffect(() => {
        if (!selectedCategoryObj) return;
        if (!subcategory && availableSubcategories.length > 0) {
            const firstSub = availableSubcategories[0];
            setSubcategory(firstSub.name);
            if (!serviceName) {
                setServiceName(
                    firstSub.services[0]?.name ||
                        firstSub.name ||
                        `${selectedCategoryObj.name} Inspection & Repair`
                );
            }
        } else if (!serviceName) {
            setServiceName(`${selectedCategoryObj.name} Inspection & Repair`);
        }
    }, [selectedCategoryObj, availableSubcategories, subcategory, serviceName]);

    const handleCategoryChange = (nextCategory: string) => {
        setCategory(nextCategory);
        const catObj = categories.find((c) => c.name === nextCategory);
        const nextSub = catObj?.subcategoryDetails?.[0] || null;
        const nextSubName =
            nextSub?.name || catObj?.subcategories?.[0] || "";
        const nextSvcName =
            nextSub?.services?.[0]?.name ||
            nextSubName ||
            `${nextCategory} Inspection & Repair`;
        setSubcategory(nextSubName);
        setServiceName(nextSvcName);
        setQuestionAnswers({});
    };

    const handleSubcategoryChange = (nextSubName: string) => {
        setSubcategory(nextSubName);
        const subObj = availableSubcategories.find((s) => s.name === nextSubName);
        setServiceName(subObj?.services?.[0]?.name || nextSubName);
    };

    const handleUrgencyChange = (nextUrgency: "IMMEDIATE" | "TODAY" | "SCHEDULED") => {
        setUrgency(nextUrgency);
        const today = getTodayYmd();
        if (nextUrgency === "IMMEDIATE") {
            setPreferredDate(today);
            setPreferredTime("Immediate (ASAP)");
        } else if (nextUrgency === "TODAY") {
            setPreferredDate(today);
            if (/immediate|asap/i.test(preferredTime) || !preferredTime) {
                setPreferredTime(getDefaultFutureTime());
            }
        } else {
            const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
            if (preferredDate === today || !preferredDate) {
                setPreferredDate(getTodayYmd(tomorrow));
            }
            if (/immediate|asap/i.test(preferredTime) || !preferredTime) {
                setPreferredTime("10:00");
            }
        }
    };

    const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        const chosen = Array.from(e.target.files || []);
        e.target.value = "";
        if (chosen.length === 0) return;
        setSubmitError(null);

        const nextList = [...attachments];
        for (const file of chosen) {
            if (!ALLOWED_MEDIA_TYPES.has(file.type)) {
                setSubmitError(
                    `Unsupported attachment "${file.name}". Upload JPEG, PNG, WEBP, GIF images or MP4, WEBM, MOV videos.`
                );
                return;
            }
            if (file.size > MAX_ATTACHMENT_BYTES) {
                setSubmitError(
                    `File "${file.name}" exceeds the 5 MB limit.`
                );
                return;
            }
            if (nextList.length >= MAX_ATTACHMENT_COUNT) {
                setSubmitError(`You can attach up to ${MAX_ATTACHMENT_COUNT} photos or videos.`);
                return;
            }
            nextList.push(file);
        }
        setAttachments(nextList);
    };

    const removeAttachment = (index: number) => {
        setAttachments((prev) => prev.filter((_, i) => i !== index));
    };

    const handleApplyResolvedLocation = (resolved: ResolvedLocationResult) => {
        if (resolved.addressLine) setAddress(resolved.addressLine);
        if (resolved.city) setCity(resolved.city);
        if (resolved.pinCode) setPinCode(resolved.pinCode);
        if (typeof resolved.latitude === "number") setLatitude(resolved.latitude);
        if (typeof resolved.longitude === "number") setLongitude(resolved.longitude);
        setShowLocationPicker(false);
        notify(`Service address updated to ${resolved.label}.`);
    };

    const handleConfirmGoogleLocation = (loc: ConfirmedGoogleLocation) => {
        setAddress(loc.addressLine);
        setFormattedAddress(loc.formattedAddress);
        if (loc.city) setCity(loc.city);
        if (loc.pinCode) setPinCode(loc.pinCode);
        setLatitude(loc.latitude);
        setLongitude(loc.longitude);
        setPlaceId(loc.placeId);
        setLocationConfirmed(true);
        setShowGoogleMapPicker(false);
        notify("Service location pinned and confirmed on Google Maps.");
    };

    const validateFormBeforeReview = (): boolean => {
        setSubmitError(null);
        if (!category.trim()) {
            setSubmitError("Please select a service category.");
            return false;
        }
        if (!serviceName.trim() || serviceName.trim().length < 2) {
            setSubmitError("Please choose or enter a service name.");
            return false;
        }
        if (description.trim().length < 10) {
            setSubmitError("Please describe your requirement in at least 10 characters.");
            return false;
        }
        if (address.trim().length < 5 || city.trim().length < 2) {
            setSubmitError("Please provide a valid street address and city.");
            return false;
        }
        if (!/^\d{6}$/.test(pinCode.trim())) {
            setSubmitError("Please enter a valid 6-digit PIN code.");
            return false;
        }
        const scheduleErr = validateScheduleInput(preferredDate, preferredTime, urgency);
        if (scheduleErr) {
            setSubmitError(scheduleErr);
            return false;
        }
        if (budgetInput.trim()) {
            const parsed = Number(budgetInput.trim());
            if (!Number.isFinite(parsed) || parsed < 100 || parsed > 50000) {
                setSubmitError("Optional budget must be between ₹100 and ₹50,000.");
                return false;
            }
        }
        return true;
    };

    const handleProceedToReview = (e: React.FormEvent) => {
        e.preventDefault();
        if (validateFormBeforeReview()) {
            setFormStep("REVIEW");
        }
    };

    const builtQuestionAnswers: ServiceRequestQuestionAnswer[] = useMemo(() => {
        const questions = selectedCategoryObj?.questions || [];
        return questions
            .filter((q) => Boolean(questionAnswers[q.id]?.trim()))
            .map((q) => ({
                questionId: q.id,
                prompt: q.prompt,
                answer: questionAnswers[q.id].trim(),
            }));
    }, [selectedCategoryObj, questionAnswers]);

    const handleConfirmSubmit = async () => {
        if (!validateFormBeforeReview()) {
            setFormStep("EDIT");
            return;
        }
        setSubmitError(null);
        setSubmitting(true);
        try {
            const budgetNum = budgetInput.trim() ? Number(budgetInput.trim()) : undefined;
            const res = await createServiceRequest({
                category,
                subcategory: subcategory || undefined,
                serviceName: serviceName.trim(),
                description: description.trim(),
                address: address.trim(),
                formattedAddress: formattedAddress.trim() || undefined,
                placeId,
                city: city.trim(),
                pinCode: pinCode.trim(),
                latitude,
                longitude,
                preferredDate,
                preferredTime,
                urgency,
                budget: budgetNum,
                preferredProviderId: queryProviderId || undefined,
                questionResponses: builtQuestionAnswers.length
                    ? builtQuestionAnswers
                    : undefined,
                attachments: attachments.length ? attachments : undefined,
            });

            setLatestConfirmation(res.request);
            setRequests((prev) => [
                res.request,
                ...prev.filter((item) => item.offerId !== res.request.offerId),
            ]);
            notify(res.message);
            await outlet?.refreshData?.().catch(() => {});

            setFormStep("EDIT");
            setActiveTab("LIST");
            setDescription("");
            setBudgetInput("");
            setAttachments([]);
            setQuestionAnswers({});
        } catch (err) {
            setSubmitError(
                err instanceof Error ? err.message : "Failed to submit service request."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleCancelRequest = async (req: CustomerServiceRequestItem) => {
        setCancellingId(req.offerId);
        setActionMessage(null);
        setError(null);
        try {
            const updated = await cancelServiceRequest(
                req.offerId,
                "Cancelled from customer portal"
            );
            setRequests((prev) =>
                prev.map((item) =>
                    item.offerId === updated.offerId ? updated : item
                )
            );
            if (latestConfirmation?.offerId === updated.offerId) {
                setLatestConfirmation(updated);
            }
            const msg = `Request ${updated.offerId} cancelled successfully.`;
            setActionMessage(msg);
            notify(msg);
            await outlet?.refreshData?.().catch(() => {});
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not cancel this service request."
            );
        } finally {
            setCancellingId(null);
        }
    };

    const getStatusBadge = (status: CustomerServiceRequestItem["status"]) => {
        switch (status) {
            case "ACCEPTED":
                return {
                    cls: "bg-[#E6F4EC] dark:bg-emerald-500/15 text-[#16A34A] dark:text-emerald-400 border border-[#CBEAD7] dark:border-emerald-500/30",
                    label: "Provider Matched & Accepted",
                    leftBorder: "border-l-[#10B981] dark:border-l-[#34D399]",
                };
            case "NO_MATCH":
                return {
                    cls: "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/30",
                    label: "NO_MATCH — No Eligible Provider Found",
                    leftBorder: "border-l-[#D97706] dark:border-l-[#E2B94B]",
                };
            case "REJECTED":
            case "EXPIRED":
            case "CANCELLED":
                return {
                    cls: "bg-[#F1F5F9] dark:bg-slate-800/70 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700",
                    label: status,
                    leftBorder: "border-l-[#CBD5E1] dark:border-l-[#475569]",
                };
            default:
                return {
                    cls: "bg-[#EFF6FF] dark:bg-sky-500/15 text-[#2563EB] dark:text-sky-400 border border-[#DBEAFE] dark:border-sky-500/30",
                    label: "Matching Nearby Technicians…",
                    leftBorder: "border-l-[#3B82F6] dark:border-l-[#60A5FA]",
                };
        }
    };

    const renderMatchingTracker = (req: CustomerServiceRequestItem) => {
        const isBookingCancelled =
            req.status === "CANCELLED" && req.bookingStatus === "CANCELLED";
        const steps = [
            { key: "REQUEST", label: "Request Saved", done: true },
            {
                key: "BOOKING",
                label: `Booking: ${req.bookingStatus || "REQUESTED"}`,
                done: Boolean(req.bookingId && !isBookingCancelled),
                isCancelledBooking: isBookingCancelled,
            },
            {
                key: "MATCHING",
                label:
                    req.status === "NO_MATCH"
                        ? "NO_MATCH"
                        : req.status === "CANCELLED"
                        ? "Cancelled"
                        : req.status === "ACCEPTED"
                        ? "Provider Found"
                        : "Dispatching Offers",
                done: req.status === "ACCEPTED",
                isNoMatch: req.status === "NO_MATCH",
                isCancelled: req.status === "CANCELLED",
            },
            {
                key: "CONFIRMED",
                label: "Provider Accepted",
                done: req.status === "ACCEPTED",
            },
        ];

        return (
            <div
                aria-label={`Matching progress for ${req.offerId}`}
                className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1"
            >
                {steps.map((step, idx) => (
                    <div
                        key={step.key}
                        className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 ${
                            step.isCancelledBooking
                                ? "bg-[#FEF2F2] dark:bg-rose-950/25 border-[#FECACA] dark:border-rose-900 text-[#B91C1C] dark:text-rose-300"
                                : step.isNoMatch
                                ? "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border-[#EDE0C2] dark:border-[#D4AF37]/30 text-[#9E7F46] dark:text-[#E2B94B]"
                                : step.isCancelled
                                ? "bg-[#FAF8F4] dark:bg-[#0B111A] border-[#EAE6DC] dark:border-[#1E293B] text-[#8C877E] dark:text-[#64748B]"
                                : step.done
                                ? "bg-[#EDF8F2] dark:bg-emerald-500/15 border-[#CBEAD7] dark:border-emerald-500/30 text-[#157A4C] dark:text-emerald-300"
                                : "bg-[#FAF8F4] dark:bg-[#0B111A] border-[#EAE6DC] dark:border-[#1E293B] text-[#8C877E] dark:text-[#64748B]"
                        }`}
                    >
                        {step.done && !step.isCancelledBooking && !step.isNoMatch && !step.isCancelled && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] dark:bg-emerald-400 shrink-0" />
                        )}
                        <span>{idx + 1}.</span>
                        <span className="truncate">{step.label}</span>
                    </div>
                ))}
            </div>
        );
    };

    const todayMin = getTodayYmd();

    return (
        <div className="w-full space-y-6">
            {/* Workflow Selector: One-Time vs Ongoing */}
            <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border-2 border-[#1C1B18] dark:border-[#D4AF37]/70 bg-white dark:bg-[#162032] p-4 shadow-sm transition-colors">
                    <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1C1B18] dark:text-[#F8FAFC]">
                            <Zap className="h-4 w-4 text-[#9E7F46] dark:text-[#E2B94B]" />
                            One-Time / Immediate Service
                        </span>
                        <span className="rounded-full bg-[#1C1B18] dark:bg-[#D4AF37] px-2.5 py-0.5 text-[10px] font-bold text-[#E0C797] dark:text-[#0B111A]">
                            Active
                        </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Instant or scheduled single-visit service with sequential provider matching.
                    </p>
                </div>
                <Link
                    to="/customer/ongoing-enquiries?create=1"
                    className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] p-4 shadow-sm transition hover:border-[#B89A56] dark:hover:border-[#D4AF37]/50"
                >
                    <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1C1B18] dark:text-[#F8FAFC]">
                            <RefreshCw className="h-4 w-4 text-[#9E7F46] dark:text-[#E2B94B]" />
                            Ongoing / Long-Term Service
                        </span>
                        <span className="text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                            Open Flow →
                        </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Daily, weekly, monthly, or indefinite recurring enquiries with multi-provider proposals.
                    </p>
                </Link>
            </div>

            <PortalHeaderBanner>
                <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        On-Demand Service Requests
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Submit doorstep requests, attach photos or videos, track matching progress, and manage active requests
                    </p>
                </div>

                <div className="flex items-center gap-2 p-1 rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B]">
                    <button
                        type="button"
                        onClick={() => setActiveTab("LIST")}
                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                            activeTab === "LIST"
                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-xs"
                                : "text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-white"
                        }`}
                    >
                        My Requests ({requests.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab("NEW");
                            setFormStep("EDIT");
                        }}
                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
                            activeTab === "NEW"
                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-xs"
                                : "text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-white"
                        }`}
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Post New Request</span>
                    </button>
                </div>
            </PortalHeaderBanner>

            {error && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs"
                >
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadRequestsData()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {actionMessage && (
                <div
                    role="status"
                    className="flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                    <span>{actionMessage}</span>
                    <button
                        type="button"
                        onClick={() => setActionMessage(null)}
                        aria-label="Dismiss status notice"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {latestConfirmation && activeTab === "LIST" && (
                <div
                    data-testid="request-confirmation-card"
                    role="status"
                    className={`rounded-[20px] p-5 border shadow-xs space-y-2 ${
                        latestConfirmation.status === "NO_MATCH"
                            ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800"
                            : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                    }`}
                >
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                            {latestConfirmation.status === "NO_MATCH" ? (
                                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                            ) : (
                                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                            )}
                            <div className="space-y-1 text-xs">
                                <h3 className="text-sm font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    Service Request Submitted: {latestConfirmation.offerId}
                                </h3>
                                <p className="text-[#6B675E] dark:text-[#94A3B8]">
                                    Booking{" "}
                                    <span className="font-mono font-bold">
                                        {latestConfirmation.bookingId || "Created"}
                                    </span>{" "}
                                    created in{" "}
                                    <span className="font-bold">
                                        {latestConfirmation.bookingStatus || "REQUESTED"}
                                    </span>{" "}
                                    status.{" "}
                                    {latestConfirmation.status === "NO_MATCH"
                                        ? latestConfirmation.matchingMeta?.noMatchReason ||
                                          "No eligible nearby provider matched yet (NO_MATCH)."
                                        : latestConfirmation.matchingMeta?.providerAssignedName
                                        ? `Matched & dispatched to ${latestConfirmation.matchingMeta.providerAssignedName}.`
                                        : "Provider matching workflow has been triggered."}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setLatestConfirmation(null)}
                            aria-label="Close confirmation card"
                            className="text-[#8C877E] hover:text-[#1C1B18] dark:hover:text-white"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            {activeTab === "LIST" && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#8C877E]">
                            Showing {requests.length} service request{requests.length === 1 ? "" : "s"}
                        </span>
                        <button
                            type="button"
                            onClick={() => void loadRequestsData()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold hover:border-[#B89A56]"
                        >
                            <RefreshCw className="w-3.5 h-3.5 text-[#9E7F46]" /> Refresh Matching Status
                        </button>
                    </div>

                    {loading ? (
                        <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#8C877E]">
                            Loading your service requests…
                        </div>
                    ) : requests.length === 0 ? (
                        <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B]">
                            <Zap className="w-10 h-10 mx-auto mb-3 text-[#9E7F46]" />
                            <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                No Service Requests Yet
                            </h3>
                            <p className="text-xs text-[#8C877E] mt-1 mb-4">
                                Submit a requirement to trigger live provider matching and booking creation.
                            </p>
                            <button
                                type="button"
                                onClick={() => setActiveTab("NEW")}
                                className="px-5 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition"
                            >
                                Submit Your First Request
                            </button>
                        </div>
                    ) : (
                        requests.map((req) => {
                            const badge = getStatusBadge(req.status);
                            const cancellable =
                                req.canCancel ??
                                ["PENDING", "MATCHING", "NO_MATCH"].includes(req.status);
                            return (
                                <div
                                    key={req.id}
                                    data-testid={`request-card-${req.offerId}`}
                                    className={`rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] border-l-[3px] ${badge.leftBorder} p-5 shadow-[0_2px_10px_-3px_rgba(28,27,24,0.06)] dark:shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)] space-y-4`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                                {req.offerId}
                                            </span>
                                            {req.bookingId && (
                                                <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#F2EFE9] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B]">
                                                    {req.bookingId} ({req.bookingStatus || "REQUESTED"})
                                                </span>
                                            )}
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                    req.urgency === "IMMEDIATE" ||
                                                    req.urgency === "EMERGENCY"
                                                        ? "bg-rose-500 text-white"
                                                        : req.urgency === "TODAY" ||
                                                          req.urgency === "HIGH"
                                                        ? "bg-[#FAF1DA] dark:bg-[#B89A56]/20 text-[#9E7F46] dark:text-[#E2B94B]"
                                                        : "bg-[#F2EFE9] dark:bg-[#1B2434] text-[#1C1B18] dark:text-[#E2B94B]"
                                                }`}
                                            >
                                                {req.urgency}
                                            </span>
                                        </div>

                                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${badge.cls}`}>
                                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                            <span>{badge.label}</span>
                                        </span>
                                    </div>

                                    <div>
                                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                            <span>{req.category}</span>
                                            {req.subcategory && <span>• {req.subcategory}</span>}
                                        </div>
                                        <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC] mt-0.5">
                                            {req.serviceName}
                                        </h3>
                                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1.5 bg-[#FAF8F4] dark:bg-[#0B111A] p-3.5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B]">
                                            {req.description}
                                        </p>
                                    </div>

                                    {renderMatchingTracker(req)}

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        <div className="flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                                            <span className="truncate">{req.address}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Clock className="w-3.5 h-3.5 text-[#8C877E] shrink-0" />
                                            <span>
                                                {req.requestedDate} • {req.preferredTime}
                                            </span>
                                        </div>
                                        <div className="sm:text-right font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {typeof req.budget === "number"
                                                ? `Budget: ₹${req.budget}`
                                                : "Budget: Flexible / Quote"}
                                        </div>
                                    </div>

                                    {req.mediaAttachments && req.mediaAttachments.length > 0 && (
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {req.mediaAttachments.map((media) => (
                                                <a
                                                    key={media.publicId}
                                                    href={media.secureUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F2EFE9] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[11px] font-semibold hover:border-[#B89A56]"
                                                >
                                                    {media.resourceType === "video" ? (
                                                        <FileVideo className="w-3.5 h-3.5 text-[#9E7F46]" />
                                                    ) : (
                                                        <ImageIcon className="w-3.5 h-3.5 text-[#9E7F46]" />
                                                    )}
                                                    <span>{media.originalName || "Attachment"}</span>
                                                </a>
                                            ))}
                                        </div>
                                    )}

                                    {req.status === "NO_MATCH" && (
                                        <div
                                            data-testid={`no-match-notice-${req.offerId}`}
                                            className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 space-y-2 text-xs text-amber-800 dark:text-amber-300"
                                        >
                                            <div className="flex items-start gap-2 font-bold">
                                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                                <span>
                                                    NO_MATCH:{" "}
                                                    {req.matchingMeta?.noMatchReason ||
                                                        "No eligible verified providers are currently available in this service area."}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                <Link
                                                    to="/customer/professionals"
                                                    className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#131B29] border border-amber-300 dark:border-amber-700 font-bold"
                                                >
                                                    Browse Verified Professionals
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("NEW")}
                                                    className="px-3.5 py-1.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] font-bold"
                                                >
                                                    Post Modified Request
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {req.matchedProvider && (
                                        <div className="p-3.5 rounded-xl bg-[#FAF6EC] dark:bg-[#1B2434]/60 border border-[#EDE0C2] dark:border-[#243044] flex items-center justify-between text-xs">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-[#1C1B18] dark:bg-[#D4AF37] flex items-center justify-center font-bold text-white dark:text-[#0B111A]">
                                                    {req.matchedProvider.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                        {req.matchedProvider.name}
                                                        {req.matchedProvider.rating > 0
                                                            ? ` (★ ${req.matchedProvider.rating})`
                                                            : ""}
                                                    </p>
                                                    <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                                        {req.status === "ACCEPTED"
                                                            ? "Provider accepted booking"
                                                            : "Offer dispatched — awaiting provider confirmation"}
                                                    </p>
                                                </div>
                                            </div>
                                            {req.matchedProvider.phone && (
                                                <a
                                                    href={`tel:${req.matchedProvider.phone}`}
                                                    className="px-4 py-2 rounded-full bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] font-semibold text-xs transition-colors"
                                                >
                                                    Call Provider
                                                </a>
                                            )}
                                        </div>
                                    )}

                                    {cancellable && (
                                        <div className="flex justify-end pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                                            <button
                                                type="button"
                                                disabled={cancellingId === req.offerId}
                                                onClick={() => void handleCancelRequest(req)}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold disabled:opacity-50"
                                            >
                                                <XCircle className="w-3.5 h-3.5" />
                                                {cancellingId === req.offerId
                                                    ? "Cancelling…"
                                                    : "Cancel Request"}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {activeTab === "NEW" && formStep === "REVIEW" && (
                <div
                    data-testid="request-review-panel"
                    className="p-6 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-5"
                >
                    <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3 flex items-center justify-between">
                        <div>
                            <h3 className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Review Your Service Request
                            </h3>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Confirm your service details before creating your REQUESTED booking and dispatching to nearby verified providers
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setFormStep("EDIT")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold hover:border-[#B89A56]"
                        >
                            <Edit3 className="w-3.5 h-3.5" /> Edit Details
                        </button>
                    </div>

                    {submitError && (
                        <div
                            role="alert"
                            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300"
                        >
                            {submitError}
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs">
                        <div>
                            <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                                Category → Subcategory → Service
                            </span>
                            <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                {category}
                                {subcategory ? ` → ${subcategory}` : ""} → {serviceName}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                                Urgency &amp; Schedule
                            </span>
                            <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                {urgency} • {preferredDate} at {preferredTime}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                                Service Location
                            </span>
                            <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                {formattedAddress || `${address}, ${city} - ${pinCode}`}
                            </span>
                            {typeof latitude === "number" && typeof longitude === "number" && (
                                <span className="block text-[11px] font-mono text-[#9E7F46] dark:text-[#C6A56B] mt-0.5">
                                    GPS: {latitude}, {longitude}
                                    {placeId ? ` • Place ID: ${placeId}` : ""}
                                </span>
                            )}
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                                Optional Budget
                            </span>
                            <span className="font-bold text-[#9E7F46]">
                                {budgetInput.trim()
                                    ? `₹${budgetInput.trim()}`
                                    : "Flexible / Quote on Inspection"}
                            </span>
                        </div>
                        <div className="sm:col-span-2">
                            <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                                Requirement Description
                            </span>
                            <p className="text-[#1C1B18] dark:text-[#F8FAFC] mt-0.5">
                                {description}
                            </p>
                        </div>
                        {attachments.length > 0 && (
                            <div className="sm:col-span-2">
                                <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                                    Media Attachments ({attachments.length})
                                </span>
                                <span className="font-semibold">
                                    {attachments.map((f) => f.name).join(", ")}
                                </span>
                            </div>
                        )}
                    </div>

                    {serviceabilityError && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                            {serviceabilityError}
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() => setFormStep("EDIT")}
                            className="px-4 py-2.5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold"
                        >
                            Back to Edit
                        </button>
                        <button
                            type="button"
                            disabled={submitting || checkingServiceability || Boolean(serviceabilityError)}
                            onClick={() => void handleConfirmSubmit()}
                            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                        >
                            <Send className="w-4 h-4" />
                            <span>
                                {submitting
                                    ? "Submitting & Matching…"
                                    : checkingServiceability
                                      ? "Checking Service Area…"
                                      : "Confirm & Submit Request"}
                            </span>
                        </button>
                    </div>
                </div>
            )}

            {activeTab === "NEW" && formStep === "EDIT" && (
                <form
                    onSubmit={handleProceedToReview}
                    noValidate
                    className="p-6 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-5"
                >
                    <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Post Service Request Ticket
                        </h3>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Choose category, subcategory, and service, describe your requirement, and schedule dispatch
                        </p>
                    </div>

                    {submitError && (
                        <div
                            role="alert"
                            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300"
                        >
                            {submitError}
                        </div>
                    )}

                    {/* Category -> Subcategory -> Individual Service Selection */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label
                                htmlFor="request-category"
                                className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                            >
                                Service Category
                            </label>
                            <select
                                id="request-category"
                                required
                                value={category}
                                onChange={(e) => handleCategoryChange(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            >
                                {categories.length === 0 ? (
                                    <option value={category}>{category || "Loading categories…"}</option>
                                ) : (
                                    categories.map((c) => (
                                        <option key={c.id} value={c.name}>
                                            {c.name}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="request-subcategory"
                                className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                            >
                                Subcategory
                            </label>
                            <select
                                id="request-subcategory"
                                value={subcategory}
                                onChange={(e) => handleSubcategoryChange(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            >
                                {availableSubcategories.length === 0 ? (
                                    <option value={subcategory}>
                                        {subcategory || "General scope"}
                                    </option>
                                ) : (
                                    availableSubcategories.map((sub) => (
                                        <option key={sub.id} value={sub.name}>
                                            {sub.name}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="request-service-select"
                                className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                            >
                                Individual Service
                            </label>
                            {availableServices.length > 0 ? (
                                <select
                                    id="request-service-select"
                                    value={
                                        availableServices.some((s) => s.name === serviceName)
                                            ? serviceName
                                            : "__custom__"
                                    }
                                    onChange={(e) => {
                                        if (e.target.value !== "__custom__") {
                                            setServiceName(e.target.value);
                                        }
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                >
                                    {availableServices.map((svc) => (
                                        <option key={svc.id} value={svc.name}>
                                            {svc.name} ({svc.basePrice > 0 ? `₹${svc.basePrice.toLocaleString("en-IN")}` : "Price on request"})
                                        </option>
                                    ))}
                                    <option value="__custom__">Custom Task…</option>
                                </select>
                            ) : (
                                <input
                                    id="request-service-select"
                                    type="text"
                                    required
                                    value={serviceName}
                                    onChange={(e) => setServiceName(e.target.value)}
                                    placeholder="Specify task name"
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                                />
                            )}
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="request-service-title"
                            className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                        >
                            Service Title
                        </label>
                        <input
                            id="request-service-title"
                            type="text"
                            required
                            value={serviceName}
                            onChange={(e) => setServiceName(e.target.value)}
                            placeholder="e.g. Home Inverter & Tubular Battery Installation"
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    {/* Category-specific Questions where configured */}
                    {selectedCategoryObj?.questions && selectedCategoryObj.questions.length > 0 && (
                        <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-3">
                            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#E2B94B]">
                                {selectedCategoryObj.name} Specific Questions (Optional)
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {selectedCategoryObj.questions.map((q) => (
                                    <div key={q.id} className="space-y-1">
                                        <label
                                            htmlFor={`req-q-${q.id}`}
                                            className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]"
                                        >
                                            {q.prompt}
                                        </label>
                                        {q.type === "select" ? (
                                            <select
                                                id={`req-q-${q.id}`}
                                                value={questionAnswers[q.id] || ""}
                                                onChange={(e) =>
                                                    setQuestionAnswers((prev) => ({
                                                        ...prev,
                                                        [q.id]: e.target.value,
                                                    }))
                                                }
                                                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs"
                                            >
                                                <option value="">Select…</option>
                                                {(q.options || []).map((opt) => (
                                                    <option key={opt} value={opt}>
                                                        {opt}
                                                    </option>
                                                ))}
                                            </select>
                                        ) : q.type === "boolean" ? (
                                            <div className="flex gap-2">
                                                {["Yes", "No"].map((choice) => (
                                                    <button
                                                        key={choice}
                                                        type="button"
                                                        onClick={() =>
                                                            setQuestionAnswers((prev) => ({
                                                                ...prev,
                                                                [q.id]: choice,
                                                            }))
                                                        }
                                                        className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                                                            questionAnswers[q.id] === choice
                                                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] border-[#B89A56]"
                                                                : "bg-white dark:bg-[#131B29] border-[#EAE6DC] dark:border-[#1E293B]"
                                                        }`}
                                                    >
                                                        {choice}
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <input
                                                id={`req-q-${q.id}`}
                                                type="text"
                                                value={questionAnswers[q.id] || ""}
                                                onChange={(e) =>
                                                    setQuestionAnswers((prev) => ({
                                                        ...prev,
                                                        [q.id]: e.target.value,
                                                    }))
                                                }
                                                placeholder={q.placeholder || ""}
                                                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs"
                                            />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Requirement Description */}
                    <div>
                        <label
                            htmlFor="request-description"
                            className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                        >
                            Requirement Description
                        </label>
                        <textarea
                            id="request-description"
                            rows={3}
                            required
                            minLength={10}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Describe what went wrong, breaker tripping, pipe leaking, height of ceiling, or materials available…"
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    {/* Optional Photo / Video Upload */}
                    <div className="space-y-2">
                        <label
                            htmlFor="request-media-upload"
                            className="block text-xs font-bold text-[#8C877E] uppercase"
                        >
                            Photos or Short Video (Optional, up to 3 files)
                        </label>
                        <div className="flex flex-wrap items-center gap-3">
                            <label
                                htmlFor="request-media-upload"
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border border-dashed border-[#B89A56] text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B] cursor-pointer hover:bg-[#FAE3D9] transition"
                            >
                                <Upload className="w-4 h-4" />
                                <span>Attach Photo / Video</span>
                                <input
                                    id="request-media-upload"
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                                    className="hidden"
                                    onChange={handleFilesSelected}
                                />
                            </label>
                            {attachments.map((file, idx) => (
                                <span
                                    key={`${file.name}-${idx}`}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F2EFE9] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold"
                                >
                                    {file.type.startsWith("video/") ? (
                                        <FileVideo className="w-3.5 h-3.5 text-[#9E7F46]" />
                                    ) : (
                                        <ImageIcon className="w-3.5 h-3.5 text-[#9E7F46]" />
                                    )}
                                    <span className="max-w-[160px] truncate">{file.name}</span>
                                    <button
                                        type="button"
                                        aria-label={`Remove ${file.name}`}
                                        onClick={() => removeAttachment(idx)}
                                        className="text-rose-500 hover:text-rose-600"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </span>
                            ))}
                        </div>
                    </div>

                    {/* Service Location + Saved Addresses + GPS/Map/PIN Helper */}
                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label
                                htmlFor="request-address"
                                className="text-xs font-bold text-[#8C877E] uppercase"
                            >
                                Service Location &amp; Address
                            </label>
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                {addresses.map((a) => (
                                    <button
                                        key={a.id}
                                        type="button"
                                        onClick={() => {
                                            setAddress(a.addressLine);
                                            setCity(a.city);
                                            setPinCode(a.pinCode);
                                            setLatitude(a.latitude);
                                            setLongitude(a.longitude);
                                        }}
                                        className="text-[#9E7F46] hover:underline font-semibold"
                                    >
                                        Use {a.label}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => setShowGoogleMapPicker((prev) => !prev)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] font-bold hover:opacity-90 transition-opacity"
                                >
                                    <MapPin className="w-3 h-3" />
                                    {showGoogleMapPicker ? "Hide Google Map" : "Pick on Google Maps"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowLocationPicker((prev) => !prev)}
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] font-bold hover:border-[#B89A56]"
                                >
                                    <Compass className="w-3 h-3 text-[#9E7F46]" />
                                    {showLocationPicker ? "Hide Location Picker" : "Detect / Pick Location"}
                                </button>
                            </div>
                        </div>

                        {showGoogleMapPicker && (
                            <GoogleMapsLocationPicker
                                initialLatitude={latitude}
                                initialLongitude={longitude}
                                initialAddress={formattedAddress || address}
                                initialCity={city}
                                initialPinCode={pinCode}
                                initialPlaceId={placeId}
                                onConfirmLocation={handleConfirmGoogleLocation}
                                onClose={() => setShowGoogleMapPicker(false)}
                            />
                        )}

                        {locationConfirmed && typeof latitude === "number" && typeof longitude === "number" && (
                            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 font-semibold truncate">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    Confirmed Map Pin: {formattedAddress || address} ({latitude}, {longitude})
                                </span>
                            </div>
                        )}

                        {showLocationPicker && (
                            <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B]">
                                <LocationManagerPanel
                                    compact
                                    locations={regions}
                                    initialAddressLine={address}
                                    initialCity={city}
                                    initialPinCode={pinCode}
                                    onApplyLocation={handleApplyResolvedLocation}
                                />
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <input
                                id="request-address"
                                type="text"
                                required
                                minLength={5}
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                placeholder="House No, Building, Street & Landmark"
                                className="sm:col-span-2 w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            />

                            <div>
                                <label
                                    htmlFor="request-city"
                                    className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                                >
                                    Town / City
                                </label>
                                <input
                                    id="request-city"
                                    type="text"
                                    required
                                    minLength={2}
                                    value={city}
                                    onChange={(e) => setCity(e.target.value)}
                                    placeholder="Enter city or town"
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="request-pincode"
                                    className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                                >
                                    PIN Code
                                </label>
                                <input
                                    id="request-pincode"
                                    type="text"
                                    required
                                    pattern="\d{6}"
                                    maxLength={6}
                                    value={pinCode}
                                    onChange={(e) => setPinCode(e.target.value)}
                                    placeholder="6-digit PIN code"
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Urgency Selection: Immediate, Today, Scheduled */}
                    <div className="space-y-2">
                        <span className="block text-xs font-bold text-[#8C877E] uppercase">
                            Urgency Tier
                        </span>
                        <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Urgency tier">
                            {(
                                [
                                    {
                                        id: "IMMEDIATE",
                                        label: "Immediate",
                                        sub: "Dispatch right away",
                                    },
                                    {
                                        id: "TODAY",
                                        label: "Today",
                                        sub: "Preferred time today",
                                    },
                                    {
                                        id: "SCHEDULED",
                                        label: "Scheduled",
                                        sub: "Pick future date & time",
                                    },
                                ] as const
                            ).map((tier) => (
                                <button
                                    key={tier.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={urgency === tier.id}
                                    onClick={() => handleUrgencyChange(tier.id)}
                                    className={`p-3 rounded-xl border text-left transition ${
                                        urgency === tier.id
                                            ? "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border-[#B89A56] text-[#1C1B18] dark:text-[#F8FAFC]"
                                            : "bg-[#FAF8F4] dark:bg-[#0B111A] border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8]"
                                    }`}
                                >
                                    <span className="block text-xs font-extrabold">{tier.label}</span>
                                    <span className="block text-[10px] opacity-80">{tier.sub}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Preferred Date, Time, and Optional Budget */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label
                                htmlFor="request-preferred-date"
                                className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                            >
                                Preferred Date
                            </label>
                            <input
                                id="request-preferred-date"
                                type="date"
                                min={todayMin}
                                required
                                disabled={urgency === "IMMEDIATE" || urgency === "TODAY"}
                                value={preferredDate}
                                onChange={(e) => setPreferredDate(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] disabled:opacity-70 focus:outline-none focus:border-[#B89A56]"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="request-preferred-time"
                                className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                            >
                                Preferred Time
                            </label>
                            {urgency === "IMMEDIATE" ? (
                                <input
                                    id="request-preferred-time"
                                    type="text"
                                    readOnly
                                    value={preferredTime}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2EFE9] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#8C877E]"
                                />
                            ) : (
                                <input
                                    id="request-preferred-time"
                                    type="time"
                                    required
                                    value={/^\d{2}:\d{2}$/.test(preferredTime) ? preferredTime : "10:00"}
                                    onChange={(e) => setPreferredTime(e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                />
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="request-budget"
                                className="block text-xs font-bold text-[#8C877E] mb-1 uppercase"
                            >
                                Budget ₹ (Optional)
                            </label>
                            <input
                                id="request-budget"
                                type="number"
                                min={100}
                                max={50000}
                                step={50}
                                value={budgetInput}
                                onChange={(e) => setBudgetInput(e.target.value)}
                                placeholder="Optional (leave blank for quote)"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#9E7F46] focus:outline-none focus:border-[#B89A56]"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-2">
                        <button
                            type="submit"
                            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-xs"
                        >
                            <span>Review &amp; Submit Request</span>
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};
