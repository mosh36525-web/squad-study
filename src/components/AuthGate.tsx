"use client";
import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function AuthGate({ onAuthed }: { onAuthed: () => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        const { data, error: err } = await supabase.auth.signUp({ email, password });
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

  return (
    <div className="auth-shell" dir="rtl" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20 }}>
      <div className="panel" style={{ width: "100%", maxWidth: 420, padding: 28, display: "grid", gap: 16 }}>
        <div>
          <div className="eyebrow">Squad Study</div>
          <h1 style={{ margin: "6px 0 4px" }}>{mode === "login" ? "تسجيل الدخول" : "إنشاء حساب طالب"}</h1>
          <p style={{ opacity: 0.75, margin: 0 }}>حسابك يحفظ مهامك، ملاحظاتك، وإعداداتك على أي جهاز.</p>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className={mode === "login" ? "primary-btn" : "ghost-btn"} onClick={() => setMode("login")}>
            دخول
          </button>
          <button type="button" className={mode === "signup" ? "primary-btn" : "ghost-btn"} onClick={() => setMode("signup")}>
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
          <input
            type="email"
            required
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="كلمة المرور (6 أحرف على الأقل)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <div style={{ color: "#f87171", fontSize: 13 }}>{error}</div>}
          {info && <div style={{ color: "#4ade80", fontSize: 13 }}>{info}</div>}
          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? "جاري التنفيذ..." : mode === "login" ? "دخول لحسابي" : "إنشاء الحساب"}
          </button>
        </form>
      </div>
    </div>
  );
}
