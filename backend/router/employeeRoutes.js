
const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Attendance = require("../models/Attendance");

const {
  authenticate,
  branchManagerOnly,
} = require("../middleware/authMiddleware");

const router = express.Router();


// ==================== GET EMPLOYEES ====================

router.get("/", authenticate, branchManagerOnly, async (req, res) => {
  try {
    const filter = {
      role: "employee",
    };

    // Sub-Admin can only see employees of their assigned branch
    if (req.user.role === "subadmin") {
      filter.branchId = req.user.branchId;
    }

    const employees = await User.find(filter)
      .select("name employeeId email department designation monthlySalary isActive branchId")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: employees.length,
      employees,
    });
  } catch (error) {
    console.error("Fetch employees error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch employees",
    });
  }
});


// ==================== UPDATE EMPLOYEE ====================

router.put("/:id", authenticate, branchManagerOnly, async (req, res) => {
  try {
    const {
      name,
      employeeId,
      email,
      department,
      designation,
      monthlySalary,
    } = req.body || {};

    if (
      typeof name !== "string" || !name.trim() ||
      typeof employeeId !== "string" || !employeeId.trim() ||
      typeof email !== "string" || !email.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, Employee ID and email are required.",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee ID.",
      });
    }

    const filter = {
      _id: req.params.id,
      role: "employee",
    };

    // Sub-Admin can only update employees in their own branch
    if (req.user.role === "subadmin") {
      filter.branchId = req.user.branchId;
    }

    const employee = await User.findOne(filter);

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found in your assigned branch.",
      });
    }

    const normalizedEmployeeId = employeeId.trim();
    const normalizedEmail = email.trim().toLowerCase();

    const duplicate = await User.findOne({
      _id: { $ne: employee._id },
      $or: [
        { employeeId: normalizedEmployeeId },
        { email: normalizedEmail },
      ],
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "This Employee ID or email is already in use.",
      });
    }

    employee.name = name.trim();
    employee.employeeId = normalizedEmployeeId;
    employee.email = normalizedEmail;
    employee.department =
      typeof department === "string" ? department.trim() : "";
    employee.designation =
      typeof designation === "string" ? designation.trim() : "";

    if (monthlySalary !== undefined && monthlySalary !== "") {
      const parsedSalary = Number(monthlySalary);
      if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
        return res.status(400).json({
          success: false,
          message: "Monthly salary must be a valid non-negative number.",
        });
      }
      employee.monthlySalary = parsedSalary;
    }

    await employee.save();

    res.status(200).json({
      success: true,
      message: "Employee details updated successfully.",
      employee: {
        _id: employee._id,
        name: employee.name,
        employeeId: employee.employeeId,
        email: employee.email,
        department: employee.department,
        designation: employee.designation,
        monthlySalary: employee.monthlySalary || 0,
        branchId: employee.branchId,
      },
    });
  } catch (error) {
    console.error("Update employee error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update employee details.",
    });
  }
});


// ==================== UPDATE EMPLOYEE SALARY ====================

router.patch("/:id/salary", authenticate, branchManagerOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee ID.",
      });
    }

    const parsedSalary = Number(req.body?.monthlySalary);
    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
      return res.status(400).json({
        success: false,
        message: "Monthly salary must be a valid non-negative number.",
      });
    }

    const filter = {
      _id: req.params.id,
      role: "employee",
    };

    if (req.user.role === "subadmin") {
      filter.branchId = req.user.branchId;
    }

    const employee = await User.findOneAndUpdate(
      filter,
      { $set: { monthlySalary: parsedSalary } },
      { new: true }
    ).select("name employeeId email department designation monthlySalary branchId");

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found in your assigned branch.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Monthly salary updated successfully.",
      employee,
    });
  } catch (error) {
    console.error("Update salary error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update employee salary.",
    });
  }
});


// ==================== DELETE EMPLOYEE ====================

router.delete("/:id", authenticate, branchManagerOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee ID.",
      });
    }

    const filter = {
      _id: req.params.id,
      role: "employee",
    };

    // Sub-Admin can only delete employees in their own branch
    if (req.user.role === "subadmin") {
      filter.branchId = req.user.branchId;
    }

    const employee = await User.findOneAndDelete(filter);

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found in your assigned branch.",
      });
    }

    // Clean up attendance records of deleted employee
    await Attendance.deleteMany({ employee: employee._id });

    res.status(200).json({
      success: true,
      message: "Employee removed successfully.",
    });
  } catch (error) {
    console.error("Delete employee error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove employee.",
    });
  }
});

module.exports = router;
