import { Schema, model } from "mongoose";

const chatProofSchema = new Schema(
    {
        proofId: { type: String, required: true, unique: true, index: true },
        bookingId: { type: String, required: true, unique: true, index: true },
        conversationId: { type: String, required: true, index: true },
        customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        customerName: { type: String, required: true },
        providerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        providerName: { type: String, required: true },
        serviceName: { type: String, required: true },
        messageCount: { type: Number, required: true, default: 0 },
        arrivedAt: { type: Date, required: true, default: Date.now },
        image: {
            publicId: { type: String, required: true },
            secureUrl: { type: String, required: true },
            format: { type: String, default: "png" },
            width: { type: Number },
            height: { type: Number },
            bytes: { type: Number },
        },
    },
    { timestamps: true }
);

export const ChatProofModel = model("ChatProof", chatProofSchema);
