import React from "react";
import { MapPin, X } from "lucide-react";
import { LocationManagerPanel } from "./LocationManagerPanel";
import type {
    CustomerProfileData,
    ResolvedLocationResult,
    ServiceLocationRegion,
} from "../../features/customer/customerApi";

interface LocationSelectorModalProps {
    open: boolean;
    onClose: () => void;
    profile: CustomerProfileData;
    locations: ServiceLocationRegion[];
    onApplyLocation: (resolved: ResolvedLocationResult) => void;
}

export const LocationSelectorModal: React.FC<LocationSelectorModalProps> = ({
    open,
    onClose,
    profile,
    locations,
    onApplyLocation,
}) => {
    if (!open) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
            <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46]">
                            <MapPin className="w-5 h-5" />
                        </div>
                        <div>
                            <h3
                                id="location-modal-title"
                                className="text-base font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]"
                            >
                                Set Service Location
                            </h3>
                            <p className="text-[11px] text-[#8C877E]">
                                Choose GPS detection, search, PIN code, interactive map pin, or manual address
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label="Close location modal"
                        onClick={onClose}
                        className="p-1.5 text-[#8C877E] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] rounded-lg"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <LocationManagerPanel
                    locations={locations}
                    initialAddressLine={profile.location.address}
                    initialCity={profile.location.city}
                    initialState={profile.location.state}
                    initialPinCode={profile.location.pinCode}
                    onApplyLocation={(res) => {
                        onApplyLocation(res);
                        onClose();
                    }}
                />
            </div>
        </div>
    );
};
