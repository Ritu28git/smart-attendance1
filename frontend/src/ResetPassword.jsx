import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_URL as API, readResponse } from "./apiConfig";

export default function ResetPassword() {
  const { token } = useParams();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!token) {
      setError("Reset link invalid hai. Please naya reset link request karo.");
      return;
    }

    if (password.length < 6) {
      setError("Password kam se kam 6 characters ka hona chahiye.");
      return;
    }

    if (password.length > 128) {
      setError("Password 128 characters se zyada nahi ho sakta.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Dono passwords match nahi kar rahe.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API}/auth/reset-password/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ password }),
        }
      );

      const data = await readResponse(
        response,
        "Password reset failed. Please try again."
      );

      setSuccess(true);
      setMessage(data.message || "Password reset successful.");

      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err.message || "Server se connect nahi ho pa raha."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#040b1a] px-4 py-8 text-slate-100">
      <div className="w-full max-w-md rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-8 shadow-2xl shadow-[#020814]/80">

        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-sky-400/25 bg-[#0f2447] text-2xl">
            🔐
          </div>

          <h1 className="text-2xl font-bold text-white">
            Reset Password
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Apna naya password set karo.
          </p>
        </div>

        {success ? (
          <div>
            <div className="mb-5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-center text-sm text-emerald-200">
              <p className="mb-1 font-bold text-white">
                Password Updated Successfully!
              </p>
              <p>{message}</p>
            </div>

            <Link
              to="/login"
              className="block w-full rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-4 py-3 text-center font-semibold text-white transition hover:brightness-110"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">

            <label className="block text-sm font-medium text-slate-200">
              New Password

              <input
                type="password"
                required
                minLength={6}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                className="mt-2 w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
              />
            </label>

            <label className="block text-sm font-medium text-slate-200">
              Confirm New Password

              <input
                type="password"
                required
                minLength={6}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="mt-2 w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
              />
            </label>

            <p className="text-xs text-slate-400">
              Password must be between 6 and 128 characters.
            </p>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-4 py-3 font-semibold text-white shadow-lg shadow-blue-950/60 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Updating Password..." : "Update Password"}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-400">
          Back to{" "}
          <Link to="/login" className="font-semibold text-sky-400 hover:text-sky-300 hover:underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
