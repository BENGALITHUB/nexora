import path from "node:path";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { MediaModel } from "../modules/media/media.model.js";
import {
    computeChecksum,
    uploadAndPersistMedia,
} from "../modules/media/media.service.js";
import {
    CLOUDINARY_FOLDERS,
    isCloudinaryConfigured,
    type CloudinaryFolder,
} from "../utils/cloudinary.js";

export interface MigrationTarget {
    relativeFilePath: string;
    usage: string;
    folder: CloudinaryFolder;
    publicIdName: string;
    description: string;
    isPublic: boolean;
}

export const MIGRATION_TARGETS: MigrationTarget[] = [
    {
        relativeFilePath: "client/src/assets/landing/nexora-hero.jpg",
        usage: "landing_hero",
        folder: CLOUDINARY_FOLDERS.LANDING,
        publicIdName: "landing_hero_craftsman",
        description: "Primary landing page hero craftsman image",
        isPublic: true,
    },
    {
        relativeFilePath: "client/src/assets/landing/nexora-hero.jpg",
        usage: "electrician",
        folder: CLOUDINARY_FOLDERS.SERVICES,
        publicIdName: "service_electrician",
        description: "Electrician Services catalogue card",
        isPublic: true,
    },
    {
        relativeFilePath: "client/src/assets/landing/plumber.jpg",
        usage: "plumber",
        folder: CLOUDINARY_FOLDERS.SERVICES,
        publicIdName: "service_plumber",
        description: "Plumber catalogue card",
        isPublic: true,
    },
    {
        relativeFilePath: "client/src/assets/landing/carpenter.jpg",
        usage: "carpenter",
        folder: CLOUDINARY_FOLDERS.SERVICES,
        publicIdName: "service_carpenter",
        description: "Carpenter catalogue card",
        isPublic: true,
    },
    {
        relativeFilePath: "client/src/assets/landing/ac-technician.jpg",
        usage: "ac-technician",
        folder: CLOUDINARY_FOLDERS.SERVICES,
        publicIdName: "service_ac_technician",
        description: "AC Technician catalogue card",
        isPublic: true,
    },
    {
        relativeFilePath: "client/src/assets/landing/home-cleaning.jpg",
        usage: "home-cleaning",
        folder: CLOUDINARY_FOLDERS.SERVICES,
        publicIdName: "service_home_cleaning",
        description: "Home Cleaning catalogue card",
        isPublic: true,
    },
    {
        relativeFilePath: "client/src/assets/landing/painter.jpg",
        usage: "painter",
        folder: CLOUDINARY_FOLDERS.SERVICES,
        publicIdName: "service_painter",
        description: "Painter catalogue card",
        isPublic: true,
    },
    {
        relativeFilePath: "client/src/assets/landing/general-helper.jpg",
        usage: "general-helper",
        folder: CLOUDINARY_FOLDERS.SERVICES,
        publicIdName: "service_general_helper",
        description: "General Helper catalogue card",
        isPublic: true,
    },
    {
        relativeFilePath: "client/src/assets/brand/provider-avatar.jpg",
        usage: "provider_avatar",
        folder: CLOUDINARY_FOLDERS.AVATARS,
        publicIdName: "default_provider_avatar",
        description: "Default placeholder provider avatar",
        isPublic: true,
    },
    {
        relativeFilePath: "client/src/assets/brand/nexora-brand-identity-v1.png",
        usage: "brand_identity",
        folder: CLOUDINARY_FOLDERS.BRANDING,
        publicIdName: "brand_identity_v1",
        description: "NEXORA official brand identity asset",
        isPublic: true,
    },
];

export interface MigrationResult {
    usage: string;
    file: string;
    status: "MIGRATED" | "SKIPPED_EXISTING" | "DRY_RUN_ELIGIBLE" | "FAILED";
    publicId?: string;
    secureUrl?: string;
    bytes?: number;
    checksum?: string;
    error?: string;
}

export function resolveTargetFile(relativeFilePath: string): string | null {
    const cwd = process.cwd();
    const candidates = [
        path.resolve(cwd, relativeFilePath),
        path.resolve(cwd, "..", relativeFilePath),
        path.resolve(cwd, relativeFilePath.replace(/^client\//, "../client/")),
    ];

    for (const candidate of candidates) {
        if (existsSync(candidate)) {
            return candidate;
        }
    }
    return null;
}

export async function runMigration(isDryRun: boolean): Promise<MigrationResult[]> {
    console.log("\n=======================================================");
    console.log(
        isDryRun
            ? "🔍 [DRY RUN] NEXORA Cloudinary Image Migration"
            : "🚀 [LIVE RUN] NEXORA Cloudinary Image Migration"
    );
    console.log("=======================================================\n");

    const results: MigrationResult[] = [];

    if (!isDryRun) {
        if (!isCloudinaryConfigured) {
            throw new Error(
                "Cloudinary credentials are not configured in server/.env. Cannot perform live migration."
            );
        }
        await connectDatabase();
    }

    try {
        for (const target of MIGRATION_TARGETS) {
            const absolutePath = resolveTargetFile(target.relativeFilePath);
            if (!absolutePath) {
                console.warn(`⚠️ [NOT FOUND] Source file not found: ${target.relativeFilePath}`);
                results.push({
                    usage: target.usage,
                    file: target.relativeFilePath,
                    status: "FAILED",
                    error: "Source file not found on disk",
                });
                continue;
            }

            const stat = await fs.stat(absolutePath);
            const checksum = await computeChecksum(absolutePath);

            // In live run, check if already in MongoDB by usage or checksum
            if (!isDryRun) {
                const existing = await MediaModel.findOne({
                    $or: [
                        { usage: target.usage },
                        { checksum, folder: target.folder },
                    ],
                });

                if (existing) {
                    console.log(
                        `ℹ️ [IDEMPOTENT / SKIPPED] ${target.usage} already exists in MongoDB:\n   URL: ${existing.secureUrl}\n   Public ID: ${existing.publicId}`
                    );
                    results.push({
                        usage: target.usage,
                        file: target.relativeFilePath,
                        status: "SKIPPED_EXISTING",
                        publicId: existing.publicId,
                        secureUrl: existing.secureUrl,
                        bytes: existing.bytes,
                        checksum,
                    });
                    continue;
                }

                // Upload to Cloudinary and persist to MongoDB
                console.log(`⏳ Uploading ${target.usage} (${(stat.size / 1024).toFixed(1)} KB) to ${target.folder}...`);
                const media = await uploadAndPersistMedia({
                    file: absolutePath,
                    folder: target.folder,
                    usage: target.usage,
                    originalName: path.basename(absolutePath),
                    isPublic: target.isPublic,
                    deliveryType: "upload",
                    tags: ["migration", "v1", target.usage],
                    checkDuplicateChecksum: false,
                });

                console.log(`✅ [MIGRATED] ${target.usage} -> ${media.secureUrl}`);
                results.push({
                    usage: target.usage,
                    file: target.relativeFilePath,
                    status: "MIGRATED",
                    publicId: media.publicId,
                    secureUrl: media.secureUrl,
                    bytes: media.bytes,
                    checksum,
                });
            } else {
                // Dry run output
                console.log(
                    `[DRY RUN] ${target.usage} (${(stat.size / 1024).toFixed(1)} KB) -> target folder: ${target.folder}, publicId: ${target.publicIdName}`
                );
                results.push({
                    usage: target.usage,
                    file: target.relativeFilePath,
                    status: "DRY_RUN_ELIGIBLE",
                    bytes: stat.size,
                    checksum,
                });
            }
        }
    } finally {
        if (!isDryRun) {
            await disconnectDatabase();
        }
    }

    console.log("\n=======================================================");
    console.log("📊 MIGRATION SUMMARY REPORT");
    console.log("=======================================================");
    const successful = results.filter((r) => r.status === "MIGRATED" || r.status === "DRY_RUN_ELIGIBLE");
    const skipped = results.filter((r) => r.status === "SKIPPED_EXISTING");
    const failed = results.filter((r) => r.status === "FAILED");

    console.log(`Total Targets:     ${results.length}`);
    console.log(`Eligible/Migrated: ${successful.length}`);
    console.log(`Skipped Existing:  ${skipped.length}`);
    console.log(`Failed:            ${failed.length}`);
    console.log("=======================================================\n");

    return results;
}

// CLI entry point
const isDryRun =
    process.argv.includes("--dry-run") ||
    process.env.DRY_RUN === "true" ||
    process.env.npm_config_dry_run === "true";

if (process.argv[1] && process.argv[1].endsWith("migrateImages.ts")) {
    runMigration(isDryRun)
        .then(() => {
            process.exit(0);
        })
        .catch((error) => {
            console.error("❌ Migration failed with error:", error);
            process.exit(1);
        });
}
