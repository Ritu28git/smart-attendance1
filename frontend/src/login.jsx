import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_URL } from "./apiConfig";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  UserRound,
  ShieldCheck,
  Clock3,
  MapPin,
  UserPlus,
} from "lucide-react";

export default function Login() {
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    async function checkSetupStatus() {
      try {
        const res = await fetch(`${API_URL}/auth/setup-status`);
        const data = await res.json().catch(() => ({}));
        if (!cancelled && data?.needsAdminSetup) {
          setNeedsAdminSetup(true);
        }
      } catch {
        // Ignore if backend is offline
      }
    }
    void checkSetupStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: employeeId.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Invalid Employee ID or password.");
      }

      const user = data.user || data.employee;

      if (!data.token || !user?.role) {
        throw new Error("Invalid login response from server.");
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(user));
      localStorage.setItem("role", user.role.toLowerCase());

      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Backend se connection nahi ho raha. Server check karo."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative grid min-h-screen overflow-hidden bg-[#040b1a] text-slate-100 lg:grid-cols-[1.02fr_0.98fr]">
      {/* Soft navy & sky glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl"
      />

      {/* Attendance Navy Brand Panel */}
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden border-r border-[#17305c] bg-gradient-to-b from-[#030917] via-[#071530] to-[#050e21] p-10 text-white lg:flex xl:p-14">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_15%,rgba(37,99,235,0.28),transparent_45%),radial-gradient(ellipse_at_85%_85%,rgba(14,165,233,0.18),transparent_40%)]"
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 top-28 h-80 w-80 rounded-full border border-sky-400/20"
        />
        <div
          aria-hidden="true"
          className="absolute -right-10 top-44 h-52 w-52 rounded-full border border-blue-400/20"
        />

        <div className="relative">
          <h2 className="text-2xl font-black tracking-[0.16em] text-white">ATTENDANCE</h2>
          <p className="mt-1 text-xs font-semibold tracking-[0.16em] text-sky-300">
            SMART WORKPLACE PORTAL
          </p>
        </div>

        <div className="relative z-10 max-w-xl py-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-[#0d2144]/80 px-4 py-2 text-xs font-bold tracking-[0.18em] text-sky-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
            SMART WORKPLACE
          </span>
          <h1 className="mt-7 text-5xl font-black leading-[1.12] tracking-tight text-white xl:text-6xl">
            Your workday,
            <br />
            <span className="bg-gradient-to-r from-sky-300 via-blue-300 to-cyan-200 bg-clip-text text-transparent">
              made smarter.
            </span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-300">
            A smarter way to manage attendance, track working hours and keep your workplace connected.
          </p>

          <div className="mt-10 grid max-w-md gap-3 sm:grid-cols-1">
            {[
              [ShieldCheck, "Secure employee access", "Protected sign-in for your team"],
              [Clock3, "Smart attendance management", "Work hours and breaks in one place"],
              [MapPin, "Consent-based location sharing", "Location only when permission is given"],
            ].map(([Icon, label, detail]) => (
              <div
                key={label}
                className="flex items-center gap-3 rounded-2xl border border-[#1a3461] bg-[#0b1b38]/80 p-3.5 backdrop-blur-sm"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-600/35 to-sky-500/30 text-sky-300 ring-1 ring-sky-400/20">
                  <Icon size={20} />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">{label}</span>
                  <span className="mt-1 block text-xs text-slate-400">{detail}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between gap-4 border-t border-[#17305c] pt-5 text-xs text-slate-400">
          <span>© 2026 Attendance · Smart Workplace Portal</span>
          <span className="hidden rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-emerald-300 sm:inline-flex">
            Secure access
          </span>
        </div>
      </section>

      {/* Dark Navy Login Form */}
      <section className="relative flex min-h-screen items-center justify-center bg-[#061126] px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <h2 className="text-xl font-black tracking-[0.12em] text-sky-300">ATTENDANCE</h2>
            <p className="text-xs font-semibold text-slate-400">Smart Workplace Portal</p>
          </div>

          {needsAdminSetup && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-sky-400/35 bg-[#0c2247] p-4 text-xs text-sky-100 shadow-lg">
              <div>
                <p className="font-bold text-white">Fresh Database Detected</p>
                <p className="mt-0.5 text-sky-200/80">
                  No Admin ID exists yet. Create your own Admin ID to get started.
                </p>
              </div>
              <Link
                to="/setup-admin"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 transition"
              >
                <UserPlus size={14} /> Setup Admin
              </Link>
            </div>
          )}

          <div className="rounded-[2rem] border border-[#1a3461] bg-[#0b1933]/95 p-7 shadow-[0_25px_80px_rgba(2,8,23,0.75)] backdrop-blur sm:p-10">
            <div className="mb-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-[#0f2447] px-3.5 py-2 text-[11px] font-extrabold tracking-[0.18em] text-sky-300">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                WELCOME BACK
              </span>
              <h2 className="mt-5 text-3xl font-black tracking-tight text-white sm:text-[2.1rem]">
                Sign in to your account
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                Enter your company credentials to continue to your workspace.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label htmlFor="employeeId" className="mb-2 block text-sm font-bold text-slate-200">
                  Employee / Admin ID
                </label>
                <div className="flex items-center gap-3 rounded-2xl border border-[#1f3b6e] bg-[#061024] px-4 transition focus-within:border-sky-400 focus-within:bg-[#081530] focus-within:ring-4 focus-within:ring-sky-400/15">
                  <UserRound size={19} className="shrink-0 text-sky-400" />
                  <input
                    id="employeeId"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="Enter your ID"
                    autoComplete="username"
                    required
                    className="h-12 w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-bold text-slate-200">
                  Password
                </label>
                <div className="flex items-center gap-3 rounded-2xl border border-[#1f3b6e] bg-[#061024] px-4 transition focus-within:border-sky-400 focus-within:bg-[#081530] focus-within:ring-4 focus-within:ring-sky-400/15">
                  <LockKeyhole size={19} className="shrink-0 text-sky-400" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="h-12 w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="shrink-0 text-slate-400 transition hover:text-sky-300"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  {needsAdminSetup ? (
                    <Link
                      to="/setup-admin"
                      className="text-xs font-semibold text-sky-300 transition hover:text-sky-200 hover:underline"
                    >
                      Create First Admin ID
                    </Link>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => navigate("/forgot-password")}
                    className="text-sm font-semibold text-sky-400 transition hover:text-sky-300 hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-400/30 bg-red-500/10 p-3.5 text-sm leading-5 text-red-200"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="group relative flex h-[3.25rem] w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#0284c7] text-sm font-extrabold text-white shadow-lg shadow-blue-950/70 transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 disabled:cursor-wait disabled:opacity-60"
              >
                <span className="absolute inset-0 bg-gradient-to-r from-sky-300/0 via-white/15 to-cyan-300/0 opacity-0 transition group-hover:opacity-100" />
                <span className="relative">{loading ? "Signing in..." : "Sign In"}</span>
              </button>
            </form>

            <div className="mt-7 flex items-center justify-center gap-2 border-t border-[#17305c] pt-5 text-center text-xs text-slate-400">
              <ShieldCheck size={16} className="text-emerald-400" />
              Authorized employees only
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            © 2026 Attendance · Smart Workplace Portal
          </p>
        </div>
      </section>
    </main>
  );
}
