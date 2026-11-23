import React, { useState, useEffect } from "react";
import { useSearchParams, useOutletContext } from "react-router-dom";
import {
    Zap,
    Plus,
    Clock,
    MapPin,
    Send,
} from "lucide-react";
import {
    getCustomerRequests,
    createServiceRequest,
    getSavedAddresses,
    type CustomerServiceRequestItem,
    type CustomerSavedAddressItem,
    type CustomerProfileData,
} from "../../features/customer/customerApi";
import { INITIAL_CATEGORIES } from "../../features/customer/mockCustomerData";

interface OutletContextType {
    profile: CustomerProfileData;
    showToast: (msg: string) => void;
    refreshData: () => Promise<void>;
}

export const ServiceRequestsPage: React.FC = () => {
    const { showToast, refreshData } = useOutletContext<OutletContextType>();
    const [searchParams] = useSearchParams();
    const queryCat = searchParams.get("cat") || "Electrician";
    const querySub = searchParams.get("sub") || "";

    const [activeTab, setActiveTab] = useState<"LIST" | "NEW">("LIST");
    const [requests, setRequests] = useState<CustomerServiceRequestItem[]>([]);
    const [addresses, setAddresses] = useState<CustomerSavedAddressItem[]>([]);

    // Form fields
    const [category, setCategory] = useState(queryCat);
    const [subcategory, setSubcategory] = useState(querySub);
    const [serviceName, setServiceName] = useState(querySub || "Electrical Inspection & Wiring Fix");
    const [description, setDescription] = useState("");
    const [address, setAddress] = useState("Babupara, Ward 4, Near Dinhata High School");
    const [city, setCity] = useState("Dinhata");
    const [pinCode, setPinCode] = useState("736135");
    const [preferredDate, setPreferredDate] = useState("Today");
    const [preferredTime, setPreferredTime] = useState("Within 1 Hour");
    const [urgency, setUrgency] = useState<"STANDARD" | "HIGH" | "EMERGENCY">("STANDARD");
    const [budget, setBudget] = useState<number>(450);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        getCustomerRequests().then(setRequests);
        getSavedAddresses().then(setAddresses);
    }, []);

    useEffect(() => {
        if (queryCat) {
            setCategory(queryCat);
            setActiveTab("NEW");
        }
        if (querySub) {
            setSubcategory(querySub);
            setServiceName(querySub);
        }
    }, [queryCat, querySub]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await createServiceRequest({
                category,
                subcategory,
                serviceName,
                description,
                address,
                city,
                pinCode,
                preferredDate,
                preferredTime,
                urgency,
                budget: Number(budget),
            });
            showToast(res.message);
            await refreshData();
            const updated = await getCustomerRequests();
            setRequests(updated);
            setActiveTab("LIST");
            setDescription("");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        On-Demand Service Requests
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Submit doorstep repair tickets and track live technician matching across Dinhata
                    </p>
                </div>

                <div className="flex items-center gap-2 p-1 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                    <button
                        type="button"
                        onClick={() => setActiveTab("LIST")}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                            activeTab === "LIST"
                                ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                : "text-[#576561] dark:text-[#83918D]"
                        }`}
                    >
                        Active Requests ({requests.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("NEW")}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                            activeTab === "NEW"
                                ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                : "text-[#576561] dark:text-[#83918D]"
                        }`}
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Post New Request</span>
                    </button>
                </div>
            </div>

            {/* TAB 1: LIST ACTIVE REQUESTS */}
            {activeTab === "LIST" && (
                <div className="space-y-4">
                    {requests.length === 0 ? (
                        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                            <Zap className="w-10 h-10 mx-auto mb-3 text-[#C6A56B]" />
                            <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                No Active Service Requests
                            </h3>
                            <p className="text-xs text-[#83918D] mt-1 mb-4">
                                Need quick electrical, plumbing, or carpenter work done today?
                            </p>
                            <button
                                type="button"
                                onClick={() => setActiveTab("NEW")}
                                className="px-5 py-2.5 rounded-xl bg-[#C6A56B] text-[#0A1420] text-xs font-black"
                            >
                                Submit Your First Request
                            </button>
                        </div>
                    ) : (
                        requests.map((req) => (
                            <div
                                key={req.id}
                                className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-[#C6A56B]">
                                            {req.offerId}
                                        </span>
                                        <span
                                            className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                                req.urgency === "EMERGENCY"
                                                    ? "bg-rose-500 text-white animate-pulse"
                                                    : req.urgency === "HIGH"
                                                    ? "bg-amber-500 text-[#0A1420]"
                                                    : "bg-blue-600 text-white"
                                            }`}
                                        >
                                            {req.urgency}
                                        </span>
                                    </div>

                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                            req.status === "ACCEPTED"
                                                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                                : "bg-amber-500/20 text-amber-500 animate-pulse"
                                        }`}
                                    >
                                        ● {req.status === "ACCEPTED" ? "Provider Matched & Accepted" : "Matching Nearby Technicians…"}
                                    </span>
                                </div>

                                <div>
                                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {req.serviceName}
                                    </h3>
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1 bg-[#F8F6F1] dark:bg-[#0A1420] p-3 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                                        "{req.description}"
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#576561] dark:text-[#83918D]">
                                    <div className="flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                        <span className="truncate">{req.address}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Clock className="w-3.5 h-3.5 text-[#83918D] shrink-0" />
                                        <span>
                                            {req.requestedDate} • {req.preferredTime}
                                        </span>
                                    </div>
                                    <div className="sm:text-right font-black text-[#101F30] dark:text-[#F8F6F1]">
                                        Estimated Budget: ₹{req.budget}
                                    </div>
                                </div>

                                {/* Matched Provider Info Card if accepted */}
                                {req.matchedProvider && (
                                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-xl bg-[#182C43] flex items-center justify-center font-bold text-[#C6A56B]">
                                                {req.matchedProvider.name.charAt(0)}
                                            </div>
                                            <div>
                                                <p className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                    {req.matchedProvider.name} (★ {req.matchedProvider.rating})
                                                </p>
                                                <p className="text-[11px] text-[#576561] dark:text-[#83918D]">
                                                    Assigned Technician on standby
                                                </p>
                                            </div>
                                        </div>
                                        <a
                                            href={`tel:${req.matchedProvider.phone}`}
                                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs"
                                        >
                                            Call Provider
                                        </a>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* TAB 2: POST NEW REQUEST FORM */}
            {activeTab === "NEW" && (
                <form
                    onSubmit={handleSubmit}
                    className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-5"
                >
                    <div className="border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Post Service Request Ticket
                        </h3>
                        <p className="text-xs text-[#83918D]">
                            Describe the problem and our geo-routing engine will broadcast to nearby verified technicians
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Service Category
                            </label>
                            <select
                                value={category}
                                onChange={(e) => {
                                    setCategory(e.target.value);
                                    setServiceName(`${e.target.value} Inspection & Repair`);
                                }}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            >
                                {INITIAL_CATEGORIES.map((c) => (
                                    <option key={c.id} value={c.name}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Specific Task / Problem
                            </label>
                            <input
                                type="text"
                                required
                                value={serviceName}
                                onChange={(e) => setServiceName(e.target.value)}
                                placeholder="e.g. Geyser 16A Dedicated Line Installation"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Detailed Description of Issue
                            </label>
                            <textarea
                                rows={3}
                                required
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Describe what went wrong, breaker tripping, pipe leaking, height of ceiling, materials purchased…"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-bold text-[#83918D] uppercase">
                                    Service Address
                                </label>
                                {addresses.length > 0 && (
                                    <div className="flex gap-2 text-[11px]">
                                        {addresses.map((a) => (
                                            <button
                                                key={a.id}
                                                type="button"
                                                onClick={() => {
                                                    setAddress(a.addressLine);
                                                    setCity(a.city);
                                                    setPinCode(a.pinCode);
                                                }}
                                                className="text-[#C6A56B] hover:underline"
                                            >
                                                Use {a.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <input
                                type="text"
                                required
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Preferred Date
                            </label>
                            <select
                                value={preferredDate}
                                onChange={(e) => setPreferredDate(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            >
                                <option value="Today">Today (Urgent)</option>
                                <option value="Tomorrow">Tomorrow</option>
                                <option value="Weekend">This Weekend</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Preferred Time Slot
                            </label>
                            <select
                                value={preferredTime}
                                onChange={(e) => setPreferredTime(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            >
                                <option value="Within 45 mins">Within 45 Mins (Fastest)</option>
                                <option value="Morning (09:00 - 12:00)">Morning (09:00 AM - 12:00 PM)</option>
                                <option value="Afternoon (12:00 - 04:00)">Afternoon (12:00 PM - 04:00 PM)</option>
                                <option value="Evening (04:00 - 08:00)">Evening (04:00 PM - 08:00 PM)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Urgency Level
                            </label>
                            <select
                                value={urgency}
                                onChange={(e) => setUrgency(e.target.value as any)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            >
                                <option value="STANDARD">Standard Service</option>
                                <option value="HIGH">High Priority (Same Day)</option>
                                <option value="EMERGENCY">Emergency Breakdown</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Estimated Budget (₹)
                            </label>
                            <input
                                type="number"
                                min={150}
                                max={25000}
                                step={50}
                                value={budget}
                                onChange={(e) => setBudget(Number(e.target.value))}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#C6A56B] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md"
                        >
                            <Send className="w-4 h-4" />
                            <span>{submitting ? "Broadcasting Request…" : "Submit & Match Technicians"}</span>
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};
