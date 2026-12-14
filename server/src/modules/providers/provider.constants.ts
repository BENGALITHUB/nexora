export const SERVICE_CATEGORIES = [
    "Electrician",
    "Plumber",
    "Carpenter",
    "AC Technician",
    "Home Cleaning",
    "Painter",
    "General Labour",
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const BOOKING_STATUSES = [
    "REQUESTED",
    "PROVIDER_ASSIGNED",
    "PROVIDER_ACCEPTED",
    "PROVIDER_EN_ROUTE",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
    "CANCELLED",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const KYC_STATUSES = [
    "not_submitted",
    "pending",
    "under_review",
    "verified",
    "rejected",
    "resubmission_required",
] as const;

export type KycStatus = (typeof KYC_STATUSES)[number];

export const PLATFORM_COMMISSION_PERCENT = 10;
