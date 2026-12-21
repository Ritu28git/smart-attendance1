import { useState } from "react";
import { Link } from "react-router-dom";
import { API_URL as API, readResponse } from "./apiConfig";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    const enteredEmail = email.trim().toLowerCase();

    if (!enteredEmail) {
      setError("Please enter your registered email.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: enteredEmail }),
      });

      const data = await readResponse(
        response,
        "Unable to send reset link."
      );

      setMessage(
        data.message ||
          "If an account exists for this email, a reset link will be sent."
      );
    } catch (err) {
      setError(err.message || "Server se connection nahi ho pa raha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#040b1a] px-4 text-slate-100">
      <div className="w-full max-w-md rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-8 shadow-2xl shadow-[#020814]/80">
        <h1 className="mb-2 text-2xl font-bold text-white">
          Forgot Password?
        </h1>

        <p className="mb-6 text-sm text-slate-400">
          Enter your registered email. We will send you a password reset link.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-sm font-medium text-slate-200">
            Registered Email

            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="mt-2 w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
            />
          </label>

          {message && (
            <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
              {message}
            </p>
          )}

          {error && (
            <p className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-4 py-3 font-semibold text-white shadow-lg shadow-blue-950/60 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Remember your password?{" "}
          <Link to="/login" className="font-semibold text-sky-400 hover:text-sky-300 hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
