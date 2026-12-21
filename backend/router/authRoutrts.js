
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Branch = require("../models/Branch");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

const {
  authenticate,
  adminOnly,
  superAdminOnly,
  branchManagerOnly,
} = require("../middleware/authMiddleware");

const router = express.Router();


// ==================== LOGIN ====================

router.post("/login", async (req, res) => {
  try {
    const { employeeId, password } = req.body || {};

    if (
      typeof employeeId !== "string" ||
      !employeeId.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Employee ID and password are required",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "JWT_SECRET is missing in environment variables",
      });
    }

    const user = await User.findOne({
      employeeId: employeeId.trim(),
    }).select("+password");

    if (!user || !user.isActive || !user.password) {
      return res.status(401).json({
        success: false,
        message: "Invalid Employee ID or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid Employee ID or password",
      });
    }

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: user.role,
        branchId: user.branchId || null,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        employeeId: user.employeeId,
        email: user.email,
        role: user.role,
        branchId: user.branchId || null,
      },
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed due to a server error",
    });
  }
});


// ==================== FORGOT PASSWORD ====================

router.post("/forgot-password", async (req, res) => {
  const genericMessage =
    "If an account exists for this email, a password reset link will be sent.";

  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Registered email is required",
      });
    }

    if (
      !process.env.FRONTEND_URL ||
      !process.env.SMTP_HOST ||
      !process.env.SMTP_PORT ||
      !process.env.SMTP_USER ||
      !process.env.SMTP_PASS ||
      !process.env.MAIL_FROM
    ) {
      return res.status(500).json({
        success: false,
        message: "Email service configuration is incomplete",
      });
    }

    const user = await User.findOne({
      email,
      isActive: true,
    });

    if (!user) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    user.passwordResetToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.passwordResetExpires = new Date(
      Date.now() + 15 * 60 * 1000
    );

    await user.save();

    const frontendUrl = process.env.FRONTEND_URL.replace(/\/+$/, "");
    const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;

    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: process.env.MAIL_FROM,
        to: user.email,
        subject: "Smart Attendance - Reset Your Password",
        text:
          `Hello ${user.name},\n\n` +
          `Click the link below to reset your password:\n${resetUrl}\n\n` +
          `This link expires in 15 minutes. If you did not request this, ignore this email.`,
      });
    } catch (emailError) {
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save();

      console.error("RESET EMAIL ERROR:", emailError.message);

      return res.status(500).json({
        success: false,
        message: "Email could not be sent. Please try again later.",
      });
    }

    return res.status(200).json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    console.error("FORGOT PASSWORD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process password reset request",
    });
  }
});


// ==================== RESET PASSWORD ====================

router.post("/reset-password/:token", async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body || {};

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset link",
      });
    }

    if (typeof password !== "string" || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    if (password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Password must not exceed 128 characters",
      });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
      isActive: true,
    }).select("+passwordResetToken +passwordResetExpires");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset link. Please request a new one.",
      });
    }

    user.password = await bcrypt.hash(password, 12);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successful. Please log in with your new password.",
    });
  } catch (error) {
    console.error("RESET PASSWORD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reset password",
    });
  }
});


// ==================== INITIAL ADMIN SETUP ====================

router.get("/setup-status", async (req, res) => {
  try {
    const adminExists = Boolean(await User.exists({ role: "admin" }));
    return res.status(200).json({
      success: true,
      needsAdminSetup: !adminExists,
    });
  } catch (error) {
    console.error("SETUP STATUS ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to check admin setup status",
    });
  }
});

router.post("/setup-admin", async (req, res) => {
  try {
    const setupSecret = process.env.ADMIN_SETUP_SECRET;
    const providedSecret = req.get("x-admin-setup-secret");

    if (!setupSecret) {
      return res.status(500).json({
        success: false,
        message: "ADMIN_SETUP_SECRET is missing in environment variables",
      });
    }

    if (!providedSecret || providedSecret !== setupSecret) {
      return res.status(403).json({
        success: false,
        message: "Invalid setup secret",
      });
    }

    const { name, employeeId, email, password } = req.body || {};

    if (
      typeof name !== "string" || !name.trim() ||
      typeof employeeId !== "string" || !employeeId.trim() ||
      typeof email !== "string" || !email.trim() ||
      typeof password !== "string" || password.length < 6 || password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter name, admin ID, email, and a password of at least 6 characters",
      });
    }

    const normalizedId = employeeId.trim();
    const normalizedEmail = email.trim().toLowerCase();

    const adminExists = await User.exists({ role: "admin" });

    if (adminExists) {
      return res.status(403).json({
        success: false,
        message: "An Admin already exists. Setup is disabled",
      });
    }

    const existingUser = await User.findOne({
      $or: [
        { employeeId: normalizedId },
        { email: normalizedEmail },
      ],
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Employee ID or email already exists",
      });
    }

    const admin = await User.create({
      name: name.trim(),
      employeeId: normalizedId,
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      role: "admin",
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Initial Admin created successfully",
      user: {
        id: admin._id,
        name: admin.name,
        employeeId: admin.employeeId,
        role: admin.role,
      },
    });
  } catch (error) {
    console.error("ADMIN SETUP ERROR:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Employee ID or email already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Admin setup failed",
    });
  }
});


// ==================== ADMIN SELF-MANAGEMENT ====================

router.get("/db-info", authenticate, superAdminOnly, async (req, res) => {
  return res.status(200).json({
    success: true,
    databaseName: mongoose.connection?.name || "Unknown",
    host: mongoose.connection?.host || "Unknown",
    readyState: mongoose.connection?.readyState ?? 0,
  });
});

router.get("/admins", authenticate, superAdminOnly, async (req, res) => {
  try {
    const admins = await User.find({ role: "admin" })
      .select("name employeeId email isActive createdAt")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      admins,
    });
  } catch (error) {
    console.error("FETCH ADMINS ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load admin accounts",
    });
  }
});

router.post("/admins", authenticate, superAdminOnly, async (req, res) => {
  try {
    const { name, employeeId, email, password } = req.body || {};

    if (
      typeof name !== "string" || !name.trim() ||
      typeof employeeId !== "string" || !employeeId.trim() ||
      typeof email !== "string" || !email.trim() ||
      typeof password !== "string" || password.length < 6 || password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, Admin ID, email, and password (minimum 6 characters) are required",
      });
    }

    const normalizedId = employeeId.trim();
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      $or: [
        { employeeId: normalizedId },
        { email: normalizedEmail },
      ],
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Admin ID or email already exists",
      });
    }

    const admin = await User.create({
      name: name.trim(),
      employeeId: normalizedId,
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      role: "admin",
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "New admin account created successfully",
      admin: {
        _id: admin._id,
        name: admin.name,
        employeeId: admin.employeeId,
        email: admin.email,
        role: admin.role,
        isActive: admin.isActive,
        createdAt: admin.createdAt,
      },
    });
  } catch (error) {
    console.error("CREATE ADMIN ERROR:", error);
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Admin ID or email already exists",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Failed to create admin account",
    });
  }
});

router.put("/admin/profile", authenticate, branchManagerOnly, async (req, res) => {
  try {
    const {
      currentPassword,
      name,
      employeeId,
      email,
      newPassword,
    } = req.body || {};

    if (typeof currentPassword !== "string" || !currentPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password is required to update account details",
      });
    }

    if (
      typeof name !== "string" || !name.trim() ||
      typeof employeeId !== "string" || !employeeId.trim() ||
      typeof email !== "string" || !email.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, Admin ID, and email are required",
      });
    }

    if (newPassword !== undefined && newPassword !== "") {
      if (typeof newPassword !== "string" || newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          success: false,
          message: "New password must be between 6 and 128 characters",
        });
      }
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user || !user.password) {
      return res.status(404).json({
        success: false,
        message: "Account not found",
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    const normalizedId = employeeId.trim();
    const normalizedEmail = email.trim().toLowerCase();

    const duplicate = await User.findOne({
      _id: { $ne: user._id },
      $or: [
        { employeeId: normalizedId },
        { email: normalizedEmail },
      ],
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "This ID or email is already in use by another account",
      });
    }

    user.name = name.trim();
    user.employeeId = normalizedId;
    user.email = normalizedEmail;
    if (newPassword) {
      user.password = await bcrypt.hash(newPassword, 12);
    }

    await user.save();

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: user.role,
        branchId: user.branchId || null,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return res.status(200).json({
      success: true,
      message: "Admin ID and credentials updated successfully",
      token,
      user: {
        id: user._id,
        name: user.name,
        employeeId: user.employeeId,
        email: user.email,
        role: user.role,
        branchId: user.branchId || null,
      },
    });
  } catch (error) {
    console.error("ADMIN PROFILE UPDATE ERROR:", error);
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This ID or email is already in use",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Failed to update admin credentials",
    });
  }
});

router.delete("/admins/:id", authenticate, superAdminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid admin ID",
      });
    }

    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your currently logged-in admin account",
      });
    }

    const target = await User.findOne({ _id: req.params.id, role: "admin" });
    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Admin account not found",
      });
    }

    const totalAdmins = await User.countDocuments({ role: "admin", isActive: true });
    if (totalAdmins <= 1) {
      return res.status(400).json({
        success: false,
        message: "At least one active admin account must remain",
      });
    }

    await User.deleteOne({ _id: target._id });

    return res.status(200).json({
      success: true,
      message: `Admin account "${target.employeeId}" removed`,
    });
  } catch (error) {
    console.error("DELETE ADMIN ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to remove admin account",
    });
  }
});


// ==================== BRANCH-BASED EMPLOYEE REGISTRATION ====================

router.post("/register", authenticate, branchManagerOnly, async (req, res) => {
  try {
    const {
      name,
      employeeId,
      email,
      password,
      department,
      designation,
      monthlySalary,
      faceDescriptor,
      branchId: requestedBranchId,
    } = req.body || {};

    if (
      typeof name !== "string" || !name.trim() ||
      typeof employeeId !== "string" || !employeeId.trim() ||
      typeof email !== "string" || !email.trim() ||
      typeof password !== "string" || password.length < 6
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, Employee ID, email and password (minimum 6 characters) are required",
      });
    }

    // Sub-Admin can only register employees in their own branch.
    // Super Admin can select a branch.
    const assignedBranchId =
      req.user.role === "subadmin"
        ? req.user.branchId
        : requestedBranchId || null;

    if (req.user.role === "subadmin" && !assignedBranchId) {
      return res.status(403).json({
        success: false,
        message: "No branch assigned to this Sub-Admin",
      });
    }

    if (assignedBranchId) {
      const branch = await Branch.findOne({
        _id: assignedBranchId,
        isActive: true,
      });

      if (!branch) {
        return res.status(400).json({
          success: false,
          message: "Selected branch not found or inactive",
        });
      }
    }

    const hasValidDescriptor =
      Array.isArray(faceDescriptor) &&
      faceDescriptor.length === 128 &&
      faceDescriptor.every((n) => Number.isFinite(n));

    const normalizedEmployeeId = employeeId.trim();
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({
      $or: [
        { employeeId: normalizedEmployeeId },
        { email: normalizedEmail },
      ],
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Employee ID or email already exists",
      });
    }

    const parsedSalary =
      monthlySalary !== undefined && monthlySalary !== ""
        ? Number(monthlySalary)
        : 0;

    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
      return res.status(400).json({
        success: false,
        message: "Monthly salary must be a valid non-negative number",
      });
    }

    const employee = await User.create({
      name: name.trim(),
      employeeId: normalizedEmployeeId,
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      department:
        typeof department === "string" ? department.trim() : "",
      designation:
        typeof designation === "string" ? designation.trim() : "",
      monthlySalary: parsedSalary,
      faceDescriptor: hasValidDescriptor ? faceDescriptor : undefined,
      faceEnrolledAt: hasValidDescriptor ? new Date() : null,
      role: "employee",
      branchId: assignedBranchId,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Employee registered successfully",
      employee: {
        id: employee._id,
        name: employee.name,
        employeeId: employee.employeeId,
        role: employee.role,
        email: employee.email,
        monthlySalary: employee.monthlySalary,
        branchId: employee.branchId,
      },
    });
  } catch (error) {
    console.error("REGISTRATION ERROR:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Employee ID or email already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Employee registration failed",
    });
  }
});


module.exports = router;
