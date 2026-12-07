import { Router } from "express";
import { PushController } from "./push.controller.js";
import { authenticate } from "../auth/middleware/auth.middleware.js";

const router = Router();
const controller = new PushController();

router.get("/public-key", controller.publicKey.bind(controller));
router.post("/subscriptions", authenticate, controller.subscribe.bind(controller));
router.delete("/subscription", authenticate, controller.unsubscribe.bind(controller));

export default router;
