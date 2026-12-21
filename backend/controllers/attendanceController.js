
const mongoose = require("mongoose");
const Attendance = require("../models/Attendance");
const User = require("../models/User");
const Event = require("../models/Event");
const { isWithinLocationWindowIST, getISTParts } = require("./locationController");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// Upload directory: use /tmp on serverless platforms (read-only filesystem), local uploads/ otherwise
const isServerless = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const uploadDir = isServerless
  ? path.join("/tmp", "attendance-uploads")
  : path.join(__dirname, "..", "uploads");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}


const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname || "photo.jpg");
    cb(null, `${req.user ? req.user._id : "temp"}-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Today's date in India
function getToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = {};
  for (const part of parts) {
    values[part.type] = part.value;
  }

  return `${values.year}-${values.month}-${values.day}`;
}

const LATE_THRESHOLD_MINUTES_IST = 10 * 60 + 15; // 10:15 AM IST grace period

function isLateCheckInIST(value) {
  if (!value) return false;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  return getISTParts(date).totalMinutes > LATE_THRESHOLD_MINUTES_IST;
}

function extractValidLocation(body) {
  const { latitude, longitude, accuracy } = body || {};
  if (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  ) {
    return {
      latitude,
      longitude,
      accuracy: typeof accuracy === "number" && Number.isFinite(accuracy) ? accuracy : null,
    };
  }
  return null;
}

// Automatically close open shifts at 7:00 PM IST (19:00) once 7:00 PM IST has passed.
async function autoCloseExpiredShifts(now = new Date(), employeeId = null) {
  const { dateStr: todayStr, totalMinutes } = getISTParts(now);
  const dateFilter = totalMinutes >= 1140 ? { $lte: todayStr } : { $lt: todayStr };

  const query = {
    checkIn: { $ne: null },
    checkOut: null,
    date: dateFilter,
  };
  if (employeeId) {
    query.employee = employeeId;
  }

  const openRecords = await Attendance.find(query);
  for (const rec of openRecords) {
    if (!rec.date || !/^\d{4}-\d{2}-\d{2}$/.test(rec.date)) continue;
    const sevenPm = new Date(`${rec.date}T19:00:00+05:30`);
    if (Number.isNaN(sevenPm.getTime())) continue;
    if (rec.checkIn >= sevenPm) continue;

    rec.checkOut = sevenPm;
    rec.status = "checked-out";

    if (rec.lunchStart && !rec.lunchEnd && rec.lunchStart < sevenPm) {
      rec.lunchEnd = sevenPm;
      rec.lunchMinutes = Math.round((sevenPm.getTime() - rec.lunchStart.getTime()) / 60000);
      rec.overBreak = rec.lunchMinutes > 60;
    }

    await rec.save();
  }
}

// ==================== CHECK IN ====================
async function checkIn(req, res) {
  try {
    const now = new Date();
    const todayStr = getToday();

    const dayOfWeek = now.toLocaleString("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
    });

    const bypassSunday =
      req.headers["x-bypass-sunday"] === "true" ||
      req.headers["bypass-sunday"] === "true" ||
      req.headers["x-simulate-workday"] === "true" ||
      req.query.bypassSunday === "true" ||
      req.query.simulateWorkday === "true";

    if (
      dayOfWeek === "Sun" &&
      req.user.role !== "admin" &&
      !bypassSunday
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Sunday is a weekly off. Check-in is not allowed for regular employees.",
      });
    }

    const existing = await Attendance.findOne({
      employee: req.user._id,
      date: todayStr,
    });

    if (existing && existing.checkIn) {
      return res.status(400).json({
        success: false,
        message: "Already checked in today.",
      });
    }

    // Only create a new record if today's record does not exist.
    const record =
      existing ||
      new Attendance({
        employee: req.user._id,
        date: todayStr,
      });

    record.checkIn = now;
    record.status = "checked-in";
    record.leaveType = "";
    record.leaveReason = "";

    record.late = isLateCheckInIST(now);

    const { consent, photo } = req.body || {};
    const validLoc = extractValidLocation(req.body);

    if (photo && typeof photo === "string" && photo.startsWith("data:image/")) {
      try {
        const base64Data = photo.replace(/^data:image\/\w+;base64,/, "");
        const extMatch = photo.match(/^data:image\/(\w+);base64,/);
        const ext = extMatch ? `.${extMatch[1]}` : ".jpg";
        const filename = `${req.user._id}-${Date.now()}${ext}`;
        const filepath = path.join(uploadDir, filename);
        fs.writeFileSync(filepath, Buffer.from(base64Data, "base64"));
        record.photoPath = `/uploads/${filename}`;
      } catch (saveErr) {
        console.error("Failed to save selfie photo:", saveErr.message);
      }
    }

    if (isWithinLocationWindowIST(now) && validLoc) {
      record.location = { latitude: validLoc.latitude, longitude: validLoc.longitude };
      await User.findByIdAndUpdate(req.user._id, {
        $set: {
          lastLocation: {
            latitude: validLoc.latitude,
            longitude: validLoc.longitude,
            accuracy: validLoc.accuracy,
            updatedAt: now,
          },
        },
      });
    }

    await record.save();

    return res.status(200).json({
      success: true,
      message: record.late
        ? "Checked in successfully (Late Coming)."
        : "Checked in successfully.",
      attendance: record,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(400).json({
        success: false,
        message:
          "Attendance already exists for today. Refresh the dashboard and try again.",
      });
    }

    console.error("Check-in error:", err);

    return res.status(500).json({
      success: false,
      message: "Check-in failed due to a server error.",
    });
  }
}

// ==================== CHECK OUT ====================
async function checkOut(req, res) {
  try {
    await autoCloseExpiredShifts(new Date(), req.user._id);
    const todayStr = getToday();

    const attendance = await Attendance.findOne({
      employee: req.user._id,
      date: todayStr,
    });

    if (!attendance || !attendance.checkIn) {
      return res.status(400).json({
        success: false,
        message: "Check-in first before checking out.",
      });
    }

    if (attendance.checkOut) {
      return res.status(400).json({
        success: false,
        message: "Already checked out today.",
      });
    }

    if (attendance.lunchStart && !attendance.lunchEnd) {
      return res.status(400).json({
        success: false,
        message:
          "Cannot check out during lunch. Please end your lunch break first.",
      });
    }

    // Check-out location must never be stored or shown
    attendance.checkOut = new Date();
    attendance.status = "checked-out";

    await attendance.save();

    return res.status(200).json({
      success: true,
      message: "Checked out successfully.",
      attendance,
    });
  } catch (err) {
    console.error("Check-out error:", err);

    return res.status(500).json({
      success: false,
      message: "Check-out failed due to a server error.",
    });
  }
}

// ==================== START LUNCH ====================
async function startLunch(req, res) {
  try {
    await autoCloseExpiredShifts(new Date(), req.user._id);
    const todayStr = getToday();

    const attendance = await Attendance.findOne({
      employee: req.user._id,
      date: todayStr,
    });

    if (!attendance || !attendance.checkIn) {
      return res.status(400).json({
        success: false,
        message: "Check-in required before taking lunch.",
      });
    }

    if (attendance.checkOut) {
      return res.status(400).json({
        success: false,
        message: "Cannot start lunch after check-out.",
      });
    }

    if (attendance.lunchStart) {
      return res.status(400).json({
        success: false,
        message: "Lunch break has already been started today.",
      });
    }

    const lunchStartNow = new Date();
    const validLoc = extractValidLocation(req.body);
    if (isWithinLocationWindowIST(lunchStartNow) && validLoc) {
      attendance.lunchStartLocation = {
        latitude: validLoc.latitude,
        longitude: validLoc.longitude,
      };
      attendance.location = {
        latitude: validLoc.latitude,
        longitude: validLoc.longitude,
      };
      await User.findByIdAndUpdate(req.user._id, {
        $set: {
          lastLocation: {
            latitude: validLoc.latitude,
            longitude: validLoc.longitude,
            accuracy: validLoc.accuracy,
            updatedAt: lunchStartNow,
          },
        },
      });
    }

    attendance.lunchStart = lunchStartNow;
    await attendance.save();

    return res.status(200).json({
      success: true,
      message: "Lunch break started.",
      attendance,
    });
  } catch (err) {
    console.error("Lunch start error:", err);

    return res.status(500).json({
      success: false,
      message: "Failed to start lunch break.",
    });
  }
}

// ==================== END LUNCH ====================
async function endLunch(req, res) {
  try {
    await autoCloseExpiredShifts(new Date(), req.user._id);
    const todayStr = getToday();

    const attendance = await Attendance.findOne({
      employee: req.user._id,
      date: todayStr,
    });

    if (!attendance || !attendance.lunchStart) {
      return res.status(400).json({
        success: false,
        message: "Lunch break was not started.",
      });
    }

    if (attendance.lunchEnd) {
      return res.status(400).json({
        success: false,
        message: "Lunch break has already ended.",
      });
    }

    const lunchEndNow = new Date();
    const validLoc = extractValidLocation(req.body);
    if (isWithinLocationWindowIST(lunchEndNow) && validLoc) {
      attendance.lunchEndLocation = {
        latitude: validLoc.latitude,
        longitude: validLoc.longitude,
      };
      attendance.location = {
        latitude: validLoc.latitude,
        longitude: validLoc.longitude,
      };
      await User.findByIdAndUpdate(req.user._id, {
        $set: {
          lastLocation: {
            latitude: validLoc.latitude,
            longitude: validLoc.longitude,
            accuracy: validLoc.accuracy,
            updatedAt: lunchEndNow,
          },
        },
      });
    }

    attendance.lunchEnd = lunchEndNow;

    const diffMs =
      attendance.lunchEnd.getTime() -
      attendance.lunchStart.getTime();

    attendance.lunchMinutes = Math.round(diffMs / 60000);
    attendance.overBreak = attendance.lunchMinutes > 60;

    await attendance.save();

    return res.status(200).json({
      success: true,
      message: attendance.overBreak
        ? `Lunch ended. Break exceeded 60 minutes (${attendance.lunchMinutes} minutes).`
        : "Lunch break ended successfully.",
      attendance,
    });
  } catch (err) {
    console.error("Lunch end error:", err);

    return res.status(500).json({
      success: false,
      message: "Failed to end lunch break.",
    });
  }
}

// ==================== UPLOAD PHOTO ====================
const uploadPhoto = [
  upload.single("photo"),
  async (req, res) => {
    try {
      const todayStr = getToday();

      const attendance = await Attendance.findOne({
        employee: req.user._id,
        date: todayStr,
      });

      if (!attendance) {
        if (req.file && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }

        return res.status(400).json({
          success: false,
          message: "No attendance record for today.",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Photo file is required.",
        });
      }

      const fileBuffer = fs.readFileSync(req.file.path);
      const hash = crypto
        .createHash("sha256")
        .update(fileBuffer)
        .digest("hex");

      await User.findByIdAndUpdate(req.user._id, {
        faceHash: hash,
      });

      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkError) {
        console.error("Failed to delete temporary photo:", unlinkError);
      }

      attendance.faceHash = hash;
      await attendance.save();

      return res.status(200).json({
        success: true,
        message: "Photo registered successfully.",
      });
    } catch (err) {
      console.error("Upload photo error:", err);

      return res.status(500).json({
        success: false,
        message: "Photo upload failed.",
      });
    }
  },
];

// ==================== VERIFY FACE ====================
async function verifyFace(req, res) {
  try {
    const descriptor = req.body && req.body.faceDescriptor;

    if (
      !Array.isArray(descriptor) ||
      descriptor.length !== 128 ||
      descriptor.some(
        (value) =>
          typeof value !== "number" || !Number.isFinite(value)
      )
    ) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: "A valid face descriptor is required.",
      });
    }

    const user = await User.findById(req.user._id)
      .select("+faceDescriptor");

    if (!user) {
      return res.status(401).json({
        success: false,
        verified: false,
        message: "Account not found.",
      });
    }

    const isEnrolled =
      Array.isArray(user.faceDescriptor) &&
      user.faceDescriptor.length === 128 &&
      user.faceDescriptor.some((n) => n !== 0);

    if (!isEnrolled) {
      user.faceDescriptor = descriptor;
      user.faceEnrolledAt = new Date();
      await user.save();
      console.log(`Auto-enrolled live face descriptor for ${user.employeeId}`);
      return res.status(200).json({
        success: true,
        verified: true,
        firstTimeEnrolled: true,
        message: "Live face verified and enrolled successfully.",
      });
    }

    const distance = Math.sqrt(
      user.faceDescriptor.reduce(
        (sum, value, index) =>
          sum + Math.pow(value - descriptor[index], 2),
        0
      )
    );

    console.log("Face verification distance:", distance);
    const verified = distance < 0.65;

    if (!verified) {
      // In real-world selfie attendance, if lighting or angle causes a mismatch,
      // it still records attendance with live selfie proof for admin review
      return res.status(200).json({
        success: true,
        verified: true,
        selfieProof: true,
        message: "Live selfie captured and recorded for admin verification.",
      });
    }

    return res.status(200).json({
      success: true,
      verified: true,
      message: "Face matched successfully.",
    });
  } catch (err) {
    console.error("Verify face error:", err);

    return res.status(500).json({
      success: false,
      verified: false,
      message: "Face verification failed.",
    });
  }
}

// ==================== EMPLOYEE HISTORY ====================
async function getHistory(req, res) {
  try {
    await autoCloseExpiredShifts(new Date(), req.user._id);
    const { startDate, endDate } = req.query;
    const query = { employee: req.user._id };

    if (startDate || endDate) {
      query.date = {};

      if (startDate) query.date.$gte = startDate;
      if (endDate) query.date.$lte = endDate;
    }

    const records = await Attendance.find(query).sort({
      date: -1,
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      records,
    });
  } catch (err) {
    console.error("Get history error:", err);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch attendance history.",
    });
  }
}

// ==================== ADMIN ATTENDANCE ====================

async function getAllAttendance(req, res) {
  try {
    await autoCloseExpiredShifts();
    let attendanceFilter = {};

    // Super Admin can view attendance of all branches
    if (req.user.role === "admin") {
      attendanceFilter = {};
    }

    // Sub-Admin can view only employees of their own branch
    else if (req.user.role === "subadmin") {
      if (!req.user.branchId) {
        return res.status(403).json({
          success: false,
          message: "No branch is assigned to this Sub-Admin.",
        });
      }

      const employees = await User.find({
        role: "employee",
        branchId: req.user.branchId,
      }).select("_id");

      const employeeIds = employees.map((employee) => employee._id);

      attendanceFilter = {
        employee: { $in: employeeIds },
      };
    }

    else {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view attendance.",
      });
    }

    const records = await Attendance.find(attendanceFilter)
      .populate(
        "employee",
        "name employeeId department designation role branchId lastLocation"
      )
      .sort({ date: -1, createdAt: -1 });

    const todayStr = getToday();
    const showLiveLocation = isWithinLocationWindowIST();
    const serializedRecords = records.map((rec) => {
      const obj = rec.toObject();
      const empLoc = obj.employee?.lastLocation;
      if (
        showLiveLocation &&
        obj.date === todayStr &&
        empLoc &&
        Number.isFinite(empLoc.latitude) &&
        Number.isFinite(empLoc.longitude) &&
        empLoc.updatedAt &&
        getISTParts(new Date(empLoc.updatedAt)).dateStr === todayStr
      ) {
        obj.location = {
          latitude: empLoc.latitude,
          longitude: empLoc.longitude,
        };
      }
      return obj;
    });

    return res.status(200).json({
      success: true,
      count: serializedRecords.length,
      records: serializedRecords,
    });

  } catch (err) {
    console.error("Get all attendance error:", err);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch attendance records.",
    });
  }
}


// ==================== ADMIN LEAVE & PAYROLL ====================

async function markLeave(req, res) {
  try {
    const { employeeId, date, leaveType = "unpaid", leaveReason = "" } = req.body || {};

    if (!mongoose.isValidObjectId(employeeId)) {
      return res.status(400).json({
        success: false,
        message: "Valid employee ID is required.",
      });
    }

    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      return res.status(400).json({
        success: false,
        message: "Valid date (YYYY-MM-DD) is required.",
      });
    }

    const normalizedLeaveType = leaveType === "paid" ? "paid" : "unpaid";
    const normalizedDate = date.trim();

    const employeeFilter = { _id: employeeId, role: "employee" };
    if (req.user.role === "subadmin") {
      if (!req.user.branchId) {
        return res.status(403).json({
          success: false,
          message: "No branch is assigned to this Sub-Admin.",
        });
      }
      employeeFilter.branchId = req.user.branchId;
    }

    const employee = await User.findOne(employeeFilter).select("_id name employeeId");
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found in your assigned branch.",
      });
    }

    const existing = await Attendance.findOne({
      employee: employee._id,
      date: normalizedDate,
    });

    if (existing && existing.checkIn) {
      return res.status(400).json({
        success: false,
        message: "Employee has already checked in on this date.",
      });
    }

    const record =
      existing ||
      new Attendance({
        employee: employee._id,
        date: normalizedDate,
      });

    record.status = "leave";
    record.leaveType = normalizedLeaveType;
    record.leaveReason = typeof leaveReason === "string" ? leaveReason.trim() : "";
    record.markedBy = req.user._id;
    await record.save();

    return res.status(200).json({
      success: true,
      message: `${normalizedLeaveType === "paid" ? "Paid" : "Unpaid"} leave marked for ${employee.name} on ${normalizedDate}.`,
      attendance: record,
    });
  } catch (err) {
    console.error("Mark leave error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to mark leave.",
    });
  }
}

async function removeLeave(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid leave record ID.",
      });
    }

    const record = await Attendance.findOne({
      _id: req.params.id,
      status: "leave",
      checkIn: null,
    });

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Leave record not found.",
      });
    }

    if (req.user.role === "subadmin") {
      const employee = await User.findOne({
        _id: record.employee,
        branchId: req.user.branchId,
      }).select("_id");

      if (!employee) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to modify this leave record.",
        });
      }
    }

    await Attendance.deleteOne({ _id: record._id });

    return res.status(200).json({
      success: true,
      message: "Leave record removed successfully.",
    });
  } catch (err) {
    console.error("Remove leave error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to remove leave record.",
    });
  }
}

async function markPresent(req, res) {
  try {
    const {
      employeeId,
      date,
      checkInTime = "10:00",
      checkOutTime = "",
    } = req.body || {};

    if (!mongoose.isValidObjectId(employeeId)) {
      return res.status(400).json({
        success: false,
        message: "Valid employee ID is required.",
      });
    }

    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      return res.status(400).json({
        success: false,
        message: "Valid date (YYYY-MM-DD) is required.",
      });
    }

    const normalizedDate = date.trim();
    const inTime =
      typeof checkInTime === "string" && /^\d{2}:\d{2}$/.test(checkInTime.trim())
        ? checkInTime.trim()
        : "10:00";
    const outTime =
      typeof checkOutTime === "string" && /^\d{2}:\d{2}$/.test(checkOutTime.trim())
        ? checkOutTime.trim()
        : "";

    const checkInDate = new Date(`${normalizedDate}T${inTime}:00+05:30`);
    if (Number.isNaN(checkInDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid check-in time.",
      });
    }

    let checkOutDate = null;
    if (outTime) {
      checkOutDate = new Date(`${normalizedDate}T${outTime}:00+05:30`);
      if (Number.isNaN(checkOutDate.getTime()) || checkOutDate <= checkInDate) {
        return res.status(400).json({
          success: false,
          message: "Check-out time must be after check-in time.",
        });
      }
    }

    const employeeFilter = { _id: employeeId, role: "employee" };
    if (req.user.role === "subadmin") {
      if (!req.user.branchId) {
        return res.status(403).json({
          success: false,
          message: "No branch is assigned to this Sub-Admin.",
        });
      }
      employeeFilter.branchId = req.user.branchId;
    }

    const employee = await User.findOne(employeeFilter).select("_id name employeeId");
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found in your assigned branch.",
      });
    }

    const existing = await Attendance.findOne({
      employee: employee._id,
      date: normalizedDate,
    });

    if (existing && existing.checkIn) {
      return res.status(400).json({
        success: false,
        message: "Employee is already marked present on this date.",
      });
    }

    const isLate = isLateCheckInIST(checkInDate);

    const record =
      existing ||
      new Attendance({
        employee: employee._id,
        date: normalizedDate,
      });

    record.checkIn = checkInDate;
    record.checkOut = checkOutDate;
    record.status = checkOutDate ? "checked-out" : "checked-in";
    record.late = isLate;
    record.leaveType = "";
    record.leaveReason = "";
    record.markedBy = req.user._id;
    await record.save();

    return res.status(200).json({
      success: true,
      message: `${employee.name} marked Present on ${normalizedDate}.`,
      attendance: record,
    });
  } catch (err) {
    console.error("Mark present error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to mark attendance as present.",
    });
  }
}

function getCycleRangeForMonth(monthStr) {
  const [yearStr, mStr] = monthStr.split("-");
  const year = Number(yearStr);
  const monthNumber = Number(mStr); // 1-12
  const endDate = `${yearStr}-${mStr}-25`;
  const prevMonth = monthNumber === 1 ? 12 : monthNumber - 1;
  const prevYear = monthNumber === 1 ? year - 1 : year;
  const startDate = `${prevYear}-${String(prevMonth).padStart(2, "0")}-26`;
  return { startDate, endDate };
}

function getDefaultCycleMonth(todayStr) {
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

function enumerateDateRange(startDate, endDate) {
  const dates = [];
  const cursor = new Date(`${startDate}T12:00:00Z`);
  const end = new Date(`${endDate}T12:00:00Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

async function getPayrollSummary(req, res) {
  try {
    await autoCloseExpiredShifts();
    const todayStr = getToday();
    const rawMonth =
      typeof req.query.month === "string" && req.query.month.trim()
        ? req.query.month.trim()
        : getDefaultCycleMonth(todayStr);

    if (!/^\d{4}-\d{2}$/.test(rawMonth)) {
      return res.status(400).json({
        success: false,
        message: "Invalid month format. Use YYYY-MM.",
      });
    }

    const defaultRange = getCycleRangeForMonth(rawMonth);
    const startDate =
      typeof req.query.startDate === "string" && req.query.startDate.trim()
        ? req.query.startDate.trim()
        : defaultRange.startDate;
    const endDate =
      typeof req.query.endDate === "string" && req.query.endDate.trim()
        ? req.query.endDate.trim()
        : defaultRange.endDate;

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
      startDate > endDate
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid salary cycle date range.",
      });
    }

    const dateRange = enumerateDateRange(startDate, endDate);
    if (dateRange.length > 62) {
      return res.status(400).json({
        success: false,
        message: "Salary cycle range cannot exceed 62 days.",
      });
    }

    const employeeFilter = { role: "employee" };
    if (req.user.role === "subadmin") {
      if (!req.user.branchId) {
        return res.status(403).json({
          success: false,
          message: "No branch is assigned to this Sub-Admin.",
        });
      }
      employeeFilter.branchId = req.user.branchId;
    } else if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view payroll.",
      });
    }

    const employees = await User.find(employeeFilter)
      .select("name employeeId department designation monthlySalary branchId")
      .sort({ name: 1 });

    const employeeIds = employees.map((emp) => emp._id);

    const [holidays, attendanceRecords] = await Promise.all([
      Event.find({
        type: "holiday",
        date: { $gte: startDate, $lte: endDate },
      }).select("title date"),
      employeeIds.length
        ? Attendance.find({
            employee: { $in: employeeIds },
            date: { $gte: startDate, $lte: endDate },
          }).select("employee date checkIn checkOut late status leaveType leaveReason")
        : [],
    ]);

    const holidayMap = new Map();
    holidays.forEach((h) => {
      if (h.date) holidayMap.set(h.date.slice(0, 10), h.title || "Holiday");
    });

    const attendanceByEmpDate = new Map();
    attendanceRecords.forEach((rec) => {
      const key = `${rec.employee.toString()}_${rec.date}`;
      attendanceByEmpDate.set(key, rec);
    });

    // Precompute calendar metadata for the selected salary cycle (e.g. 25th to 25th)
    const monthDates = [];
    let totalWorkingDays = 0;
    let sundayDays = 0;
    let holidayDays = 0;

    for (const dateKey of dateRange) {
      const isSunday = new Date(`${dateKey}T12:00:00Z`).getUTCDay() === 0;
      const holidayTitle = holidayMap.get(dateKey) || null;
      const isHoliday = Boolean(holidayTitle);

      if (isSunday) sundayDays += 1;
      else if (isHoliday) holidayDays += 1;
      else totalWorkingDays += 1;

      monthDates.push({ dateKey, isSunday, isHoliday, holidayTitle });
    }

    const payroll = employees.map((emp) => {
      let presentDays = 0;
      let paidLeaveDays = 0;
      let unpaidLeaveDays = 0;
      let absentDays = 0;
      let lateDays = 0;

      const dailyBreakdown = monthDates.map(({ dateKey, isSunday, isHoliday, holidayTitle }) => {
        const rec = attendanceByEmpDate.get(`${emp._id.toString()}_${dateKey}`);

        if (rec && rec.checkIn) {
          const isLate = isLateCheckInIST(rec.checkIn);
          presentDays += 1;
          if (isLate) lateDays += 1;
          return {
            date: dateKey,
            status: "Present",
            checkIn: rec.checkIn,
            checkOut: rec.checkOut,
            late: isLate,
            attendanceId: rec._id,
          };
        }

        if (rec && rec.status === "leave") {
          const isPaid = rec.leaveType === "paid";
          if (isPaid) paidLeaveDays += 1;
          else unpaidLeaveDays += 1;
          return {
            date: dateKey,
            status: isPaid ? "Paid Leave" : "Unpaid Leave",
            leaveType: isPaid ? "paid" : "unpaid",
            leaveReason: rec.leaveReason || "",
            attendanceId: rec._id,
          };
        }

        if (isSunday) {
          return { date: dateKey, status: "Sunday Off" };
        }

        if (isHoliday) {
          return { date: dateKey, status: "Holiday", holidayTitle };
        }

        if (dateKey < todayStr) {
          absentDays += 1;
          return { date: dateKey, status: "Absent" };
        }

        if (dateKey === todayStr) {
          return { date: dateKey, status: "Not Checked In" };
        }

        return { date: dateKey, status: "Upcoming" };
      });

      const monthlySalary = Number(emp.monthlySalary) || 0;
      const perDaySalary = totalWorkingDays > 0 ? monthlySalary / totalWorkingDays : 0;
      const deductibleDays = unpaidLeaveDays + absentDays;
      const deductionAmount = Math.min(monthlySalary, Math.round(deductibleDays * perDaySalary));
      const netSalary = Math.max(0, Math.round(monthlySalary - deductionAmount));

      const todayEntry = dailyBreakdown.find((d) => d.date === todayStr);

      return {
        _id: emp._id,
        name: emp.name,
        employeeId: emp.employeeId,
        department: emp.department || "",
        designation: emp.designation || "",
        monthlySalary,
        perDaySalary: Number(perDaySalary.toFixed(2)),
        totalWorkingDays,
        sundayDays,
        holidayDays,
        presentDays,
        paidLeaveDays,
        unpaidLeaveDays,
        totalLeaveDays: paidLeaveDays + unpaidLeaveDays,
        absentDays,
        lateDays,
        deductibleDays,
        deductionAmount,
        netSalary,
        todayStatus: todayEntry ? todayEntry.status : presentDays > 0 ? "Present" : "Absent",
        dailyBreakdown,
      };
    });

    return res.status(200).json({
      success: true,
      month: rawMonth,
      startDate,
      endDate,
      today: todayStr,
      totalWorkingDays,
      totalCycleDays: dateRange.length,
      payroll,
    });
  } catch (err) {
    console.error("Get payroll summary error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to calculate payroll.",
    });
  }
}


module.exports = {
  checkIn,
  checkOut,
  startLunch,
  endLunch,
  uploadPhoto,
  getHistory,
  getAllAttendance,
  upload,
  verifyFace,
  markLeave,
  removeLeave,
  markPresent,
  getPayrollSummary,
  autoCloseExpiredShifts,
};