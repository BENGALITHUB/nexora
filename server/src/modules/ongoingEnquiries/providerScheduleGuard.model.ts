import mongoose, { Schema, model, Types } from "mongoose";

const providerScheduleGuardSchema = new Schema(
    {
        providerId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },
        version: { type: Number, default: 0 },
    },
    { timestamps: true }
);

export const ProviderScheduleGuardModel = model(
    "ProviderScheduleGuard",
    providerScheduleGuardSchema
);

/**
 * Acquires an atomic per-provider write lock inside a MongoDB transaction
 * by incrementing the provider's guard version. Unrelated providers are never serialized.
 */
export async function acquireProviderScheduleLock(
    providerId: string | Types.ObjectId,
    session?: mongoose.ClientSession
): Promise<void> {
    if (ProviderScheduleGuardModel.db.readyState !== 1) return;
    const oid = new Types.ObjectId(String(providerId));

    // Ensure the guard document exists outside the transaction first so two
    // concurrent first-time transactions serialize via WiredTiger WriteConflict
    // (auto-retried by withTransaction) instead of aborting on E11000.
    try {
        await ProviderScheduleGuardModel.updateOne(
            { providerId: oid },
            { $setOnInsert: { providerId: oid, version: 0 } },
            { upsert: true }
        );
    } catch (err: any) {
        if (err?.code !== 11000) {
            throw err;
        }
    }

    await ProviderScheduleGuardModel.findOneAndUpdate(
        { providerId: oid },
        { $inc: { version: 1 } },
        {
            upsert: true,
            returnDocument: "after",
            ...(session ? { session } : {}),
        }
    );
}
