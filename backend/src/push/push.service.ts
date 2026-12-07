import prisma from "../config/prisma.js";

type WebPushModule = {
  setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  sendNotification(
    subscription: {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    },
    payload: string,
    options: { TTL: number; urgency: "normal" },
  ): Promise<unknown>;
};

async function loadWebPush() {
  return (await import("web-push")) as unknown as WebPushModule;
}

type NotificationPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

type SubscriptionInput = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

function vapidConfig() {
  const publicKey = process.env.PUSH_VAPID_PUBLIC_KEY;
  const privateKey = process.env.PUSH_VAPID_PRIVATE_KEY;
  const subject = process.env.PUSH_VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return null;
  return { publicKey, privateKey, subject };
}

export function getPushPublicKey() {
  const config = vapidConfig();
  if (!config) throw new Error("Push notifications are not configured");
  return config.publicKey;
}

export async function savePushSubscription(userId: string, input: SubscriptionInput) {
  return prisma.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: {
      user_id: userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
    update: {
      user_id: userId,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
  });
}

export async function removePushSubscription(userId: string, endpoint: string) {
  return prisma.pushSubscription.deleteMany({
    where: { user_id: userId, endpoint },
  });
}

export async function sendPushToSubscribers(payload: NotificationPayload) {
  const config = vapidConfig();
  if (!config) return;

  const webpush = await loadWebPush();
  webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { user: { is_active: true, deleted_at: null } },
  });

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          JSON.stringify(payload),
          { TTL: 60, urgency: "normal" },
        );
      } catch (error) {
        const statusCode =
          typeof error === "object" && error !== null && "statusCode" in error
            ? Number((error as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription.deleteMany({
            where: { id: subscription.id },
          });
        } else {
          console.error("Push delivery failed", statusCode || "unknown status");
        }
      }
    }),
  );
}
