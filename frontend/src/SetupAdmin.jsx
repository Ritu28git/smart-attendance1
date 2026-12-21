import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { API_URL as API, readResponse } from "./apiConfig";

export default function SetupAdmin() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(true);
  const [form, setForm] = useState({
    name: "",
    employeeId: "",
    email: "",
    password: "",
    confirmPassword: "",
    setupSecret: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function checkStatus() {
      try {
        const response = await fetch(`${API}/auth/setup-status`);
        const data = await response.json().catch(() => ({}));
        if (!cancelled && typeof data.needsAdminSetup === "boolean") {
          setNeedsAdminSetup(data.needsAdminSetup);
        }
      } catch {
        // Ignore network errors here; form submission will show exact error
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    void checkStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.password.length < 6 || form.password.length > 128) {
      setError("Password must be between 6 and 128 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!form.setupSecret.trim()) {
      setError("Please enter the ADMIN_SETUP_SECRET from backend/.env.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API}/auth/setup-admin`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-setup-secret": form.setupSecret.trim(),
        },
        body: JSON.stringify({
          name: form.name.trim(),
          employeeId: form.employeeId.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
        }),
      });

      const data = await readResponse(response, "Failed to create Admin account.");
      setSuccess(
        `Admin "${data.user?.employeeId || form.employeeId}" created successfully! Redirecting to login...`
      );
      setNeedsAdminSetup(false);
      setTimeout(() => navigate("/login", { replace: true }), 1600);
    } catch (err) {
      setError(err.message || "Failed to create Admin account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#040b1a] px-4 py-10 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl"
      />

      <div className="relative w-full max-w-lg rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-7 shadow-2xl shadow-[#020814]/80 backdrop-blur sm:p-9">
        <div className="mb-6 flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-400/25 bg-[#0f2447] text-sky-300">
            <UserPlus size={22} />
          </div>
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sky-400">
              ATTENDANCE ADMIN SETUP
            </span>
            <h1 className="text-2xl font-black text-white">Create First Admin ID</h1>
          </div>
        </div>

        {checking ? (
          <div className="rounded-2xl border border-[#1a3461] bg-[#071226] p-6 text-center text-sm text-slate-300">
            Checking database admin status...
          </div>
        ) : !needsAdminSetup && !success ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              An Admin account already exists in the connected database. Login with your existing Admin ID and go to{" "}
              <strong className="text-white">Settings</strong> to change your Admin ID/password or create another Admin ID.
            </div>
            <Link
              to="/login"
              className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] text-sm font-bold text-white shadow-lg shadow-blue-950/50 transition hover:brightness-110"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-300">Full Name</span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Admin Name"
                  className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-300">New Admin ID</span>
                <input
                  type="text"
                  required
                  value={form.employeeId}
                  onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))}
                  placeholder="e.g. ADMIN01"
                  className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-300">Admin Email</span>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="admin@company.com"
                className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-300">Password (min 6 chars)</span>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    maxLength={128}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 pr-10 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-sky-300"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-300">Confirm Password</span>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  maxLength={128}
                  value={form.confirmPassword}
                  onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <KeyRound size={13} className="text-sky-400" />
                Admin Setup Secret
              </span>
              <input
                type="password"
                required
                value={form.setupSecret}
                onChange={(e) => setForm((f) => ({ ...f, setupSecret: e.target.value }))}
                placeholder="Enter ADMIN_SETUP_SECRET from backend/.env"
                className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
              />
            </label>

            {error && (
              <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">
                {error}
              </div>
            )}

            {success && (
              <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] text-sm font-extrabold text-white shadow-lg shadow-blue-950/60 transition hover:brightness-110 disabled:opacity-60"
            >
              <ShieldCheck size={18} />
              {loading ? "Creating Admin..." : "Create Admin Account"}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          Already have an Admin ID?{" "}
          <Link to="/login" className="font-semibold text-sky-400 hover:text-sky-300 hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </main>
  );
}
