import { z } from "zod";

export const pinCodeParamSchema = z.object({
    pinCode: z
        .string()
        .trim()
        .regex(/^\d{6}$/, "Please enter a valid 6-digit PIN code."),
});

export const resolveLocationSchema = z
    .object({
        mode: z.enum(["gps", "search", "pin", "map", "manual"]),
        latitude: z.number().min(-90).max(90).optional(),
        longitude: z.number().min(-180).max(180).optional(),
        pinCode: z
            .string()
            .trim()
            .regex(/^\d{6}$/, "Please enter a valid 6-digit PIN code.")
            .optional(),
        query: z.string().trim().max(150).optional(),
        addressLine: z.string().trim().max(300).optional(),
        area: z.string().trim().max(120).optional(),
        city: z.string().trim().max(100).optional(),
        state: z.string().trim().max(80).optional(),
    })
    .superRefine((data, ctx) => {
        if (
            (data.mode === "gps" || data.mode === "map") &&
            (typeof data.latitude !== "number" || typeof data.longitude !== "number")
        ) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Latitude and longitude coordinates are required for GPS or map pin selection.",
            });
        }
        if (data.mode === "pin" && !data.pinCode) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["pinCode"],
                message: "A 6-digit PIN code is required.",
            });
        }
        if (data.mode === "search" && !data.query?.trim()) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["query"],
                message: "Please enter a city, area, or PIN code to search.",
            });
        }
        if (
            data.mode === "manual" &&
            !data.pinCode &&
            !data.city?.trim() &&
            !data.addressLine?.trim()
        ) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Enter a city, PIN code, or street address to check location support.",
            });
        }
    });
