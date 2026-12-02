import express from "express";
import { mediaController } from "../modules/media/media.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import {
    memoryUpload,
    memoryDocumentUpload,
} from "../middleware/upload.js";

export const mediaRouter = express.Router();

// 1. Public Media Manifest
mediaRouter.get("/manifest", mediaController.getManifest.bind(mediaController));

// 2. Fetch Media by ID
mediaRouter.get("/:id", mediaController.getById.bind(mediaController));

// 3. Authenticated Upload & Management Routes
mediaRouter.use(authenticate);

mediaRouter.post(
    "/upload",
    memoryUpload.single("file"),
    mediaController.upload.bind(mediaController)
);

mediaRouter.post(
    "/avatar",
    memoryUpload.single("avatar"),
    mediaController.uploadAvatar.bind(mediaController)
);

mediaRouter.post(
    "/kyc",
    memoryDocumentUpload.single("document"),
    mediaController.uploadKycDocument.bind(mediaController)
);

mediaRouter.put(
    "/:id",
    memoryUpload.single("file"),
    mediaController.replace.bind(mediaController)
);

mediaRouter.delete(
    "/:id",
    mediaController.delete.bind(mediaController)
);

export default mediaRouter;
