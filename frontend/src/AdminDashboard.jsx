import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getFaceDescriptor } from "./faceRecognition";
import { useNavigate } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserX,
  CalendarDays,
  ArrowUpRight,
  Search,
  Plus,
  RefreshCw,
  X,
  LayoutDashboard,
  CalendarCheck,
  Settings,
  LogOut,
  Menu,
  ChevronLeft,
  ChevronRight,
  Bell,
  Building,
  Briefcase,
  Camera,
  ScanFace,
  MapPin,
  Eye,
  EyeOff,
  Trash2,
  Wallet,
  KeyRound,
  Database,
  UserPlus,
  ShieldCheck,
} from "lucide-react";

import { API_URL as API, BACKEND_BASE, readResponse } from "./apiConfig";
import PayrollManagement from "./PayrollManagement.jsx";

const getToken = () => localStorage.getItem("token");

const getToday = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

const formatTime = (value) =>
  value
    ? new Date(value).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "—";


function BranchManagement({ API, employees, onRefresh }) {
  const [branches, setBranches] = useState([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [branchForm, setBranchForm] = useState({ name: "", code: "", address: "" });
  const [subadminForms, setSubadminForms] = useState({});
  const [assignments, setAssignments] = useState({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const token = () => localStorage.getItem("token");
  const headers = useCallback(
    () => ({
      "Content-Type": "application/json",
      Authorization: `Bearer ${token()}`,
    }),
    []
  );

  const loadBranches = useCallback(async () => {
    setLoadingBranches(true);
    setError("");
    try {
      const response = await fetch(`${API}/branches`, { headers: headers() });
      const data = await readResponse(response, "Branches load nahi hui.");
      setBranches(data.branches || []);
    } catch (e) {
      setError(e.message || "Branches load nahi hui.");
    } finally {
      setLoadingBranches(false);
    }
  }, [API, headers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadBranches();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadBranches]);

  async function createBranch(e) {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch(`${API}/branches`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(branchForm),
      });
      const data = await readResponse(response, "Branch create nahi hui.");
      setNotice(`Branch "${data.branch?.name}" successfully create ho gayi.`);
      setBranchForm({ name: "", code: "", address: "" });
      await loadBranches();
    } catch (e) {
      setError(e.message || "Branch create nahi hui.");
    } finally {
      setBusy(false);
    }
  }

  async function createSubadmin(e, branchId) {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    const form = subadminForms[branchId] || {};
    try {
      const response = await fetch(`${API}/branches/${branchId}/subadmins`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(form),
      });
      const data = await readResponse(response, "Sub-Admin create nahi hua.");
      setNotice(`${data.subadmin?.name || "Sub-Admin"} successfully create ho gaya.`);
      setSubadminForms((current) => ({
        ...current,
        [branchId]: { name: "", employeeId: "", email: "", password: "" },
      }));
    } catch (e) {
      setError(e.message || "Sub-Admin create nahi hua.");
    } finally {
      setBusy(false);
    }
  }

  async function assignEmployees(branchId) {
    const employeeIds = assignments[branchId] || [];
    if (!employeeIds.length) {
      setError("Pehle employees select karo.");
      return;
    }
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch(`${API}/branches/${branchId}/assign-employees`, {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({ employeeIds }),
      });
      const data = await readResponse(response, "Employees assign nahi hue.");
      setNotice(`${data.assignedCount} employee(s) branch mein assign hue.`);
      setAssignments((current) => ({ ...current, [branchId]: [] }));
      await onRefresh();
    } catch (e) {
      setError(e.message || "Employees assign nahi hue.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleBranch(branch) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch(`${API}/branches/${branch._id}`, {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({ isActive: !branch.isActive }),
      });
      await readResponse(response, "Branch status update nahi hua.");
      setNotice(`${branch.name} ${branch.isActive ? "deactivated" : "activated"} successfully.`);
      await loadBranches();
    } catch (e) {
      setError(e.message || "Branch status update nahi hua.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass = "w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20";
  const buttonClass = "rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-950/60 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300"><Building size={22} /></div>
          <div>
            <h2 className="text-lg font-bold text-white">Create New Branch</h2>
            <p className="text-xs text-slate-400">Add an office location to your organization</p>
          </div>
        </div>
        <form onSubmit={createBranch} className="grid gap-3 md:grid-cols-3">
          <input className={inputClass} placeholder="Branch name" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} required />
          <input className={inputClass} placeholder="Unique branch code (e.g. INDORE01)" value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })} required />
          <input className={inputClass} placeholder="Address (optional)" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} />
          <div className="md:col-span-3"><button className={buttonClass} disabled={busy}> <Plus size={15} className="mr-1 inline" /> Create Branch</button></div>
        </form>
      </section>

      {error && <div className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{notice}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Branches & Access Management</h2>
          <p className="text-xs text-slate-400">Create Sub-Admins and assign employees branch-wise</p>
        </div>
        <button onClick={loadBranches} className="rounded-xl border border-[#1f3b6e] bg-[#0b1933] px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-[#12264a]" disabled={loadingBranches}>
          <RefreshCw size={14} className="mr-2 inline" /> Refresh
        </button>
      </div>

      {loadingBranches ? (
        <div className="rounded-2xl border border-[#1a3461] bg-[#0b1933] p-8 text-center text-sm text-slate-400">Loading branches...</div>
      ) : branches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#24467d] bg-[#0b1933]/80 p-10 text-center text-sm text-slate-400">Abhi koi branch nahi hai. Upar se pehli branch create karo.</div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {branches.map((branch) => (
            <section key={branch._id} className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-white">{branch.name}</h3>
                  <p className="mt-1 text-xs text-slate-400">{branch.code} {branch.address ? `· ${branch.address}` : ""}</p>
                </div>
                <div className="text-right">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${branch.isActive ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" : "bg-[#0f2244] text-slate-400"}`}>{branch.isActive ? "Active" : "Inactive"}</span>
                  <button onClick={() => toggleBranch(branch)} disabled={busy} className="mt-2 block text-xs font-semibold text-sky-400 hover:underline">{branch.isActive ? "Deactivate" : "Activate"}</button>
                </div>
              </div>

              <div className="border-t border-[#17305c] pt-5">
                <h4 className="mb-3 text-sm font-bold text-slate-200">Create Sub-Admin</h4>
                <form onSubmit={(e) => createSubadmin(e, branch._id)} className="grid gap-2 sm:grid-cols-2">
                  {[
                    ["name", "Full name", "text"],
                    ["employeeId", "Employee ID", "text"],
                    ["email", "Email", "email"],
                    ["password", "Password (min 6 chars)", "password"],
                  ].map(([key, placeholder, type]) => (
                    <input key={key} type={type} className={inputClass} placeholder={placeholder} minLength={key === "password" ? 6 : undefined} required value={subadminForms[branch._id]?.[key] || ""} onChange={(e) => setSubadminForms((current) => ({ ...current, [branch._id]: { ...(current[branch._id] || {}), [key]: e.target.value } }))} />
                  ))}
                  <div className="sm:col-span-2"><button className={buttonClass} disabled={busy || !branch.isActive}>Create Sub-Admin</button></div>
                </form>
              </div>

              <div className="mt-6 border-t border-[#17305c] pt-5">
                <h4 className="mb-1 text-sm font-bold text-slate-200">Assign Existing Employees</h4>
                <p className="mb-3 text-xs text-slate-400">Select employees to move into this branch.</p>
                <div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-[#1a3461] bg-[#061024] p-3">
                  {employees.length === 0 ? <p className="text-xs text-slate-400">No employees found.</p> : employees.map((employee) => (
                    <label key={employee._id} className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
                      <input type="checkbox" checked={(assignments[branch._id] || []).includes(employee._id)} onChange={(e) => setAssignments((current) => ({ ...current, [branch._id]: e.target.checked ? [...(current[branch._id] || []), employee._id] : (current[branch._id] || []).filter((id) => id !== employee._id) }))} />
                      <span>{employee.name} <span className="text-xs text-slate-400">({employee.employeeId})</span></span>
                    </label>
                  ))}
                </div>
                <button onClick={() => assignEmployees(branch._id)} disabled={busy || !branch.isActive} className={`${buttonClass} mt-3`}>Assign Selected Employees</button>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}


function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(getStoredUser);
  const isSuperAdmin = currentUser?.role?.toLowerCase() === "admin";
  const [dbInfo, setDbInfo] = useState({ databaseName: "", host: "" });
  const [admins, setAdmins] = useState([]);
  const [profileForm, setProfileForm] = useState(() => ({
    name: getStoredUser()?.name || "",
    employeeId: getStoredUser()?.employeeId || "",
    email: getStoredUser()?.email || "",
    currentPassword: "",
    newPassword: "",
  }));
  const [newAdminForm, setNewAdminForm] = useState({
    name: "",
    employeeId: "",
    email: "",
    password: "",
  });
  const [showAdminPasswords, setShowAdminPasswords] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminNotice, setAdminNotice] = useState("");
  const [adminError, setAdminError] = useState("");
  const [employees, setEmployees] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [faceDescriptor, setFaceDescriptor] = useState(null);
  const [faceStatus, setFaceStatus] = useState("");
  const [faceBusy, setFaceBusy] = useState(false);
  const enrollmentVideoRef = useRef(null);
  const enrollmentStreamRef = useRef(null);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [showEditForm, setShowEditForm] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const [attendanceMonth, setAttendanceMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [liveLocations, setLiveLocations] = useState([]);
  const [liveLocationNotice, setLiveLocationNotice] = useState("");
  const [locationError, setLocationError] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  // Layout & Navigation State
  const [activeTab, setActiveTab] = useState("dashboard"); // 'dashboard' | 'employees' | 'attendance' | 'settings'
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showEmployeePassword, setShowEmployeePassword] = useState(false);
  // Admin calendar state
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [events, setEvents] = useState([]);
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [eventType, setEventType] = useState("holiday");
  const [eventDate, setEventDate] = useState("");

  const getCalendarDays = () => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    return [...Array(firstDay).fill(null), ...Array.from({ length: totalDays }, (_, i) => i + 1)];
  };

  const formatCalendarDate = (day) => {
    if (!day) return "";
    const date = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), day);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };

  const addCalendarEvent = async (e) => {
    e.preventDefault();
    if (!eventTitle.trim() || !eventDate) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${API}/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          title: eventTitle.trim(),
          type: eventType,
          date: eventDate,
        }),
      });
      const data = await readResponse(response, "Failed to save event");
      if (data.event) {
        setEvents((current) => [...current, data.event]);
      }
      setEventTitle("");
      setEventType("holiday");
      setEventDate("");
      setShowEventForm(false);
      setMessage("Calendar event saved.");
    } catch (err) {
      setError(err.message || "Failed to save event.");
    }
  };

  const deleteCalendarEvent = async (eventId) => {
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${API}/events/${eventId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      await readResponse(response, "Failed to delete event");
      setEvents((current) => current.filter((entry) => (entry._id || entry.id) !== eventId));
    } catch (err) {
      setError(err.message || "Failed to delete event.");
    }
  };

  // Live real-time clock
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const clockInterval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(clockInterval);
  }, []);

  const [form, setForm] = useState({
    name: "",
    employeeId: "",
    email: "",
    password: "",
    department: "",
    designation: "",
    monthlySalary: "",
  });
  const [branchOptions, setBranchOptions] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState("");

  useEffect(() => {
    if (!isSuperAdmin) return;
    let cancelled = false;

    const loadAdminManagement = async () => {
      try {
        const headers = { Authorization: `Bearer ${getToken()}` };
        const [dbRes, adminsRes] = await Promise.all([
          fetch(`${API}/auth/db-info`, { headers }),
          fetch(`${API}/auth/admins`, { headers }),
        ]);
        if (!cancelled && dbRes.ok) {
          const dbData = await dbRes.json().catch(() => ({}));
          setDbInfo({
            databaseName: dbData.databaseName || "",
            host: dbData.host || "",
          });
        }
        if (!cancelled && adminsRes.ok) {
          const adminsData = await adminsRes.json().catch(() => ({}));
          setAdmins(Array.isArray(adminsData.admins) ? adminsData.admins : []);
        }
      } catch {
        // Ignore non-critical metadata errors
      }
    };

    void loadAdminManagement();
    return () => {
      cancelled = true;
    };
  }, [isSuperAdmin]);

  const refreshAdminList = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      const res = await fetch(`${API}/auth/admins`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setAdmins(Array.isArray(data.admins) ? data.admins : []);
      }
    } catch {
      // Ignore
    }
  }, [isSuperAdmin]);

  const handleUpdateMyProfile = async (e) => {
    e.preventDefault();
    setAdminBusy(true);
    setAdminError("");
    setAdminNotice("");
    try {
      const response = await fetch(`${API}/auth/admin/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(profileForm),
      });
      const data = await readResponse(response, "Failed to update Admin ID & password");
      if (data.token) {
        localStorage.setItem("token", data.token);
      }
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
        setCurrentUser(data.user);
        setProfileForm((prev) => ({
          ...prev,
          name: data.user.name || prev.name,
          employeeId: data.user.employeeId || prev.employeeId,
          email: data.user.email || prev.email,
          currentPassword: "",
          newPassword: "",
        }));
      }
      setAdminNotice(data.message || "Admin ID & password updated successfully.");
      await refreshAdminList();
    } catch (err) {
      setAdminError(err.message || "Failed to update Admin ID & password.");
    } finally {
      setAdminBusy(false);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setAdminBusy(true);
    setAdminError("");
    setAdminNotice("");
    try {
      const response = await fetch(`${API}/auth/admins`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(newAdminForm),
      });
      const data = await readResponse(response, "Failed to create new Admin ID");
      setAdminNotice(
        `New Admin "${data.admin?.employeeId || newAdminForm.employeeId}" created! Aap ab is nayi ID se login kar sakte hain.`
      );
      setNewAdminForm({ name: "", employeeId: "", email: "", password: "" });
      await refreshAdminList();
    } catch (err) {
      setAdminError(err.message || "Failed to create new Admin ID.");
    } finally {
      setAdminBusy(false);
    }
  };

  const handleDeleteAdmin = async (adminItem) => {
    if (!adminItem?._id) return;
    if (!window.confirm(`Remove Admin ID "${adminItem.employeeId}" (${adminItem.name})?`)) return;
    setAdminBusy(true);
    setAdminError("");
    setAdminNotice("");
    try {
      const response = await fetch(`${API}/auth/admins/${adminItem._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await readResponse(response, "Failed to remove admin");
      setAdminNotice(data.message || "Admin account removed.");
      await refreshAdminList();
    } catch (err) {
      setAdminError(err.message || "Failed to remove admin.");
    } finally {
      setAdminBusy(false);
    }
  };

  useEffect(() => {
    if (!isSuperAdmin) return;
    let cancelled = false;

    const loadBranchOptions = async () => {
      try {
        const response = await fetch(`${API}/branches`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        const data = await readResponse(response, "Branches load nahi hui.");
        if (!cancelled) setBranchOptions(data.branches || []);
      } catch (err) {
        if (!cancelled) setError(err.message || "Branches load nahi hui.");
      }
    };

    loadBranchOptions();
    return () => { cancelled = true; };
  }, [isSuperAdmin]);

  useEffect(() => () => {
    if (enrollmentStreamRef.current) enrollmentStreamRef.current.getTracks().forEach((track) => track.stop());
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("role");
    navigate("/login", { replace: true });
  }, [navigate]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getToken();
      if (!token) {
        handleLogout();
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };

      const [er, ar, evr] = await Promise.all([
        fetch(`${API}/employees`, { headers }),
        fetch(`${API}/attendance/admin`, { headers }),
        fetch(`${API}/events`, { headers }),
      ]);

      if (er.status === 401 || ar.status === 401) {
        handleLogout();
        return;
      }

      const ed = await readResponse(er, "Failed to load employees");
      const ad = await readResponse(ar, "Failed to load attendance records");

      setEmployees(ed.employees || []);
      setRecords(ad.records || []);

      if (evr.ok) {
        const evd = await evr.json().catch(() => ({}));
        setEvents(Array.isArray(evd.events) ? evd.events : []);
      }
    } catch (e) {
      setError(e.message || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const handleDeleteEmployee = async (employee) => {
    if (!employee || !employee._id) return;
    const confirmDelete = window.confirm(
      `Are you sure you want to remove employee "${employee.name}" (${employee.employeeId || employee.email})?`
    );
    if (!confirmDelete) return;

    setDeletingId(employee._id);
    setError("");
    setMessage("");

    try {
      const token = getToken();
      const response = await fetch(`${API}/employees/${employee._id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await readResponse(response, "Failed to remove employee");

      setEmployees((old) => old.filter((emp) => emp._id !== employee._id));
      setMessage(data.message || "Employee removed successfully.");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to remove employee.");
    } finally {
      setDeletingId(null);
    }
  };

  // Load the latest locations shared by employees who are checked in.
  const loadLiveLocations = useCallback(async () => {
    try {
      setLocationError("");
      const token = getToken();

      if (!token) {
        setLocationError("Login token nahi mila. Dobara login karo.");
        return;
      }

      const response = await fetch(`${API}/attendance/admin/live-locations`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 401) {
        handleLogout();
        return;
      }

      const data = await readResponse(response, "Locations load nahi hui");

      setLiveLocationNotice(data.outsideWindow ? data.message || "Live location turns off after 7:00 PM IST." : "");
      setLiveLocations(data.employees || data.locations || data.data || []);
    } catch (e) {
      setLocationError(e.message || "Locations load nahi hui.");
      setLiveLocationNotice("");
      setLiveLocations([]);
    }
  }, [handleLogout]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLiveLocations();
    }, 0);
    const locInterval = setInterval(loadLiveLocations, 5000);
    return () => {
      clearTimeout(timer);
      clearInterval(locInterval);
    };
  }, [loadLiveLocations]);

  const today = getToday();

  const todayRecords = useMemo(
    () =>
      records.filter((r) => {
        if (!r || !r.date) return false;
        const norm = String(r.date).split("T")[0].split(" ")[0].trim();
        return norm === today;
      }),
    [records, today]
  );

  const recordMap = useMemo(() => {
    const map = new Map();
    todayRecords.forEach((r) => {
      const id = typeof r.employee === "object" ? r.employee?._id : r.employee;
      if (id) map.set(String(id), r);
    });
    return map;
  }, [todayRecords]);

  const present = new Set(
    todayRecords
      .filter((r) => r.checkIn)
      .map((r) => (typeof r.employee === "object" ? r.employee?._id : r.employee))
      .filter(Boolean)
      .map(String)
  ).size;

  const total = employees.length;
  const absent = Math.max(0, total - present);
  const currentlyWorking = todayRecords.filter((r) => r.checkIn && !r.checkOut).length;

  const stats = [
    {
      title: "Total Employees",
      value: total,
      icon: Users,
      color: "bg-sky-500/15 text-sky-300",
      note: "Registered workforce",
    },
    {
      title: "Present Today",
      value: present,
      icon: UserCheck,
      color: "bg-emerald-500/15 text-emerald-300",
      note: total ? `${((present / total) * 100).toFixed(0)}% attendance rate` : "No employees",
    },
    {
      title: "Absent Today",
      value: absent,
      icon: UserX,
      color: "bg-red-500/15 text-red-300",
      note: total ? `${((absent / total) * 100).toFixed(0)}% absent rate` : "No employees",
    },
    {
      title: "Currently Working",
      value: currentlyWorking,
      icon: Briefcase,
      color: "bg-blue-500/15 text-blue-300",
      note: "Live active shifts",
    },
  ];

  const week = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));

      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

      return {
        date,
        day: d.toLocaleDateString("en-IN", { weekday: "short" }),
        count: records.filter((r) => r.date === date && r.checkIn).length,
      };
    });
  }, [records]);

  const maxCount = Math.max(1, ...week.map((d) => d.count));

  const rows = employees
    .filter((e) =>
      [e.name, e.employeeId, e.department, e.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
    )
    .sort((a, b) => {
      const at = recordMap.get(String(a._id))?.checkIn;
      const bt = recordMap.get(String(b._id))?.checkIn;
      return new Date(bt || 0) - new Date(at || 0);
    });

  const filteredAttendanceRecords = useMemo(() => {
    return records.filter((r) => {
      if (!r) return false;
      const empName = typeof r.employee === "object" ? r.employee?.name || "" : "";
      const empId = typeof r.employee === "object" ? r.employee?.employeeId || "" : "";
      const dept = typeof r.employee === "object" ? r.employee?.department || "" : "";
      const dateStr = String(r.date || "").trim();

      // Month filter: e.g. "2026-11"
      if (attendanceMonth && !dateStr.startsWith(attendanceMonth)) {
        return false;
      }

      // Search filter: matches name, employeeId, or department
      if (attendanceSearch.trim()) {
        const query = attendanceSearch.toLowerCase().trim();
        const matchesName = empName.toLowerCase().includes(query);
        const matchesId = empId.toLowerCase().includes(query);
        const matchesDept = dept.toLowerCase().includes(query);
        if (!matchesName && !matchesId && !matchesDept) {
          return false;
        }
      }

      return true;
    });
  }, [records, attendanceSearch, attendanceMonth]);

  const attendanceSummary = useMemo(() => {
    const total = filteredAttendanceRecords.length;
    const presentCount = filteredAttendanceRecords.filter((r) => r.checkIn).length;
    const completedCount = filteredAttendanceRecords.filter((r) => r.checkOut).length;
    return { total, presentCount, completedCount };
  }, [filteredAttendanceRecords]);

  function stopEnrollmentCamera() {
    if (enrollmentStreamRef.current) {
      enrollmentStreamRef.current.getTracks().forEach((track) => track.stop());
      enrollmentStreamRef.current = null;
    }
    if (enrollmentVideoRef.current) enrollmentVideoRef.current.srcObject = null;
  }
async function startEnrollmentCamera() {
  try {
    setFaceStatus("Opening camera...");

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera requires localhost or HTTPS.");
    }

 const stream = await navigator.mediaDevices.getUserMedia({
  video: {
    facingMode: "user",
    width: { ideal: 320 },
    height: { ideal: 240 },
    frameRate: { ideal: 15, max: 20 },
  },
  audio: false,
});

    enrollmentStreamRef.current = stream;

    const video = enrollmentVideoRef.current;

    if (!video) {
      throw new Error("Camera preview element not found.");
    }

    video.srcObject = stream;
    await video.play();

    setFaceStatus("Camera ready. Click Capture Face to continue.");
  } catch (err) {
    console.error("Camera error:", err);
    setFaceStatus(err.message || "Failed to open camera.");
  }
}
 
async function captureEmployeeFace() {
  setFaceBusy(true);
  setFaceStatus("Loading face recognition models...");

  try {
    if (
      !enrollmentVideoRef.current ||
      !enrollmentVideoRef.current.videoWidth
    ) {
      throw new Error(
        "Please start the camera and wait for the preview to load."
      );
    }

    const descriptor = await getFaceDescriptor(
      enrollmentVideoRef.current
    );

    setFaceDescriptor(descriptor);
    setFaceStatus("Face detected successfully. Ready for enrollment.");
  } catch (err) {
    setFaceDescriptor(null);
    setFaceStatus(err.message || "Face capture failed.");
  } finally {
    setFaceBusy(false);
  }
}

async function addEmployee(event) {
  event.preventDefault();
  setSaving(true);
  setError("");
  setMessage("");

  try {
    const token = getToken();

    if (!token) {
      throw new Error("Login token not found.");
    }

    if (isSuperAdmin && !selectedBranchId) {
      throw new Error("Employee ke liye branch select karo.");
    }

    const payload = {
      ...form,
      ...(isSuperAdmin ? { branchId: selectedBranchId } : {}),
      ...(faceDescriptor && faceDescriptor.length === 128 ? { faceDescriptor } : {}),
    };

    const response = await fetch(`${API}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    await readResponse(response, "Failed to register employee");

    setMessage(
      "Employee registered successfully. Face descriptor saved to MongoDB."
    );

    stopEnrollmentCamera();
    setFaceDescriptor(null);
    setFaceStatus("");

    setForm({
      name: "",
      employeeId: "",
      email: "",
      password: "",
      department: "",
      designation: "",
      monthlySalary: "",
    });
    setSelectedBranchId("");

    setShowForm(false);
    await loadDashboard();
  } catch (e) {
    setError(e.message || "Failed to register employee.");
  } finally {
    setSaving(false);
  }
}


  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "employees", label: "Employees", icon: Users },
    { id: "attendance", label: "Attendance", icon: CalendarCheck },
    { id: "payroll", label: "Payroll", icon: Wallet },
    ...(isSuperAdmin ? [{ id: "branches", label: "Branches", icon: Building }] : []),
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#040b1a] text-slate-100 font-sans antialiased">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#020814]/80 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-gradient-to-b from-[#030917] via-[#06122b] to-[#040d21] border-r border-[#17305c] text-white transition-all duration-300 ease-in-out lg:static ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${sidebarCollapsed ? "w-20" : "w-64"}`}
      >
        {/* Sidebar Header: Branding */}
        <div className="flex h-20 items-center justify-between px-5 border-b border-[#17305c]">
          <div className="flex items-center gap-3 overflow-hidden">
            {sidebarCollapsed ? (
              <span className="text-base font-black tracking-wider text-sky-300">AT</span>
            ) : (
              <div className="flex flex-col">
                <span className="text-xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-sky-300 via-blue-300 to-cyan-200">
                  ATTENDANCE
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest text-sky-300/75 -mt-0.5">
                  {isSuperAdmin ? "Super Admin Portal" : "Sub-Admin Portal"}
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white transition"
            title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>

          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 space-y-2 px-3 py-6 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] text-white shadow-lg shadow-blue-950/70"
                    : "text-slate-400 hover:text-white hover:bg-[#0d2144]"
                } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
                title={sidebarCollapsed ? item.label : undefined}
              >
                <Icon size={20} className={isActive ? "text-white" : "text-slate-400"} />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-[#17305c] space-y-1">
          <button
            onClick={() => {
              setActiveTab("settings");
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
              activeTab === "settings"
                ? "bg-sky-500/15 text-sky-300 border border-sky-400/30"
                : "text-slate-400 hover:text-white hover:bg-[#0d2144]"
            } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            title={sidebarCollapsed ? "Settings" : undefined}
          >
            <Settings size={19} />
            {!sidebarCollapsed && <span>Settings</span>}
          </button>

          <button
            onClick={handleLogout}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-400 hover:text-red-300 hover:bg-red-500/10 transition ${
              sidebarCollapsed ? "justify-center px-0" : ""
            }`}
            title={sidebarCollapsed ? "Logout" : undefined}
          >
            <LogOut size={19} />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden bg-[#061126]">
        {/* Sticky Header */}
        <header className="h-20 shrink-0 border-b border-[#17305c] bg-[#07132a]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#1f3b6e] bg-[#0b1933] text-slate-200 hover:bg-[#132952]"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="text-lg font-bold text-white sm:text-xl">
                {activeTab === "branches"
                  ? "Branch Management"
                  : activeTab === "payroll"
                  ? "Payroll & Attendance Sheet"
                  : activeTab === "settings"
                  ? "Settings & Admin Access"
                  : isSuperAdmin
                  ? "Super Admin Dashboard 👋"
                  : "Sub-Admin Dashboard 👋"}
              </h1>
              <p className="text-xs text-slate-400">Overview of your office attendance system</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={loadDashboard}
              disabled={loading}
              className="p-2.5 rounded-xl border border-[#1f3b6e] bg-[#0b1933] text-slate-300 hover:bg-[#132952] hover:text-white disabled:opacity-50 transition"
              title="Refresh dashboard data"
            >
              <RefreshCw size={16} className={loading ? "animate-spin text-sky-400" : ""} />
            </button>

            <div className="relative">
              <button className="p-2.5 rounded-xl border border-[#1f3b6e] bg-[#0b1933] text-slate-300 hover:bg-[#132952] hover:text-white transition">
                <Bell size={16} />
              </button>
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-sky-400 ring-2 ring-[#07132a]" />
            </div>

            {/* Date Widget */}
            <div className="hidden md:flex items-center gap-2.5 rounded-2xl border border-[#1a3461] bg-[#0b1933] px-3.5 py-2 shadow-xs">
              <CalendarDays size={16} className="text-sky-400 shrink-0" />
              <div className="text-right leading-tight">
                <p className="text-xs font-bold text-slate-100">
                  {currentTime.toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                <p className="font-mono text-[11px] font-semibold text-sky-300">
                  {currentTime.toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                    hour12: true,
                  })}
                </p>
              </div>
            </div>

            {/* Admin Badge */}
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className="flex items-center gap-2.5 rounded-2xl border border-[#1a3461] bg-[#0b1933] p-1.5 pr-3 shadow-xs hover:border-sky-400/50 transition"
              title="Manage Admin ID & Password"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#1d4ed8] to-[#0284c7] font-bold text-xs text-white shadow-sm">
                {(currentUser?.name || "User").trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="max-w-36 truncate text-xs font-bold text-white">{currentUser?.name || "Administrator"}</p>
                <p className="text-[10px] text-sky-300/80">{currentUser?.employeeId || (isSuperAdmin ? "Super Admin" : "Sub-Admin")}</p>
              </div>
            </button>
          </div>
        </header>

        {/* Scrollable View Area */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto max-w-7xl">
            {error && (
              <div className="mb-5 rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200 shadow-xs">
                {error}
              </div>
            )}
            {message && (
              <div className="mb-5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-200 shadow-xs">
                {message}
              </div>
            )}

            {/* TAB 1: OVERVIEW DASHBOARD */}
            {activeTab === "dashboard" && (
              <>
                {/* 4 Stats Cards */}
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                  {stats.map((s) => {
                    const Icon = s.icon;
                    return (
                      <div key={s.title} className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50 backdrop-blur-xs">
                        <div className={`mb-4 inline-flex rounded-2xl p-3 ${s.color}`}>
                          <Icon size={22} />
                        </div>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{s.title}</p>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <h2 className="text-3xl font-black text-white">{loading ? "—" : s.value}</h2>
                          <span className="text-xs text-slate-400">{s.note}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 grid gap-6 lg:grid-cols-3">
                  {/* Attendance Overview Chart */}
                  <section className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50 backdrop-blur-xs lg:col-span-2">
                    <div className="mb-8 flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-bold text-white">Attendance Overview</h2>
                        <p className="mt-1 text-xs text-slate-400">Last 7 days check-in activity</p>
                      </div>
                      <button
                        onClick={loadDashboard}
                        className="flex items-center gap-2 rounded-xl border border-sky-400/25 bg-[#0f2447] px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-[#173466] transition"
                      >
                        <RefreshCw size={13} /> Refresh
                      </button>
                    </div>

                    <div className="flex h-56 items-end justify-around gap-3 border-b border-[#17305c] pb-2">
                      {week.map((d) => (
                        <div key={d.date} title={`${d.date}: ${d.count} check-ins`} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                          <span className="text-xs font-bold text-slate-300">{d.count}</span>
                          <div className="flex h-full w-full items-end justify-center">
                            <div
                              className="w-full max-w-10 rounded-t-xl bg-gradient-to-t from-blue-600 to-sky-400 shadow-sm transition-all duration-300"
                              style={{ height: d.count ? `${Math.max(10, (d.count / maxCount) * 88)}%` : "4%" }}
                            />
                          </div>
                          <span className="text-xs text-slate-400 font-semibold">{d.day}</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Quick Actions */}
                  <section className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50 backdrop-blur-xs flex flex-col justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-white">Quick Actions</h2>
                      <p className="mt-1 text-xs text-slate-400">Workforce controls</p>
                      <button
                        onClick={() => {
                          setError("");
                          setMessage("");
                          setShowForm(true);
                        }}
                        className="mt-6 flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] p-4 text-left text-white shadow-lg shadow-blue-950/60 hover:brightness-110 transition"
                      >
                        <Plus size={20} />
                        <span className="flex-1 text-sm font-bold">Add New Employee</span>
                        <ArrowUpRight size={18} />
                      </button>
                      <button
                        onClick={() => setActiveTab("employees")}
                        className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[#1a3461] bg-[#08142b] p-4 text-left text-slate-200 hover:bg-[#0f2244] transition"
                      >
                        <Users size={20} className="text-sky-400" />
                        <span className="flex-1 text-sm font-semibold">Manage Employees</span>
                        <ArrowUpRight size={18} />
                      </button>
                      <button
                        onClick={() => setActiveTab("settings")}
                        className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[#1a3461] bg-[#08142b] p-4 text-left text-slate-200 hover:bg-[#0f2244] transition"
                      >
                        <KeyRound size={20} className="text-sky-400" />
                        <span className="flex-1 text-sm font-semibold">Admin ID & Password</span>
                        <ArrowUpRight size={18} />
                      </button>
                    </div>

                    <div className="mt-6 rounded-2xl border border-sky-400/20 bg-[#08142b] p-4 text-xs text-sky-200">
                      💡 Employees can only be registered by an authorized Admin.
                    </div>
                  </section>
                </div>

                {/* Admin Calendar: Sundays are automatically marked; events are managed locally */}
                <section className="mt-6 rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50 backdrop-blur-xs">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <CalendarDays size={21} className="text-sky-400" />
                        <h2 className="text-lg font-bold text-white">Holiday & Events Calendar</h2>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">Sundays are marked automatically. Add office holidays and events.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1))} className="rounded-xl border border-[#1f3b6e] bg-[#061024] p-2 text-slate-300 hover:bg-[#0f2244]" aria-label="Previous month"><ChevronLeft size={18} /></button>
                      <span className="min-w-36 text-center text-sm font-bold text-white">{calendarDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</span>
                      <button type="button" onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1))} className="rounded-xl border border-[#1f3b6e] bg-[#061024] p-2 text-slate-300 hover:bg-[#0f2244]" aria-label="Next month"><ChevronRight size={18} /></button>
                      <button type="button" onClick={() => { setEventDate(`${calendarDate.getFullYear()}-${String(calendarDate.getMonth()+1).padStart(2,"0")}-${String(calendarDate.getDate()).padStart(2,"0")}`); setShowEventForm(true); }} className="ml-1 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-3 py-2 text-xs font-bold text-white"><Plus size={15} /> Add Event</button>
                    </div>
                  </div>

                  {showEventForm && (
                    <form onSubmit={addCalendarEvent} className="mb-5 grid gap-3 rounded-2xl border border-[#1a3461] bg-[#08142b] p-4 sm:grid-cols-4">
                      <input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Holiday or event name" required className="rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400 sm:col-span-2" />
                      <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} required className="rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-sm text-white outline-none focus:border-sky-400" />
                      <div className="flex gap-2">
                        <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-[#1f3b6e] bg-[#061024] px-2 py-2 text-sm text-white"><option value="holiday">Holiday</option><option value="event">Event</option></select>
                        <button type="submit" className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-500">Save</button>
                        <button type="button" onClick={() => setShowEventForm(false)} className="rounded-xl border border-[#1f3b6e] bg-[#0b1933] px-3 py-2 text-xs font-semibold text-slate-300">Cancel</button>
                      </div>
                    </form>
                  )}

                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <div key={day} className={`py-2 text-center text-xs font-bold ${day === "Sun" ? "text-red-400" : "text-slate-400"}`}>{day}</div>)}
                    {getCalendarDays().map((day, index) => {
                      if (!day) return <div key={`empty-${index}`} className="min-h-16 rounded-xl bg-[#071226]/60 sm:min-h-20" />;
                      const dateKey = formatCalendarDate(day);
                      const sunday = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), day).getDay() === 0;
                      const today = dateKey === new Date().toLocaleDateString("en-CA");
                      const dayEvents = events.filter((item) => item.date === dateKey);
                      return <div key={dateKey} className={`min-h-16 overflow-hidden rounded-xl border p-1.5 sm:min-h-20 sm:p-2 ${sunday ? "border-red-500/25 bg-red-500/10" : "border-[#1a3461] bg-[#08142b]"} ${today ? "ring-2 ring-sky-400" : ""}`}>
                        <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${sunday ? "bg-red-500/20 text-red-300" : "text-slate-200"}`}>{day}</div>
                        {sunday && <div className="mt-1 text-[10px] font-semibold text-red-300">Sunday off</div>}
                        {dayEvents.map((item) => <div key={item._id || item.id} title={item.title} className={`mt-1 truncate rounded px-1 py-0.5 text-[10px] font-semibold ${item.type === "holiday" ? "bg-amber-500/20 text-amber-300" : "bg-sky-500/20 text-sky-300"}`}>{item.title}</div>)}
                      </div>;
                    })}
                  </div>

                  <div className="mt-5 border-t border-[#17305c] pt-4">
                    <h3 className="mb-2 text-sm font-bold text-slate-200">Events this month</h3>
                    {events.filter((item) => item.date.startsWith(`${calendarDate.getFullYear()}-${String(calendarDate.getMonth()+1).padStart(2,"0")}`)).length === 0 ? <p className="text-xs text-slate-400">No holidays or events added for this month.</p> : <div className="space-y-2">{events.filter((item) => item.date.startsWith(`${calendarDate.getFullYear()}-${String(calendarDate.getMonth()+1).padStart(2,"0")}`)).sort((a,b) => a.date.localeCompare(b.date)).map((item) => <div key={item._id || item.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#1a3461] bg-[#08142b] px-3 py-2"><div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{item.title}</p><p className="text-xs text-slate-400">{new Date(`${item.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {item.type === "holiday" ? "Holiday" : "Event"}</p></div><button type="button" onClick={() => deleteCalendarEvent(item._id || item.id)} className="rounded-lg p-2 text-red-400 hover:bg-red-500/15" aria-label={`Delete ${item.title}`}><X size={15} /></button></div>)}</div>}
                  </div>
                  <p className="mt-3 text-[11px] text-slate-400">Holidays and events are synced with MongoDB and shown on employee calendars.</p>
                </section>
              </>
            )}

            {/* TAB 2: EMPLOYEE MANAGEMENT */}
            {(activeTab === "employees" || activeTab === "dashboard") && (
              <section className="mt-6 overflow-hidden rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 shadow-lg shadow-[#020814]/50 backdrop-blur-xs">
                <div className="flex flex-wrap items-center justify-between gap-4 p-6 border-b border-[#17305c]">
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      {activeTab === "employees" ? "Employee Directory" : "Today's Workforce Status"}
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">Live employee check-in and shift records</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-slate-300 text-xs">
                      <Search size={15} className="text-sky-400" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search employees..."
                        className="w-36 sm:w-48 bg-transparent text-white placeholder:text-slate-500 outline-none"
                      />
                    </div>
                    <button
                      onClick={() => setShowForm(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110 transition"
                    >
                      <Plus size={15} /> Add Employee
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#08142b] text-xs uppercase tracking-wider text-slate-400">

                      <tr>
                        <th className="px-6 py-4 font-semibold">Employee</th>
                        <th className="px-6 py-4 font-semibold">Employee ID</th>
                        <th className="px-6 py-4 font-semibold">Department</th>
                        <th className="px-6 py-4 font-semibold">Check-in</th>
                        <th className="px-6 py-4 font-semibold">Check-out</th>
                        <th className="px-6 py-4 font-semibold">Status</th>
                        <th className="px-6 py-4 font-semibold">Action</th>
                      </tr>
                    </thead>
                    
                    <tbody className="divide-y divide-[#17305c]">
                      {rows.map((employee) => {
                        const r = recordMap.get(String(employee._id));
                        const isLeave = !r?.checkIn && r?.status === "leave";
                        const status = isLeave
                          ? r.leaveType === "paid"
                            ? "Paid Leave"
                            : "Unpaid Leave"
                          : !r?.checkIn
                          ? "Absent"
                          : r.lunchStart && !r.lunchEnd
                          ? "On lunch"
                          : "Present";
                        const badge = isLeave
                          ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                          : !r?.checkIn
                          ? "bg-red-500/15 text-red-300 border border-red-500/30"
                          : r.lunchStart && !r.lunchEnd
                          ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30";

                        return (
                          <tr key={employee._id} className="hover:bg-[#0f2244]/60 transition">
                            <td className="px-6 py-4 font-bold text-white">{employee.name}</td>
                            <td className="px-6 py-4 text-slate-300 font-mono text-xs">{employee.employeeId || "—"}</td>
                            <td className="px-6 py-4 text-slate-300">{employee.department || "General"}</td>
                            <td className="px-6 py-4 text-slate-300">{formatTime(r?.checkIn)}</td>
                            <td className="px-6 py-4 text-slate-300">{formatTime(r?.checkOut)}</td>
                            <td className="px-6 py-4">
                               <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${badge}`}>
                                     {status}
                                      </span>
                                     </td>

                                      {/* Action buttons */}
                                    <td className="px-6 py-4">
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"                
                                          onClick={() => {
                                            setEditingEmployee(employee);
                                            setShowEditForm(true);
                                          }}
                                          className="rounded-lg border border-sky-400/25 bg-[#0f2447] px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-[#173466] transition"
                                        >
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteEmployee(employee)}
                                          disabled={deletingId === employee._id}
                                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/15 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25 disabled:opacity-50 transition"
                                          title="Remove Employee"
                                        >
                                          <Trash2 size={13} />
                                          <span>{deletingId === employee._id ? "Removing..." : "Remove"}</span>
                                        </button>
                                      </div>
                                    </td>
                            
                          </tr>
                        );
                      })}
                      {!loading && rows.length === 0 && (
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
            )}

            {/* LIVE EMPLOYEE LOCATIONS */}
            {(activeTab === "dashboard" || activeTab === "employees") && (
              <section className="mt-6 overflow-hidden rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 shadow-lg shadow-[#020814]/50">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#17305c] p-6">
                  <div>
                    <h2 className="text-lg font-bold text-white">Employee Check-In &amp; Lunch Locations</h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Only Check-In &amp; Lunch Break locations are shown until 7:00 PM IST (Check-Out location is hidden)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadLiveLocations}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500"
                  >
                    <RefreshCw size={14} /> Refresh Locations
                  </button>
                </div>

                <div className="p-6">
                  {locationError && (
                    <p className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">
                      {locationError}
                    </p>
                  )}

                  {liveLocationNotice ? (
                    <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                      {liveLocationNotice}
                    </p>
                  ) : liveLocations.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      No employee locations available. An employee must check in and allow location access.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#08142b] text-xs uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="p-3">Employee</th>
                            <th className="p-3">Check-In Location</th>
                            <th className="p-3">Check-In Time</th>
                            <th className="p-3">Lunch Break Location</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#17305c]">
                          {liveLocations.map((employee, index) => {
                            const checkInLoc = employee.checkInLocation || employee.lastLocation || employee.location || null;
                            const lunchLoc = employee.lunchEndLocation || employee.lunchStartLocation || employee.lunchLocation || null;
                            const employeeName = employee.name || employee.fullName || employee.employee?.name || "Employee";
                            const hasCheckIn =
                              checkInLoc &&
                              typeof checkInLoc.latitude === "number" &&
                              typeof checkInLoc.longitude === "number";
                            const hasLunch =
                              lunchLoc &&
                              typeof lunchLoc.latitude === "number" &&
                              typeof lunchLoc.longitude === "number";

                            return (
                              <tr key={employee._id || employee.employeeId || index}>
                                <td className="p-3 font-semibold text-white">{employeeName}</td>
                                <td className="p-3">
                                  {hasCheckIn ? (
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-xs text-slate-300">
                                        {checkInLoc.latitude.toFixed(5)}, {checkInLoc.longitude.toFixed(5)}
                                      </span>
                                      <a
                                        href={`https://www.google.com/maps?q=${checkInLoc.latitude},${checkInLoc.longitude}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="font-semibold text-sky-400 hover:underline"
                                      >
                                        Open Map
                                      </a>
                                    </div>
                                  ) : "—"}
                                </td>
                                <td className="p-3 text-slate-300">
                                  {checkInLoc?.updatedAt
                                    ? new Date(checkInLoc.updatedAt).toLocaleString("en-IN")
                                    : "—"}
                                </td>
                                <td className="p-3">
                                  {hasLunch ? (
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-xs text-slate-300">
                                        {lunchLoc.latitude.toFixed(5)}, {lunchLoc.longitude.toFixed(5)}
                                      </span>
                                      <a
                                        href={`https://www.google.com/maps?q=${lunchLoc.latitude},${lunchLoc.longitude}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="font-semibold text-amber-300 hover:underline"
                                      >
                                        Lunch Map
                                      </a>
                                    </div>
                                  ) : "—"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 3: ATTENDANCE LEDGER */}
            {activeTab === "attendance" && (
              <section className="overflow-hidden rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 shadow-lg shadow-[#020814]/50 backdrop-blur-xs">
                <div className="p-6 border-b border-[#17305c] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-bold text-white">Complete Company Attendance Log</h2>
                      <p className="text-xs text-slate-400 mt-1">
                        {attendanceSearch.trim()
                          ? `Showing attendance for "${attendanceSearch.trim()}" ${attendanceMonth ? `(${attendanceMonth})` : ""}`
                          : "All employee records stored in MongoDB"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {/* Search Employee input */}
                      <div className="flex items-center gap-2 rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-slate-300 text-xs shadow-xs focus-within:border-sky-400 transition">
                        <Search size={15} className="text-sky-400" />
                        <input
                          value={attendanceSearch}
                          onChange={(e) => setAttendanceSearch(e.target.value)}
                          placeholder="Search employee (e.g. Ritu)..."
                          className="w-44 sm:w-56 bg-transparent outline-none text-white placeholder:text-slate-500"
                        />
                        {attendanceSearch && (
                          <button
                            type="button"
                            onClick={() => setAttendanceSearch("")}
                            className="rounded-full p-0.5 text-slate-400 hover:bg-[#132952] hover:text-white transition"
                            title="Clear search"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      {/* Month filter input */}
                      <div className="flex items-center gap-2 rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-slate-300 text-xs shadow-xs focus-within:border-sky-400 transition">
                        <CalendarDays size={15} className="text-sky-400" />
                        <span className="font-semibold text-slate-400">Month:</span>
                        <input
                          type="month"
                          value={attendanceMonth}
                          onChange={(e) => setAttendanceMonth(e.target.value)}
                          className="bg-transparent font-medium text-white outline-none cursor-pointer"
                        />
                        {attendanceMonth ? (
                          <button
                            type="button"
                            onClick={() => setAttendanceMonth("")}
                            className="rounded-md bg-[#132952] px-1.5 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-[#1b3a73] transition"
                            title="Show all months"
                          >
                            Show All
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const now = new Date();
                              setAttendanceMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
                            }}
                            className="rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300 hover:bg-sky-500/25 transition"
                            title="Reset to current month"
                          >
                            This Month
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Summary / Stats banner for filtered view */}
                  {(attendanceSearch.trim() || attendanceMonth) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1a3461] bg-[#08142b] p-3.5 text-xs text-slate-200">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-semibold text-sky-300">
                          {attendanceSearch.trim() ? `Employee: "${attendanceSearch.trim()}"` : "All Employees"}
                        </span>
                        <span className="text-[#274b87]">|</span>
                        <span>
                          Period: <strong>{attendanceMonth || "All Time"}</strong>
                        </span>
                        <span className="text-[#274b87]">|</span>
                        <span>
                          Total Days Logged: <strong>{attendanceSummary.total}</strong>
                        </span>
                        <span className="text-[#274b87]">|</span>
                        <span>
                          Present: <strong className="text-emerald-300">{attendanceSummary.presentCount}</strong>
                        </span>
                        <span className="text-[#274b87]">|</span>
                        <span>
                          Completed: <strong className="text-sky-300">{attendanceSummary.completedCount}</strong>
                        </span>
                      </div>
                      <span className="text-slate-400 text-[11px]">
                        Total Database Records: {records.length}
                      </span>
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#08142b] text-xs uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-6 py-4 font-semibold">Photo</th>
                        <th className="px-6 py-4 font-semibold">Date</th>
                        <th className="px-6 py-4 font-semibold">Employee</th>
                        <th className="px-6 py-4 font-semibold">ID</th>
                        <th className="px-6 py-4 font-semibold">Check-in</th>
                        <th className="px-6 py-4 font-semibold">Lunch</th>
                        <th className="px-6 py-4 font-semibold">Check-out</th>
                        <th className="px-6 py-4 font-semibold">Location</th>
                        <th className="px-6 py-4 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#17305c]">
                      {filteredAttendanceRecords.map((r) => {
                        const empName = typeof r.employee === "object" ? r.employee?.name : "Employee";
                        const empId = typeof r.employee === "object" ? r.employee?.employeeId : "—";
                        return (
                          <tr key={r._id} className="hover:bg-[#0f2244]/60 transition">
                            <td className="px-6 py-4">
                              {r.photoPath ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedPhoto(`${BACKEND_BASE}${r.photoPath}`)}
                                  className="group relative flex h-10 w-10 overflow-hidden rounded-xl border border-sky-400/30 shadow-xs transition hover:scale-105"
                                  title="Click to view live selfie"
                                >
                                  <img
                                    src={`${BACKEND_BASE}${r.photoPath}`}
                                    alt="Live selfie"
                                    className="h-full w-full object-cover"
                                  />
                                </button>
                              ) : (
                                <div
                                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#08142b] text-slate-500"
                                  title="No selfie captured"
                                >
                                  <Camera size={16} />
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 font-semibold text-white">{r.date}</td>
                            <td className="px-6 py-4 font-bold text-slate-200">{empName}</td>
                            <td className="px-6 py-4 font-mono text-xs text-slate-400">{empId}</td>
                            <td className="px-6 py-4 text-slate-300">{formatTime(r.checkIn)}</td>
                            <td className="px-6 py-4 text-slate-300">
                              {r.lunchMinutes ? `${r.lunchMinutes}m` : r.lunchStart ? "On break" : "—"}
                            </td>
                            <td className="px-6 py-4 text-slate-300">{formatTime(r.checkOut)}</td>
                            <td className="px-6 py-4">
                              {(() => {
                                const checkInLoc =
                                  r.location &&
                                  typeof r.location.latitude === "number" &&
                                  typeof r.location.longitude === "number"
                                    ? r.location
                                    : null;
                                const lunchLoc =
                                  r.lunchEndLocation &&
                                  typeof r.lunchEndLocation.latitude === "number" &&
                                  typeof r.lunchEndLocation.longitude === "number"
                                    ? r.lunchEndLocation
                                    : r.lunchStartLocation &&
                                      typeof r.lunchStartLocation.latitude === "number" &&
                                      typeof r.lunchStartLocation.longitude === "number"
                                    ? r.lunchStartLocation
                                    : null;
                                if (!checkInLoc && !lunchLoc) {
                                  return <span className="text-xs text-slate-500">—</span>;
                                }
                                return (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {checkInLoc && (
                                      <a
                                        href={`https://www.google.com/maps?q=${checkInLoc.latitude},${checkInLoc.longitude}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25"
                                      >
                                        <MapPin size={12} className="text-sky-300" />
                                        <span>Check-In</span>
                                      </a>
                                    )}
                                    {lunchLoc && (
                                      <a
                                        href={`https://www.google.com/maps?q=${lunchLoc.latitude},${lunchLoc.longitude}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
                                      >
                                        <MapPin size={12} className="text-amber-300" />
                                        <span>Lunch</span>
                                      </a>
                                    )}
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="px-6 py-4">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  r.checkIn
                                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                    : r.status === "leave"
                                    ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                                    : "bg-[#0f2244] text-slate-400"
                                }`}
                              >
                                {r.checkIn
                                  ? "Present"
                                  : r.status === "leave"
                                  ? r.leaveType === "paid"
                                    ? "Paid Leave"
                                    : "Unpaid Leave"
                                  : r.status || "—"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {!loading && filteredAttendanceRecords.length === 0 && (
                        <tr>
                          <td colSpan={9} className="px-6 py-10 text-center text-sm text-slate-400">
                            {attendanceSearch || attendanceMonth
                              ? `No attendance records found for "${attendanceSearch || "selected filters"}" in ${attendanceMonth || "the selected period"}.`
                              : "No attendance records logged yet."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* PAYROLL MANAGEMENT */}
            {activeTab === "payroll" && (
              <PayrollManagement API={API} onRefresh={loadDashboard} />
            )}

            {/* SUPER ADMIN: BRANCH MANAGEMENT */}
            {activeTab === "branches" && isSuperAdmin && (
              <BranchManagement API={API} employees={employees} onRefresh={loadDashboard} />
            )}

            {/* TAB 4: SETTINGS */}
            {activeTab === "settings" && (
              <div className="space-y-6">
                {adminError && (
                  <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">
                    {adminError}
                  </div>
                )}
                {adminNotice && (
                  <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                    {adminNotice}
                  </div>
                )}

                {/* Connected Database Info */}
                {isSuperAdmin && (
                  <section className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                          <Database size={22} />
                        </div>
                        <div>
                          <h2 className="text-lg font-bold text-white">Database Connection</h2>
                          <p className="text-xs text-slate-400">
                            Active database:{" "}
                            <strong className="font-mono text-sky-300">
                              {dbInfo.databaseName || "MongoDB"}
                            </strong>
                            {dbInfo.host ? ` (${dbInfo.host})` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" /> Connected
                      </span>
                    </div>
                  </section>
                )}

                {/* Admin Self-Service: Change Own ID/Password & Create Another Admin */}
                <div className={`grid gap-6 ${isSuperAdmin ? "lg:grid-cols-2" : ""}`}>
                  {/* Update My ID & Password */}
                  <section className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50">
                    <div className="mb-5 flex items-center gap-3">
                      <div className="rounded-2xl bg-blue-500/15 p-3 text-sky-300">
                        <KeyRound size={22} />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-white">Change My Admin ID & Password</h2>
                        <p className="text-xs text-slate-400">Apni current Admin ID, email ya password update karein</p>
                      </div>
                    </div>

                    <form onSubmit={handleUpdateMyProfile} className="space-y-3.5">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-semibold text-slate-300">Name</span>
                          <input
                            type="text"
                            required
                            value={profileForm.name}
                            onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                            className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-semibold text-slate-300">Admin ID</span>
                          <input
                            type="text"
                            required
                            value={profileForm.employeeId}
                            onChange={(e) => setProfileForm((p) => ({ ...p, employeeId: e.target.value }))}
                            className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                          />
                        </label>
                      </div>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-semibold text-slate-300">Email</span>
                        <input
                          type="email"
                          required
                          value={profileForm.email}
                          onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                          className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                        />
                      </label>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-semibold text-slate-300">Current Password *</span>
                          <input
                            type={showAdminPasswords ? "text" : "password"}
                            required
                            value={profileForm.currentPassword}
                            onChange={(e) => setProfileForm((p) => ({ ...p, currentPassword: e.target.value }))}
                            placeholder="Verify current password"
                            className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-semibold text-slate-300">New Password (min 6 chars)</span>
                          <input
                            type={showAdminPasswords ? "text" : "password"}
                            minLength={6}
                            maxLength={128}
                            value={profileForm.newPassword}
                            onChange={(e) => setProfileForm((p) => ({ ...p, newPassword: e.target.value }))}
                            placeholder="Leave blank to keep same"
                            className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                          />
                        </label>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setShowAdminPasswords((v) => !v)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300"
                        >
                          {showAdminPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
                          {showAdminPasswords ? "Hide passwords" : "Show passwords"}
                        </button>
                        <button
                          type="submit"
                          disabled={adminBusy}
                          className="rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-950/60 transition hover:brightness-110 disabled:opacity-50"
                        >
                          {adminBusy ? "Saving..." : "Update My Credentials"}
                        </button>
                      </div>
                    </form>
                  </section>

                  {/* Create Another Admin ID */}
                  {isSuperAdmin && (
                    <section className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50">
                      <div className="mb-5 flex items-center gap-3">
                        <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
                          <UserPlus size={22} />
                        </div>
                        <div>
                          <h2 className="text-lg font-bold text-white">Create Another Admin ID</h2>
                          <p className="text-xs text-slate-400">Apne hisaab se nayi Admin ID aur password banayein</p>
                        </div>
                      </div>

                      <form onSubmit={handleCreateAdmin} className="space-y-3.5">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Full Name</span>
                            <input
                              type="text"
                              required
                              value={newAdminForm.name}
                              onChange={(e) => setNewAdminForm((f) => ({ ...f, name: e.target.value }))}
                              placeholder="New Admin Name"
                              className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-slate-300">New Admin ID</span>
                            <input
                              type="text"
                              required
                              value={newAdminForm.employeeId}
                              onChange={(e) => setNewAdminForm((f) => ({ ...f, employeeId: e.target.value }))}
                              placeholder="e.g. ADMIN02"
                              className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                            />
                          </label>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Admin Email</span>
                            <input
                              type="email"
                              required
                              value={newAdminForm.email}
                              onChange={(e) => setNewAdminForm((f) => ({ ...f, email: e.target.value }))}
                              placeholder="newadmin@company.com"
                              className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Password (min 6 chars)</span>
                            <input
                              type={showAdminPasswords ? "text" : "password"}
                              required
                              minLength={6}
                              maxLength={128}
                              value={newAdminForm.password}
                              onChange={(e) => setNewAdminForm((f) => ({ ...f, password: e.target.value }))}
                              placeholder="Minimum 6 characters"
                              className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                            />
                          </label>
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="submit"
                            disabled={adminBusy}
                            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-950/60 transition hover:brightness-110 disabled:opacity-50"
                          >
                            <ShieldCheck size={15} />
                            {adminBusy ? "Creating..." : "Create New Admin ID"}
                          </button>
                        </div>
                      </form>

                      {/* Existing Admins List */}
                      <div className="mt-5 border-t border-[#17305c] pt-4">
                        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                          All Admin Accounts ({admins.length})
                        </h3>
                        <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                          {admins.map((adm) => {
                            const isSelf = String(adm._id) === String(currentUser?.id || currentUser?._id);
                            return (
                              <div
                                key={adm._id}
                                className="flex items-center justify-between gap-3 rounded-xl border border-[#1a3461] bg-[#08142b] px-3.5 py-2.5"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="truncate text-sm font-bold text-white">{adm.name}</span>
                                    <span className="rounded-md bg-[#0f2447] px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-300">
                                      {adm.employeeId}
                                    </span>
                                    {isSelf && (
                                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                        Current
                                      </span>
                                    )}
                                  </div>
                                  <p className="truncate text-xs text-slate-400">{adm.email}</p>
                                </div>
                                {!isSelf && (
                                  <button
                                    type="button"
                                    disabled={adminBusy}
                                    onClick={() => handleDeleteAdmin(adm)}
                                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/15 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                                  >
                                    <Trash2 size={12} /> Remove
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </section>
                  )}
                </div>

                {/* Workplace Policies */}
                <section className="rounded-3xl border border-[#1a3461] bg-[#0b1933]/95 p-6 shadow-lg shadow-[#020814]/50 backdrop-blur-xs sm:p-8">
                  <h2 className="text-xl font-bold text-white mb-2">Workplace Policies</h2>
                  <p className="text-xs text-slate-400 mb-6">Standard attendance rules configured for the organization</p>

                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#1a3461] bg-[#08142b] p-5 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-sm text-white">Office Working Hours</h4>
                        <p className="text-xs text-slate-400">Configured shift timing for all regular employees</p>
                      </div>
                      <span className="rounded-xl bg-sky-500/15 border border-sky-400/25 px-3 py-1 font-mono text-xs font-bold text-sky-300">
                        10:00 AM – 07:00 PM IST
                      </span>
                    </div>

                    <div className="rounded-2xl border border-[#1a3461] bg-[#08142b] p-5 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-sm text-white">Lunch Break Policy</h4>
                        <p className="text-xs text-slate-400">Maximum daily allowed lunch break without penalty</p>
                      </div>
                      <span className="rounded-xl bg-amber-500/15 border border-amber-400/25 px-3 py-1 font-mono text-xs font-bold text-amber-300">
                        60 Minutes Target
                      </span>
                    </div>

                    <div className="rounded-2xl border border-[#1a3461] bg-[#08142b] p-5 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-sm text-white">Weekly Off Policy</h4>
                        <p className="text-xs text-slate-400">Regular employees cannot check in on Sundays</p>
                      </div>
                      <span className="rounded-xl bg-cyan-500/15 border border-cyan-400/25 px-3 py-1 text-xs font-bold text-cyan-300">
                        Sunday Off
                      </span>
                    </div>
                  </div>
                </section>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Add Employee Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#020814]/80 p-4 backdrop-blur-xs">
          <div className="my-8 w-full max-w-2xl rounded-3xl border border-[#1a3461] bg-[#0b1933] p-6 text-slate-100 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white">Add New Employee</h2>
                <p className="mt-1 text-xs text-slate-400">Employee record will be stored in MongoDB.</p>
              </div>
              <button
                onClick={() => { stopEnrollmentCamera(); setFaceDescriptor(null); setFaceStatus(""); setSelectedBranchId(""); setShowForm(false); }}
                className="rounded-xl p-2 text-slate-400 hover:bg-[#132952] hover:text-white transition"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={addEmployee} className="grid gap-4 sm:grid-cols-2">
              {isSuperAdmin && (
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-300">Assign Employee to Branch</span>
                  <select
                    value={selectedBranchId}
                    onChange={(e) => setSelectedBranchId(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                  >
                    <option value="">Select Branch</option>
                    {branchOptions.filter((branch) => branch.isActive).map((branch) => (
                      <option key={branch._id} value={branch._id}>{branch.name} ({branch.code})</option>
                    ))}
                  </select>
                  {branchOptions.filter((branch) => branch.isActive).length === 0 && (
                    <span className="mt-1 block text-xs text-amber-300">Pehle Branch Management mein active branch create karo.</span>
                  )}
                </label>
              )}
              {[
                ["name", "Full name", "text"],
                ["employeeId", "Employee ID", "text"],
                ["email", "Email address", "email"],
                ["password", "Temporary password (min 6 characters)", "password"],
                ["department", "Department", "text"],
                ["designation", "Designation", "text"],
                ["monthlySalary", "Monthly Salary (₹)", "number"],
              ].map(([name, label, type]) => (
                <label key={name} className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-300">{label}</span>
                <div className="relative">
  <input
    name={name}
    type={
      name === "password"
        ? showEmployeePassword
          ? "text"
          : "password"
        : type
    }
    value={form[name]}
    onChange={(e) =>
      setForm((old) => ({ ...old, [name]: e.target.value }))
    }
    required={["name", "employeeId", "email", "password"].includes(name)}
    minLength={name === "password" ? 6 : undefined}
    placeholder={`Enter ${label.toLowerCase()}`}
    className={`w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 transition ${
      name === "password" ? "pr-11" : ""
    }`}
  />

  {name === "password" && (
    <button
      type="button"
      onClick={() =>
        setShowEmployeePassword((prev) => !prev)
      }
      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-sky-300"
      aria-label={
        showEmployeePassword ? "Hide password" : "Show password"
      }
    >
      {showEmployeePassword ? (
        <EyeOff size={18} />
      ) : (
        <Eye size={18} />
      )}
    </button>
  )}
</div>
                </label>
              ))}
              <div className="sm:col-span-2 rounded-2xl border border-[#1a3461] bg-[#08142b] p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white"><ScanFace size={18} className="text-sky-400" /> Face Registration <span className={faceDescriptor ? "ml-auto text-emerald-300" : "ml-auto text-amber-300"}>{faceDescriptor ? "Face captured ✓" : "Required"}</span></div>
                <p className="mb-3 text-xs leading-5 text-slate-400">Register the employee's face for secure attendance verification.</p>
                <video ref={enrollmentVideoRef} autoPlay muted playsInline className="mb-3 h-20 max-h-20 w-full max-w-xs rounded-xl bg-slate-950 object-cover" />
                {faceStatus && <p className="mb-3 text-xs text-slate-300" role="status">{faceStatus}</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={startEnrollmentCamera} className="inline-flex items-center gap-2 rounded-xl border border-sky-400/30 bg-[#0f2447] px-3 py-2 text-xs font-bold text-sky-300"><Camera size={15}/> Open Camera</button>
                  <button type="button" onClick={captureEmployeeFace} disabled={faceBusy} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50"><ScanFace size={15}/>{faceBusy ? "Detecting..." : "Capture Face"}</button>
                  <button type="button" onClick={() => { setFaceDescriptor(null); setFaceStatus("Face capture reset karein."); }} className="rounded-xl border border-[#1f3b6e] bg-[#061024] px-3 py-2 text-xs font-semibold text-slate-300">Retake</button>
                </div>
              </div>
              <div className="mt-2 flex justify-end gap-3 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => { stopEnrollmentCamera(); setFaceDescriptor(null); setSelectedBranchId(""); setShowForm(false); }}
                  className="rounded-xl border border-[#1f3b6e] px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-[#132952]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !faceDescriptor}
                  className="rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-950/60 hover:brightness-110 disabled:opacity-60 transition"
                >
                  {saving ? "Saving..." : "Save Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
{/* Edit Employee Modal */}
{showEditForm && editingEmployee && (
  <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#020814]/80 p-4 backdrop-blur-xs">
    <div className="my-8 w-full max-w-2xl rounded-3xl border border-[#1a3461] bg-[#0b1933] p-6 text-slate-100 shadow-2xl">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">
            Edit Employee
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Update employee details
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowEditForm(false);
            setEditingEmployee(null);
          }}
          className="rounded-xl p-2 text-slate-400 hover:bg-[#132952] hover:text-white"
        >
          <X size={20} />
        </button>
      </div>

      <form
       
onSubmit={async (e) => {
  e.preventDefault();
  setSaving(true);
  setError("");
  setMessage("");

  try {
    const token = getToken();

    const response = await fetch(
      `${API}/employees/${editingEmployee._id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: editingEmployee.name,
          employeeId: editingEmployee.employeeId,
          email: editingEmployee.email,
          department: editingEmployee.department,
          designation: editingEmployee.designation,
          monthlySalary: editingEmployee.monthlySalary === "" ? 0 : Number(editingEmployee.monthlySalary || 0),
        }),
      }
    );

    const data = await readResponse(response, "Failed to update employee");

    setEmployees((old) =>
      old.map((emp) =>
        emp._id === data.employee._id ? data.employee : emp
      )
    );

    setMessage("Employee details updated successfully.");
    setShowEditForm(false);
    setEditingEmployee(null);
    await loadDashboard();
  } catch (err) {
    setError(err.message || "Failed to update employee.");
  } finally {
    setSaving(false);
  }
}}
 
        className="grid gap-4 sm:grid-cols-2"
      >
        {[
          ["name", "Full Name"],
          ["employeeId", "Employee ID"],
          ["email", "Email Address"],
          ["department", "Department"],
          ["designation", "Designation"],
          ["monthlySalary", "Monthly Salary (₹)"],
        ].map(([field, label]) => (
          <label key={field} className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">
              {label}
            </span>
            <input
              name={field}
              type={field === "monthlySalary" ? "number" : "text"}
              min={field === "monthlySalary" ? "0" : undefined}
              value={editingEmployee[field] ?? ""}
              onChange={(e) =>
                setEditingEmployee((old) => ({
                  ...old,
                  [field]: e.target.value,
                }))
              }
              required={["name", "employeeId", "email"].includes(field)}
              className="w-full rounded-xl border border-[#1f3b6e] bg-[#061024] px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400"
            />
          </label>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 pt-2">
          <button
            type="button"
            onClick={() => {
              const empToDelete = editingEmployee;
              setShowEditForm(false);
              setEditingEmployee(null);
              handleDeleteEmployee(empToDelete);
            }}
            disabled={deletingId === editingEmployee._id}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-500/25 disabled:opacity-50 transition"
          >
            <Trash2 size={14} />
            <span>Remove Employee</span>
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setShowEditForm(false);
                setEditingEmployee(null);
                setError("");
              }}
              className="rounded-xl border border-[#1f3b6e] px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-[#132952] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-5 py-2.5 text-xs font-bold text-white hover:brightness-110 transition"
            >
              Save Changes
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
)}

{/* Photo Preview Modal */}
{selectedPhoto && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020814]/85 p-4 backdrop-blur-xs">
    <div className="relative max-w-lg w-full rounded-3xl border border-[#1a3461] bg-[#0b1933] p-6 text-slate-100 shadow-2xl">
      <div className="flex items-center justify-between pb-4 border-b border-[#17305c]">
        <div>
          <h3 className="text-base font-bold text-white">Live Attendance Selfie</h3>
          <p className="text-xs text-slate-400">Captured at the moment of employee check-in</p>
        </div>
        <button
          onClick={() => setSelectedPhoto(null)}
          className="rounded-xl p-2 text-slate-400 hover:bg-[#132952] hover:text-white"
        >
          <X size={20} />
        </button>
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl bg-black shadow-inner flex items-center justify-center max-h-[65vh]">
        <img src={selectedPhoto} alt="Live selfie" className="w-full h-auto object-contain max-h-[65vh]" />
      </div>
      <div className="mt-4 flex justify-end">
        <button
          onClick={() => setSelectedPhoto(null)}
          className="rounded-xl bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-5 py-2 text-xs font-bold text-white hover:brightness-110"
        >
          Close
        </button>
      </div>
    </div>
  </div>
)}

    </div>
  );
}
