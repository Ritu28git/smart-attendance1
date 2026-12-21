
const Attendance = require("../models/Attendance");
const User = require("../models/User");

function getISTParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const values = {};
  for (const part of parts) {
    values[part.type] = part.value;
  }
  const hour = Number(values.hour) % 24;
  const minute = Number(values.minute);
  return {
    dateStr: `${values.year}-${values.month}-${values.day}`,
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
  };
}

// Location tracking & visibility window: active whenever checked in today, turns off at 7:00 PM (1140) IST
function isWithinLocationWindowIST(date = new Date()) {
  const { totalMinutes } = getISTParts(date);
  return totalMinutes < 1140;
}

// Employee ki live location update karna
async function updateMyLocation(req, res) {
  try {
    if (!isWithinLocationWindowIST()) {
      return res.status(200).json({
        success: true,
        skipped: true,
        outsideWindow: true,
        message: "Live location turns off after 7:00 PM IST.",
      });
    }

    const { latitude, longitude, accuracy } = req.body || {};

    if (
      typeof latitude !== "number" ||
      typeof longitude !== "number" ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid latitude and longitude required.",
      });
    }

    const now = new Date();
    const { dateStr: today } = getISTParts(now);

    const attendance = await Attendance.findOne({
      employee: req.user._id,
      date: today,
      checkIn: { $ne: null },
      checkOut: null,
    });

    if (!attendance) {
      return res.status(200).json({
        success: true,
        skipped: true,
        message: "Location tracking is inactive after check-out or before check-in.",
      });
    }

    attendance.location = { latitude, longitude };
    await attendance.save();

    await User.findByIdAndUpdate(req.user._id, {
      $set: {
        lastLocation: {
          latitude,
          longitude,
          accuracy:
            typeof accuracy === "number" && Number.isFinite(accuracy)
              ? accuracy
              : null,
          updatedAt: now,
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Location updated successfully.",
    });
  } catch (err) {
    console.error("Update location error:", err);

    return res.status(500).json({
      success: false,
      message: "Failed to update location.",
    });
  }
}


// Admin / Sub-Admin ke liye live employee locations (visible anytime after attendance until 7:00 PM IST)
async function getLiveEmployeeLocations(req, res) {
  try {
    if (!isWithinLocationWindowIST()) {
      return res.status(200).json({
        success: true,
        outsideWindow: true,
        message: "Live location turns off after 7:00 PM IST.",
        count: 0,
        employees: [],
        locations: [],
      });
    }

    const { dateStr: today } = getISTParts(new Date());

    // Super Admin: all branches
    // Sub-Admin: only assigned branch
    const employeeFilter = {
      role: "employee",
    };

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
        message: "You are not authorized to view employee locations.",
      });
    }

    // Today's latest live location per employee (never Check-Out)
    const usersWithLocation = await User.find({
      ...employeeFilter,
      "lastLocation.latitude": { $exists: true, $ne: null },
    }).select(
      "name employeeId department designation lastLocation branchId"
    );

    const employeeMap = new Map();

    usersWithLocation.forEach((emp) => {
      const location = emp.lastLocation;
      const updatedToday =
        location?.updatedAt &&
        getISTParts(new Date(location.updatedAt)).dateStr === today &&
        isWithinLocationWindowIST(new Date(location.updatedAt));

      if (
        location &&
        updatedToday &&
        Number.isFinite(location.latitude) &&
        Number.isFinite(location.longitude)
      ) {
        employeeMap.set(emp._id.toString(), {
          _id: emp._id,
          name: emp.name,
          employeeId: emp.employeeId,
          department: emp.department || "",
          designation: emp.designation || "",
          branchId: emp.branchId || null,
          lastLocation: location,
          status: "working",
        });
      }
    });

    const branchEmployees = await User.find(employeeFilter).select("_id");
    const branchEmployeeIds = branchEmployees.map((emp) => emp._id);

    const todayAttendances = branchEmployeeIds.length
      ? await Attendance.find({
          date: today,
          employee: { $in: branchEmployeeIds },
          checkIn: { $ne: null },
        })
          .populate(
            "employee",
            "name employeeId department designation branchId"
          )
          .sort({ checkIn: -1 })
      : [];

    const toCoord = (loc, timestamp) =>
      loc &&
      Number.isFinite(loc.latitude) &&
      Number.isFinite(loc.longitude) &&
      timestamp &&
      isWithinLocationWindowIST(new Date(timestamp))
        ? {
            latitude: loc.latitude,
            longitude: loc.longitude,
            accuracy: null,
            updatedAt: timestamp,
          }
        : null;

    todayAttendances.forEach((att) => {
      const emp = att.employee;
      if (!emp) return;

      const empIdStr = emp._id.toString();
      let existing = employeeMap.get(empIdStr);

      const candidates = [
        toCoord(att.lunchEndLocation, att.lunchEnd),
        toCoord(att.lunchStartLocation, att.lunchStart),
        toCoord(att.location, att.checkIn),
      ].filter(Boolean);

      const newestAttLoc = candidates.reduce((best, item) => {
        if (!best) return item;
        return new Date(item.updatedAt).getTime() > new Date(best.updatedAt).getTime()
          ? item
          : best;
      }, null);

      if (!existing && newestAttLoc) {
        existing = {
          _id: emp._id,
          name: emp.name,
          employeeId: emp.employeeId,
          department: emp.department || "",
          designation: emp.designation || "",
          branchId: emp.branchId || null,
          lastLocation: newestAttLoc,
          status: "working",
        };
        employeeMap.set(empIdStr, existing);
      }

      if (!existing) return;

      if (newestAttLoc) {
        const userTime = existing.lastLocation?.updatedAt
          ? new Date(existing.lastLocation.updatedAt).getTime()
          : 0;
        const attTime = new Date(newestAttLoc.updatedAt).getTime();
        if (attTime > userTime) {
          existing.lastLocation = newestAttLoc;
        }
      }

      existing.status = att.checkOut
        ? "checked-out"
        : att.lunchStart && !att.lunchEnd
        ? "on-lunch"
        : "working";
    });

    const employees = Array.from(employeeMap.values());

    return res.status(200).json({
      success: true,
      count: employees.length,
      employees,
      locations: employees,
    });
  } catch (err) {
    console.error("Get live locations error:", err);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch live locations.",
    });
  }
}

module.exports = {
  updateMyLocation,
  getLiveEmployeeLocations,
  isWithinLocationWindowIST,
  getISTParts,
};
