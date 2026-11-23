import { describe, expect, it } from "vitest";
import { renderKycEmail, type KycStatusType } from "./kycEmailTemplate.js";

describe("KYC Email Templates", () => {
    const statuses: KycStatusType[] = [
        "submitted",
        "under_review",
        "approved",
        "rejected",
        "resubmission_required",
    ];

    it.each(statuses)("renders subject, HTML, and text for status '%s'", (status) => {
        const content = renderKycEmail({
            providerName: "Rajesh Karmakar",
            status,
            remarks: "Document image is slightly blurry.",
            resubmissionInstructions: "Please upload a clearer front page of Aadhaar card.",
        });

        expect(content.subject).toContain("NEXORA");
        expect(content.text).toContain("Rajesh Karmakar");
        expect(content.html).toContain("Rajesh Karmakar");
        expect(content.html).toContain("NEXORA");
        expect(content.html).toContain("https://nexora.in/provider/kyc");

        if (status === "approved") {
            expect(content.subject.toLowerCase()).toContain("approved");
            expect(content.html).toContain("KYC Verified & Approved");
        }

        if (status === "rejected" || status === "resubmission_required") {
            expect(content.html).toContain("Document image is slightly blurry.");
        }
    });
});
