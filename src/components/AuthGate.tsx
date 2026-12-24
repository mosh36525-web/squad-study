"use client";
import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function AuthGate({
  onAuthed,
  onGuestContinue,
}: {
  onAuthed: () => void;
  onGuestContinue?: () => void;
}) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!supabase) {
      setError("إعدادات Supabase غير متوفرة في البيئة الحالية.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        onAuthed();
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName.trim() || undefined } },
        });
        if (err) throw err;
        if (data.session) {
          onAuthed();
        } else {
          setInfo("تم إنشاء الحساب! راجع بريدك لتأكيد الحساب ثم سجل الدخول.");
          setMode("login");
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ أثناء المصادقة.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    if (!supabase) return;
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: typeof window !== "undefined" ? window.location.origin : undefined },
    });
    if (err) setError(err.message);
  }

  async function handleResetPassword() {
    setError("");
    setInfo("");
    if (!supabase || !email.trim()) {
      setError("اكتب بريدك الإلكتروني أولاً لإرسال رابط الاستعادة.");
      return;
    }
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
    });
    if (err) setError(err.message);
    else setInfo("تم إرسال رابط استعادة كلمة المرور إلى بريدك.");
  }

  return (
    <div
      dir="rtl"
      style={{
        minHeight: "100vh",
        background: "radial-gradient(circle at 15% 15%, rgba(124, 92, 255, 0.22), transparent 45%), #090b14",
        color: "#f3f4f8",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
        alignItems: "center",
        gap: 32,
        padding: "32px 24px",
        maxWidth: 1120,
        margin: "0 auto",
      }}
    >
      {/* العمود التعريفي بهوية Squad Study */}
      <div style={{ display: "grid", gap: 18 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10, width: "fit-content", padding: "6px 14px", borderRadius: 999, background: "rgba(124,92,255,0.16)", border: "1px solid rgba(124,92,255,0.35)", fontSize: 13 }}>
          <span>Squad Study</span>
          <span style={{ opacity: 0.75 }}>• مساحة المذاكرة المتكاملة</span>
        </div>
        <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", lineHeight: 1.2, margin: 0, fontWeight: 800 }}>
          ذاكر بتركيز، واحفظ كل تقدمك في حسابك.
        </h1>
        <p style={{ margin: 0, color: "rgba(243,244,248,0.74)", lineHeight: 1.7, fontSize: 15 }}>
          ادخل من أي جهاز لتلاقي مهامك، ملاحظاتك، إعدادات الثيم، وجلسات الشلة جاهزة—مع إشعارات صوتية وفورية عند بدء العداد أو انتهائه.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, marginTop: 4 }}>
          {[
            ["مزامنة فورية", "مهام وملاحظات معزولة لكل طالب"],
            ["عداد ذكي", "تنبيه صوتي وإشعار عند البداية والانتهاء"],
            ["مساعد AI", "شرح وتلخيص وبطاقات مراجعة"],
            ["غرف الشلة", "مذاكرة جماعية وإشعارات الغرفة"],
          ].map(([title, desc]) => (
            <div key={title} style={{ padding: 14, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{title}</div>
              <div style={{ fontSize: 12, color: "rgba(243,244,248,0.65)" }}>{desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* بطاقة الدخول / التسجيل */}
      <div
        style={{
          background: "rgba(18, 22, 38, 0.92)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 22,
          padding: 28,
          boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
          display: "grid",
          gap: 16,
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, padding: 4, borderRadius: 12, background: "rgba(255,255,255,0.05)" }}>
          <button
            type="button"
            onClick={() => { setMode("login"); setError(""); setInfo(""); }}
            style={{
              padding: "10px 12px",
              borderRadius: 9,
              border: "none",
              cursor: "pointer",
              fontWeight: 700,
              background: mode === "login" ? "#7c5cff" : "transparent",
              color: "#fff",
            }}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => { setMode("signup"); setError(""); setInfo(""); }}
            style={{
              padding: "10px 12px",
              borderRadius: 9,
              border: "none",
              cursor: "pointer",
              fontWeight: 700,
              background: mode === "signup" ? "#7c5cff" : "transparent",
              color: "#fff",
            }}
          >
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
          {mode === "signup" && (
            <input
              type="text"
              placeholder="الاسم الكامل (مثال: محمد شريف)"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.14)", background: "rgba(9,11,20,0.7)", color: "#fff", boxSizing: "border-box" }}
            />
          )}
          <input
            type="email"
            required
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.14)", background: "rgba(9,11,20,0.7)", color: "#fff", boxSizing: "border-box" }}
          />
          <div style={{ position: "relative" }}>
            <input
              type={showPass ? "text" : "password"}
              required
              minLength={6}
              placeholder="كلمة المرور (6 أحرف على الأقل)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: "100%", padding: "12px 14px 12px 68px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.14)", background: "rgba(9,11,20,0.7)", color: "#fff", boxSizing: "border-box" }}
            />
            <button
              type="button"
              onClick={() => setShowPass((s) => !s)}
              style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", background: "transparent", border: "none", color: "#a5b4fc", cursor: "pointer", fontSize: 12 }}
            >
              {showPass ? "إخفاء" : "إظهار"}
            </button>
          </div>

          {mode === "login" && (
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={handleResetPassword}
                style={{ background: "transparent", border: "none", color: "#a5b4fc", cursor: "pointer", fontSize: 12, padding: 0 }}
              >
                نسيت كلمة المرور؟
              </button>
            </div>
          )}

          {error && <div style={{ color: "#f87171", fontSize: 13 }}>{error}</div>}
          {info && <div style={{ color: "#4ade80", fontSize: 13 }}>{info}</div>}

          <button
            type="submit"
            disabled={loading}
            style={{ padding: "12px 16px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#7c5cff,#5b8cff)", color: "#fff", fontWeight: 700, cursor: "pointer" }}
          >
            {loading ? "جاري التنفيذ..." : mode === "login" ? "دخول لحسابي" : "إنشاء الحساب"}
          </button>
        </form>

        <button
          type="button"
          onClick={handleGoogleLogin}
          style={{ padding: "11px 16px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.16)", background: "rgba(255,255,255,0.04)", color: "#fff", fontWeight: 600, cursor: "pointer" }}
        >
          المتابعة عبر Google
        </button>

        {onGuestContinue && (
          <button
            type="button"
            onClick={onGuestContinue}
            style={{ background: "transparent", border: "none", color: "rgba(243,244,248,0.65)", cursor: "pointer", fontSize: 12 }}
          >
            تجربة سريعة على هذا الجهاز بدون حساب
          </button>
        )}
      </div>
    </div>
  );
}
