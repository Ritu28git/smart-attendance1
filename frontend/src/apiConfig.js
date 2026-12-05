
// Centralized API configuration

const DEFAULT_BASE = "https://smart-attendance-api.netlify.app";

const rawUrl = (
  import.meta.env.VITE_API_URL || DEFAULT_BASE
)
  .trim()
  .replace(/\/+$/, "");

// Backend URL without trailing /api
export const BACKEND_BASE = rawUrl.replace(/\/api$/i, "");

// API URL with /api suffix
export const API_URL = `${BACKEND_BASE}/api`;

// Safe response reader
export async function readResponse(
  response,
  fallbackMsg = "Request failed"
) {
  let data;

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(
      data.message || data.error || fallbackMsg
    );
  }

  return data;
}

// Late Coming threshold: strictly after 10:15 AM IST
export function isLateArrivalIST(checkIn) {
  if (!checkIn) return false;
  const date = new Date(checkIn);
  if (Number.isNaN(date.getTime())) return false;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour12: false,
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(date);
  const values = {};
  for (const part of parts) {
    values[part.type] = part.value;
  }
  const hour = Number(values.hour) % 24;
  const minute = Number(values.minute) || 0;
  return hour * 60 + minute > 10 * 60 + 15;
}
