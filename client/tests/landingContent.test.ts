import { describe, expect, it } from "vitest";
import {
    findServiceCategory,
    serviceCategories,
} from "../src/features/landing/landingContent";

describe("landing service catalogue", () => {
    it("contains exactly the seven MVP categories from the SRS", () => {
        expect(serviceCategories.map((service) => service.shortName)).toEqual([
            "Electrician",
            "Plumber",
            "Carpenter",
            "AC Technician",
            "Home Cleaning",
            "Painter",
            "General Helper",
        ]);
    });

    it("finds categories using service keywords", () => {
        expect(findServiceCategory("wiring")?.id).toBe("electrician");
        expect(findServiceCategory("air conditioner")?.id).toBe(
            "ac-technician"
        );
        expect(findServiceCategory("manpower")?.id).toBe("general-helper");
    });

    it("returns no match for an unavailable MVP category", () => {
        expect(findServiceCategory("appliance repair")).toBeUndefined();
    });
});
