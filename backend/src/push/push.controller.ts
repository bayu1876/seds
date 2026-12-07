import type { Request, Response } from "express";
import {
  getPushPublicKey,
  removePushSubscription,
  savePushSubscription,
} from "./push.service.js";

type AuthedRequest = Request & { user: { id: string } };

export class PushController {
  publicKey(_req: Request, res: Response) {
    try {
      return res.json({ success: true, data: { publicKey: getPushPublicKey() } });
    } catch {
      return res.status(503).json({
        success: false,
        message: "Push notifications are not configured",
      });
    }
  }

  async subscribe(req: Request, res: Response) {
    const userId = (req as AuthedRequest).user.id;
    const subscription = req.body?.subscription;
    const endpoint = subscription?.endpoint;
    const p256dh = subscription?.keys?.p256dh;
    const auth = subscription?.keys?.auth;

    let endpointUrl: URL | null = null;
    try {
      if (typeof endpoint === "string") endpointUrl = new URL(endpoint);
    } catch {
      endpointUrl = null;
    }
    const allowedPushHosts = new Set([
      "fcm.googleapis.com",
      "web.push.apple.com",
      "updates.push.services.mozilla.com",
      "push.services.mozilla.com",
    ]);

    if (
      !endpointUrl ||
      endpointUrl.protocol !== "https:" ||
      endpointUrl.port !== "" ||
      !allowedPushHosts.has(endpointUrl.hostname.toLowerCase()) ||
      endpoint.length > 4096 ||
      typeof p256dh !== "string" ||
      typeof auth !== "string" ||
      p256dh.length > 512 ||
      auth.length > 512
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid push subscription",
      });
    }

    try {
      await savePushSubscription(userId, { endpoint, keys: { p256dh, auth } });
      return res.status(201).json({
        success: true,
        message: "Push subscription saved",
      });
    } catch (error) {
      console.error("Could not save push subscription", error);
      return res.status(500).json({
        success: false,
        message: "Could not save push subscription",
      });
    }
  }

  async unsubscribe(req: Request, res: Response) {
    const userId = (req as AuthedRequest).user.id;
    const endpoint = req.body?.endpoint;
    if (typeof endpoint !== "string" || endpoint.length > 4096) {
      return res.status(400).json({
        success: false,
        message: "Invalid push subscription endpoint",
      });
    }

    try {
      await removePushSubscription(userId, endpoint);
      return res.json({ success: true, message: "Push subscription removed" });
    } catch (error) {
      console.error("Could not remove push subscription", error);
      return res.status(500).json({
        success: false,
        message: "Could not remove push subscription",
      });
    }
  }
}
