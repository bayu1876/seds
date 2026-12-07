"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type PushState = "loading" | "ready" | "enabled" | "unsupported";

function decodeApplicationServerKey(value: string) {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0)) as BufferSource;
}

export default function PushNotificationSettings() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [iosHomeScreenRequired, setIosHomeScreenRequired] = useState(false);

  useEffect(() => {
    const isIOS =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const installed =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const supported =
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    setIosHomeScreenRequired(isIOS && !installed);
    if (!supported || (isIOS && !installed)) {
      setState("unsupported");
      return;
    }

    navigator.serviceWorker
      .getRegistration("/")
      .then((registration) => registration?.pushManager.getSubscription())
      .then(async (subscription) => {
        if (!subscription) {
          setState("ready");
          return;
        }
        try {
          await api.post("/push/subscriptions", {
            subscription: subscription.toJSON(),
          });
          setState("enabled");
        } catch {
          setState("ready");
        }
      })
      .catch(() => setState("ready"));
  }, []);

  const enable = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (!("Notification" in window)) {
        setState("unsupported");
        return;
      }

      const response = await api.get("/push/public-key");
      const publicKey = response.data?.publicKey;
      if (!publicKey) throw new Error("Kunci push belum dikonfigurasi di server.");

      const permission =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage(
          permission === "denied"
            ? "Izin notifikasi ditolak. Ubah izin SEDS di pengaturan browser."
            : "Izin notifikasi belum diberikan.",
        );
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
      });
      await navigator.serviceWorker.ready;

      const subscription =
        (await registration.pushManager.getSubscription()) ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeApplicationServerKey(publicKey),
        }));

      await api.post("/push/subscriptions", {
        subscription: subscription.toJSON(),
      });
      setState("enabled");
      setMessage("Notifikasi pengumuman sudah diaktifkan di perangkat ini.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Tidak dapat mengaktifkan notifikasi.",
      );
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setMessage("");
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await api.delete("/push/subscription", {
          endpoint: subscription.endpoint,
        });
        await subscription.unsubscribe();
      }
      setState("ready");
      setMessage("Notifikasi pengumuman dinonaktifkan di perangkat ini.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Tidak dapat menonaktifkan notifikasi.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="text-sm text-slate-600">
        Terima pemberitahuan saat ada pengumuman baru SEDS di perangkat ini.
      </p>
      {iosHomeScreenRequired && (
        <p className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          Push tersedia di iOS/iPadOS 16.4 atau lebih baru. Tambahkan SEDS ke
          Layar Utama, lalu buka aplikasinya dari ikon tersebut untuk mengaktifkan
          push.
        </p>
      )}
      {state === "unsupported" && !iosHomeScreenRequired && (
        <p className="mt-3 text-sm text-slate-500">
          Browser ini belum mendukung push notification untuk SEDS.
        </p>
      )}
      {state !== "unsupported" && (
        <button
          type="button"
          onClick={state === "enabled" ? disable : enable}
          disabled={busy || state === "loading"}
          className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
        >
          {busy
            ? "Memproses..."
            : state === "enabled"
              ? "Matikan notifikasi"
              : "Aktifkan notifikasi"}
        </button>
      )}
      {message && (
        <p className="mt-3 text-sm text-slate-600" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
