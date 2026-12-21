import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  IndianRupee,
  RefreshCw,
  Save,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Wallet,
  X,
} from "lucide-react";
import { isLateArrivalIST, readResponse } from "./apiConfig";

function formatINR(amount) {
  const value = Number(amount) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
}

function countCycleDays(start, end) {
  if (!start || !end) return 0;
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  return Math.round((e - s) / 86400000) + 1;
}

function getDefaultCycleMonth() {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [yStr, mStr, dStr] = todayStr.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (day > 25) {
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    return `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
  }
  return `${yStr}-${mStr}`;
}

function getCycleRangeForMonth(monthStr) {
  const [yearStr, mStr] = monthStr.split("-");
  const year = Number(yearStr);
  const monthNumber = Number(mStr);
  const endDate = `${yearStr}-${mStr}-25`;
  const prevMonth = monthNumber === 1 ? 12 : monthNumber - 1;
  const prevYear = monthNumber === 1 ? year - 1 : year;
  const startDate = `${prevYear}-${String(prevMonth).padStart(2, "0")}-26`;
  return { startDate, endDate };
}

function formatShortDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T12:00:00`);
  return Number.isNaN(d.getTime())
    ? dateStr
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function statusPillClass(status) {
  switch (status) {
    case "Present":
      return "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30";
    case "Paid Leave":
      return "bg-sky-500/15 text-sky-300 border border-sky-500/30";
    case "Unpaid Leave":
      return "bg-amber-500/15 text-amber-300 border border-amber-500/30";
    case "Absent":
      return "bg-red-500/15 text-red-300 border border-red-500/30";
    case "Holiday":
      return "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30";
    case "Sunday Off":
      return "bg-[#0f2244] text-slate-300 border border-[#1e3a6d]";
    default:
      return "bg-[#0f2244] text-slate-300 border border-[#1e3a6d]";
  }
}

export default function PayrollManagement({ API, onRefresh }) {
  const [month, setMonth] = useState(getDefaultCycleMonth);
  const [startDate, setStartDate] = useState(() => getCycleRangeForMonth(getDefaultCycleMonth()).startDate);
  const [endDate, setEndDate] = useState(() => getCycleRangeForMonth(getDefaultCycleMonth()).endDate);
  const [search, setSearch] = useState("");
  const [payroll, setPayroll] = useState([]);
  const [totalWorkingDays, setTotalWorkingDays] = useState(0);
  const [totalCycleDays, setTotalCycleDays] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [salaryDrafts, setSalaryDrafts] = useState({});
  const [savingSalaryId, setSavingSalaryId] = useState(null);
  const [selectedEmpId, setSelectedEmpId] = useState(null);
  const [leaveDate, setLeaveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [leaveType, setLeaveType] = useState("present");
  const [leaveReason, setLeaveReason] = useState("");
  const [checkInTime, setCheckInTime] = useState("10:00");
  const [checkOutTime, setCheckOutTime] = useState("19:00");

  const getAuthHeaders = useCallback(
    () => ({
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    }),
    []
  );

  const loadPayroll = useCallback(async () => {
    if (startDate > endDate) {
      setError("From date cannot be after To date.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ month, startDate, endDate });
      const response = await fetch(`${API}/attendance/admin/payroll?${params.toString()}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      const data = await readResponse(response, "Failed to load payroll data");
      const list = Array.isArray(data.payroll) ? data.payroll : [];
      setPayroll(list);
      setTotalWorkingDays(data.totalWorkingDays || 0);
      setTotalCycleDays(data.totalCycleDays || countCycleDays(startDate, endDate));
      setSalaryDrafts(
        list.reduce((acc, item) => {
          acc[item._id] = String(item.monthlySalary ?? 0);
          return acc;
        }, {})
      );
    } catch (err) {
      setError(err.message || "Failed to load payroll data.");
    } finally {
      setLoading(false);
    }
  }, [API, month, startDate, endDate]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPayroll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPayroll]);

  const selectedEmployee = useMemo(
    () => payroll.find((p) => p._id === selectedEmpId) || null,
    [payroll, selectedEmpId]
  );

  const filteredPayroll = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return payroll;
    return payroll.filter((item) =>
      [item.name, item.employeeId, item.department, item.designation]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [payroll, search]);

  const totals = useMemo(() => {
    return filteredPayroll.reduce(
      (acc, item) => {
        acc.base += Number(item.monthlySalary) || 0;
        acc.net += Number(item.netSalary) || 0;
        acc.present += Number(item.presentDays) || 0;
        acc.leaves += Number(item.totalLeaveDays) || 0;
        acc.absents += Number(item.absentDays) || 0;
        return acc;
      },
      { base: 0, net: 0, present: 0, leaves: 0, absents: 0 }
    );
  }, [filteredPayroll]);

  const handleSaveSalary = async (empId) => {
    const raw = salaryDrafts[empId];
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError("Please enter a valid non-negative salary amount.");
      return;
    }

    setSavingSalaryId(empId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/employees/${empId}/salary`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ monthlySalary: parsed }),
      });
      const data = await readResponse(response, "Failed to update salary");
      setNotice(data.message || "Monthly salary updated.");
      await loadPayroll();
      if (onRefresh) void onRefresh();
    } catch (err) {
      setError(err.message || "Failed to update salary.");
    } finally {
      setSavingSalaryId(null);
    }
  };

  const handleMarkPresent = async (empId, date, inTime = "10:00", outTime = "19:00") => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/attendance/admin/present`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          employeeId: empId,
          date,
          checkInTime: inTime,
          checkOutTime: outTime,
        }),
      });
      const data = await readResponse(response, "Failed to mark present");
      setNotice(data.message || "Marked Present successfully.");
      await loadPayroll();
      if (onRefresh) void onRefresh();
    } catch (err) {
      setError(err.message || "Failed to mark present.");
    } finally {
      setBusy(false);
    }
  };

  const handleMarkLeave = async (empId, date, type, reason = "") => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/attendance/admin/leave`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          employeeId: empId,
          date,
          leaveType: type,
          leaveReason: reason,
        }),
      });
      const data = await readResponse(response, "Failed to mark leave");
      setNotice(data.message || "Leave marked successfully.");
      setLeaveReason("");
      await loadPayroll();
      if (onRefresh) void onRefresh();
    } catch (err) {
      setError(err.message || "Failed to mark leave.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveLeave = async (attendanceId) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/attendance/admin/leave/${attendanceId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      const data = await readResponse(response, "Failed to remove leave");
      setNotice(data.message || "Leave removed.");
      await loadPayroll();
      if (onRefresh) void onRefresh();
    } catch (err) {
      setError(err.message || "Failed to remove leave.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200 shadow-xs">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-200 shadow-xs">
          {notice}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50">
          <div className="mb-4 inline-flex rounded-2xl bg-sky-500/15 p-3 text-sky-300">
            <Wallet size={22} />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Base Monthly Payroll</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <h2 className="text-2xl font-black text-white">{loading ? "—" : formatINR(totals.base)}</h2>
            <span className="text-xs text-slate-400">{filteredPayroll.length} employees</span>
          </div>
        </div>

        <div className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50">
          <div className="mb-4 inline-flex rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">
            <IndianRupee size={22} />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Net Payable Salary</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <h2 className="text-2xl font-black text-emerald-300">{loading ? "—" : formatINR(totals.net)}</h2>
            <span className="text-xs text-slate-400">{totalWorkingDays} workdays</span>
          </div>
        </div>

        <div className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50">
          <div className="mb-4 inline-flex rounded-2xl bg-blue-500/15 p-3 text-blue-300">
            <UserCheck size={22} />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Working Days</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <h2 className="text-2xl font-black text-white">
              {loading ? "—" : `${totalWorkingDays} Days`}
            </h2>
            <span className="text-xs text-slate-400">
              Out of {totalCycleDays || countCycleDays(startDate, endDate)} days
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50">
          <div className="mb-4 inline-flex rounded-2xl bg-amber-500/15 p-3 text-amber-300">
            <UserX size={22} />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Leaves & Absents</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <h2 className="text-2xl font-black text-white">
              {loading ? "—" : `${totals.leaves}L / ${totals.absents}A`}
            </h2>
            <span className="text-xs text-slate-400">Leave / Absent</span>
          </div>
        </div>
      </div>

      {/* Payroll Table */}
      <section className="overflow-hidden rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 shadow-lg shadow-[#020814]/50">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#17305c] p-6">
          <div>
            <h2 className="text-lg font-bold text-white">Salary Cycle Payroll & Presence (26 to 25)</h2>
            <p className="mt-1 text-xs text-slate-400">
              Cycle: <strong className="text-slate-200">{formatShortDate(startDate)} – {formatShortDate(endDate)}</strong> • Sundays & holidays excluded ({totalWorkingDays} working days).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-xs text-slate-300">
              <Search size={15} className="text-sky-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee..."
                className="w-36 bg-transparent text-slate-100 placeholder:text-slate-500 outline-none"
              />
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-xs text-slate-300" title="Salary cycle month (26th prev month to 25th)">
              <CalendarDays size={15} className="text-sky-400" />
              <span className="font-semibold text-slate-400">Cycle:</span>
              <input
                type="month"
                value={month}
                onChange={(e) => {
                  const nextMonth = e.target.value;
                  if (!nextMonth) return;
                  setMonth(nextMonth);
                  const range = getCycleRangeForMonth(nextMonth);
                  setStartDate(range.startDate);
                  setEndDate(range.endDate);
                }}
                className="cursor-pointer bg-transparent font-medium text-slate-100 outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-[#1f3b6e] bg-[#061024] px-2.5 py-2 text-xs text-slate-300">
              <input
                type="date"
                value={startDate}
                onChange={(e) => e.target.value && setStartDate(e.target.value)}
                className="bg-transparent font-medium text-slate-100 outline-none"
                aria-label="Cycle start date"
              />
              <span className="text-slate-500">→</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => e.target.value && setEndDate(e.target.value)}
                className="bg-transparent font-medium text-slate-100 outline-none"
                aria-label="Cycle end date"
              />
            </div>

            <button
              type="button"
              onClick={loadPayroll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0f2447] px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-[#16315e] disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#08142b] text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-4 font-semibold">Employee</th>
                <th className="px-5 py-4 font-semibold">Attendance & Leave</th>
                <th className="px-5 py-4 font-semibold">Present</th>
                <th className="px-5 py-4 font-semibold">Leave (Paid/Unpaid)</th>
                <th className="px-5 py-4 font-semibold">Absent</th>
                <th className="px-5 py-4 font-semibold">Monthly Salary (₹)</th>
                <th className="px-5 py-4 font-semibold">Net Payable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#17305c]">
              {filteredPayroll.map((emp) => {
                const draftVal = salaryDrafts[emp._id] ?? String(emp.monthlySalary ?? 0);
                const salaryChanged = Number(draftVal) !== Number(emp.monthlySalary ?? 0);
                return (
                  <tr key={emp._id} className="hover:bg-[#0f2244]/60 transition">
                    <td className="px-5 py-4">
                      <p className="font-bold text-white">{emp.name}</p>
                      <p className="font-mono text-xs text-slate-400">
                        {emp.employeeId} • {emp.department || "General"}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => {
                          const todayIso = new Date().toISOString().slice(0, 10);
                          setSelectedEmpId(emp._id);
                          setLeaveDate(todayIso >= startDate && todayIso <= endDate ? todayIso : startDate);
                        }}
                        className="rounded-xl border border-sky-400/25 bg-[#0f2447] px-3 py-2 text-xs font-bold text-sky-300 hover:bg-[#173466] transition"
                      >
                        Presence & Leave
                      </button>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
                        <CheckCircle2 size={13} /> {emp.presentDays}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-300">
                      <span className="font-bold text-sky-300">{emp.paidLeaveDays} Paid</span>
                      {" / "}
                      <span className="font-bold text-amber-300">{emp.unpaidLeaveDays} Unpaid</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex rounded-lg bg-red-500/15 px-2.5 py-1 text-xs font-bold text-red-300">
                        {emp.absentDays}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          value={draftVal}
                          onChange={(e) =>
                            setSalaryDrafts((prev) => ({ ...prev, [emp._id]: e.target.value }))
                          }
                          className="w-28 rounded-xl border border-[#1f3b6e] bg-[#061024] px-2.5 py-1.5 font-mono text-xs font-semibold text-white outline-none focus:border-sky-400"
                        />
                        {salaryChanged && (
                          <button
                            type="button"
                            onClick={() => handleSaveSalary(emp._id)}
                            disabled={savingSalaryId === emp._id}
                            className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50"
                            title="Save Salary"
                          >
                            <Save size={12} />
                            {savingSalaryId === emp._id ? "..." : "Save"}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-mono text-sm font-black text-emerald-300">
                        {formatINR(emp.netSalary)}
                      </p>
                      {emp.deductionAmount > 0 && (
                        <p className="text-[11px] font-medium text-red-300">
                          -{formatINR(emp.deductionAmount)} ({emp.deductibleDays}d deducted)
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loading && filteredPayroll.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-slate-400">
                    {search ? "No matching employees found." : "No employees registered yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Day-by-Day Attendance & Leave Modal */}
      {selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#020814]/80 p-4 backdrop-blur-xs">
          <div className="my-8 w-full max-w-4xl rounded-3xl border border-[#1a3461] bg-[#0b1933] p-6 text-slate-100 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#17305c] pb-4">
              <div>
                <h3 className="text-xl font-bold text-white">
                  {selectedEmployee.name} — {formatShortDate(startDate)} to {formatShortDate(endDate)}
                </h3>
                <p className="text-xs text-slate-400">
                  ID: {selectedEmployee.employeeId} • Base: {formatINR(selectedEmployee.monthlySalary)} • Net Payable:{" "}
                  <strong className="text-emerald-300">{formatINR(selectedEmployee.netSalary)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmpId(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-[#132952] hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            {/* Summary badges */}
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-emerald-300">
                Present: {selectedEmployee.presentDays}
              </span>
              <span className="rounded-xl border border-sky-500/30 bg-sky-500/15 px-3 py-1.5 text-sky-300">
                Paid Leave: {selectedEmployee.paidLeaveDays}
              </span>
              <span className="rounded-xl border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 text-amber-300">
                Unpaid Leave: {selectedEmployee.unpaidLeaveDays}
              </span>
              <span className="rounded-xl border border-red-500/30 bg-red-500/15 px-3 py-1.5 text-red-300">
                Absent: {selectedEmployee.absentDays}
              </span>
              <span className="rounded-xl border border-[#1e3a6d] bg-[#0f2244] px-3 py-1.5 text-slate-200">
                Working Days: {selectedEmployee.totalWorkingDays}
              </span>
              <span className="rounded-xl border border-cyan-500/30 bg-cyan-500/15 px-3 py-1.5 text-cyan-300">
                Per Day: {formatINR(selectedEmployee.perDaySalary)}
              </span>
            </div>

            {/* Mark Present / Leave Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (leaveType === "present") {
                  void handleMarkPresent(selectedEmployee._id, leaveDate, checkInTime, checkOutTime);
                } else {
                  void handleMarkLeave(selectedEmployee._id, leaveDate, leaveType, leaveReason);
                }
              }}
              className="mt-4 grid gap-3 rounded-2xl border border-[#1a3461] bg-[#08142b] p-4 sm:grid-cols-5"
            >
              <input
                type="date"
                value={leaveDate}
                onChange={(e) => setLeaveDate(e.target.value)}
                required
                className="rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
              />
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className="rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-xs font-semibold text-white outline-none focus:border-sky-400"
              >
                <option value="present">Mark Present</option>
                <option value="paid">Paid Leave (No deduction)</option>
                <option value="unpaid">Unpaid Leave (Salary deducted)</option>
              </select>
              {leaveType === "present" ? (
                <>
                  <input
                    type="time"
                    value={checkInTime}
                    onChange={(e) => setCheckInTime(e.target.value)}
                    title="Check-in time"
                    className="rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                  />
                  <input
                    type="time"
                    value={checkOutTime}
                    onChange={(e) => setCheckOutTime(e.target.value)}
                    title="Check-out time (optional)"
                    className="rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                  />
                </>
              ) : (
                <input
                  type="text"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="Reason (optional)"
                  className="rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-sky-400 sm:col-span-2"
                />
              )}
              <button
                type="submit"
                disabled={busy}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  leaveType === "present"
                    ? "bg-emerald-600 hover:bg-emerald-500"
                    : "bg-blue-600 hover:bg-blue-500"
                }`}
              >
                {busy ? "Saving..." : leaveType === "present" ? "Mark Present" : "Mark Leave"}
              </button>
            </form>

            {/* Day-by-Day Table */}
            <div className="mt-4 max-h-80 overflow-y-auto rounded-2xl border border-[#1a3461]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#08142b] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#17305c]">
                  {selectedEmployee.dailyBreakdown.map((day) => {
                    const weekday = new Date(`${day.date}T12:00:00`).toLocaleDateString("en-IN", {
                      weekday: "short",
                    });
                    const canMarkLeave = ["Absent", "Not Checked In", "Upcoming"].includes(day.status);
                    const isLeave = day.status === "Paid Leave" || day.status === "Unpaid Leave";

                    return (
                      <tr key={day.date} className="hover:bg-[#0f2244]/60">
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-200">
                          {day.date} <span className="text-slate-400">({weekday})</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusPillClass(day.status)}`}>
                            {day.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-300">
                          {day.status === "Present" ? (
                            <span className="inline-flex flex-wrap items-center gap-1.5">
                              <span>{`In: ${formatTime(day.checkIn)} • Out: ${formatTime(day.checkOut)}`}</span>
                              {isLateArrivalIST(day.checkIn) && (
                                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                  Late Coming
                                </span>
                              )}
                            </span>
                          ) : isLeave ? (
                            day.leaveReason || "Marked by Admin"
                          ) : (
                            day.holidayTitle || "—"
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {day.status !== "Present" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleMarkPresent(selectedEmployee._id, day.date, checkInTime, checkOutTime)}
                                className="rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                              >
                                Mark Present
                              </button>
                            )}
                            {isLeave && day.attendanceId && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRemoveLeave(day.attendanceId)}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                              >
                                <Trash2 size={12} /> Remove Leave
                              </button>
                            )}
                            {canMarkLeave && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleMarkLeave(selectedEmployee._id, day.date, "paid", "")}
                                  className="rounded-lg bg-sky-500/15 px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-50"
                                >
                                  Paid Leave
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleMarkLeave(selectedEmployee._id, day.date, "unpaid", "")}
                                  className="rounded-lg bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
                                >
                                  Unpaid Leave
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
