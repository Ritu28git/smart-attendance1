require("dotenv").config();

const dns = require("dns");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");
const readline = require("readline");

try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // Ignore if not supported in runtime
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

async function createNewAdminFlow() {
  const name = (await ask("Admin name: ")).trim();
  const employeeId = (await ask("Admin ID: ")).trim();
  const email = (await ask("Admin email: ")).trim().toLowerCase();
  const password = await ask("Admin password (6+ characters): ");

  if (!name || !employeeId || !email || password.length < 6 || password.length > 128) {
    console.log("Invalid details. Password must be between 6 and 128 characters.");
    return;
  }

  const existingUser = await User.findOne({
    $or: [{ employeeId }, { email }],
  });

  if (existingUser) {
    console.log("This Employee ID or email is already in use.");
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  await User.create({
    name,
    employeeId,
    email,
    password: hashedPassword,
    role: "admin",
    isActive: true,
  });

  console.log(`Admin account "${employeeId}" created successfully!`);
}

async function updateExistingAdminFlow(admins) {
  let admin;
  if (admins.length === 1) {
    admin = await User.findById(admins[0]._id);
    console.log(`\nUpdating existing Admin: ${admin.employeeId} (${admin.name})`);
  } else {
    const selection = (
      await ask(`Enter existing Admin number or ID to update (default: ${admins[0].employeeId}): `)
    ).trim();

    if (!selection) {
      admin = await User.findById(admins[0]._id);
    } else if (/^\d+$/.test(selection) && admins[Number(selection) - 1]) {
      admin = await User.findById(admins[Number(selection) - 1]._id);
    } else {
      admin = await User.findOne({ employeeId: selection, role: "admin" });
    }
  }

  if (!admin) {
    console.log("No matching admin account found.");
    return;
  }

  const newName = (await ask(`New name (press Enter to keep "${admin.name}"): `)).trim();
  const newEmployeeId = (
    await ask(`New Admin ID (press Enter to keep "${admin.employeeId}"): `)
  ).trim();
  const newEmail = (
    await ask(`New email (press Enter to keep "${admin.email}"): `)
  )
    .trim()
    .toLowerCase();
  const newPassword = await ask("New password (6+ chars, or press Enter to keep current): ");

  if (newPassword && (newPassword.length < 6 || newPassword.length > 128)) {
    console.log("Password must be between 6 and 128 characters.");
    return;
  }

  const finalId = newEmployeeId || admin.employeeId;
  const finalEmail = newEmail || admin.email;

  const duplicate = await User.findOne({
    _id: { $ne: admin._id },
    $or: [{ employeeId: finalId }, { email: finalEmail }],
  });

  if (duplicate) {
    console.log("This Admin ID or email is already in use by another account.");
    return;
  }

  admin.name = newName || admin.name;
  admin.employeeId = finalId;
  admin.email = finalEmail;
  if (newPassword) {
    admin.password = await bcrypt.hash(newPassword, 12);
  }

  await admin.save();
  console.log(`Admin "${admin.employeeId}" updated successfully!`);
}

async function manageAdmin() {
  try {
    if (!process.env.MONGO_URI) {
      console.log("MONGO_URI is missing in backend/.env");
      return;
    }

    await mongoose.connect(process.env.MONGO_URI);

    const admins = await User.find({ role: "admin" })
      .select("name employeeId email")
      .sort({ createdAt: 1 });

    if (admins.length === 0) {
      console.log("No admin found yet. Creating initial admin account...");
      await createNewAdminFlow();
      return;
    }

    console.log("\nExisting Admin account(s):");
    admins.forEach((a, idx) => {
      console.log(`  ${idx + 1}. ${a.employeeId} (${a.name} - ${a.email})`);
    });

    console.log("\nChoose an option:");
    console.log("  1) Update existing Admin ID / password");
    console.log("  2) Create another Admin ID");
    console.log("  3) Exit");

    const choice = (await ask("Enter choice (1/2/3): ")).trim();
    if (choice === "1") {
      await updateExistingAdminFlow(admins);
    } else if (choice === "2") {
      await createNewAdminFlow();
    } else {
      console.log("Exited without changes.");
    }
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await mongoose.disconnect();
    rl.close();
  }
}

manageAdmin();
