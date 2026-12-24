export function playChime(type: "start" | "end" | "alert" = "alert") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.value = type === "end" ? 880 : type === "start" ? 587.33 : 660;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (type === "end" ? 0.55 : 0.25));
    osc.start();
    osc.stop(ctx.currentTime + (type === "end" ? 0.55 : 0.25));
  } catch {
    // تجاهل قيود الصوت
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  const res = await Notification.requestPermission();
  return res === "granted";
}

export async function notifyStudent(opts: {
  title: string;
  body: string;
  sound?: "start" | "end" | "alert";
  onToast?: (msg: string) => void;
}) {
  opts.onToast?.(`${opts.title}: ${opts.body}`);
  playChime(opts.sound ?? "alert");

  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(opts.title, {
        body: opts.body,
        icon: "/manifest.webmanifest",
      });
    } catch {
      // تجاهل أخطاء المتصفح
    }
  }
}
