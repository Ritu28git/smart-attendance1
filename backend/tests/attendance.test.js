// tests/attendance.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_for_tests';

const { app } = require('../server');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const { isWithinLocationWindowIST } = require('../controllers/locationController');
const { autoCloseExpiredShifts } = require('../controllers/attendanceController');

function createTempImage() {
  const imgPath = path.join(__dirname, 'temp-image.png');
  const base64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAusB9Y1b1RAAAAAASUVORK5CYII=';
  fs.writeFileSync(imgPath, Buffer.from(base64, 'base64'));
  return imgPath;
}

test('Smart Office Attendance Backend End-to-End', async (t) => {
  const mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 30000 },
  });
  process.env.MONGO_URI = mongod.getUri();
  await mongoose.connect(process.env.MONGO_URI);

  let adminToken;
  let employeeToken;
  let registeredEmployeeId;
  const descriptor = Array.from({ length: 128 }, (_, i) => Number(((i % 10) * 0.05 + 0.01).toFixed(4)));
  const adminCred = { email: 'admin_test@example.com', password: 'AdminPass123!' };
  const employeeCred = { email: 'emp_test@example.com', password: 'EmployeePass123!' };
  const employeeInfo = {
    name: 'Test Employee',
    employeeId: 'EMP001',
    email: employeeCred.email,
    password: employeeCred.password,
    department: 'Engineering',
    designation: 'Developer',
    faceDescriptor: descriptor,
  };

  t.after(async () => {
    if (mongoose.connection.readyState === 1) {
      await User.deleteMany({});
      await Attendance.deleteMany({});
      await mongoose.disconnect();
    }
    await mongod.stop();
    const imgPath = path.join(__dirname, 'temp-image.png');
    if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
  });

  const hashed = await bcrypt.hash(adminCred.password, 12);
  await User.create({
    name: 'Admin Test',
    employeeId: 'ADM001',
    email: adminCred.email,
    password: hashed,
    role: 'admin',
  });

  const adminLogin = await request(app).post('/api/auth/login').send({
    employeeId: 'ADM001',
    password: adminCred.password,
  });
  adminToken = adminLogin.body.token;
  assert.ok(adminToken);

  await t.test('Admin can register a new employee', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(employeeInfo);
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.employee.email, employeeCred.email);
    registeredEmployeeId = res.body.employee.id;
  });

  await t.test('Employee can login and receive token without faceDescriptor leak', async () => {
    const res = await request(app).post('/api/auth/login').send({
      employeeId: employeeInfo.employeeId,
      password: employeeCred.password,
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.faceDescriptor, undefined);
    employeeToken = res.body.token;
  });

  await t.test('Employee can verify face with valid descriptor', async () => {
    const res = await request(app)
      .post('/api/attendance/verify-face')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ faceDescriptor: descriptor });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.verified, true);
  });

  await t.test('Only Check-In and Lunch Break locations are stored/shown (never Check-Out)', async () => {
    assert.equal(isWithinLocationWindowIST(new Date('2026-12-05T09:59:00+05:30')), true);
    assert.equal(isWithinLocationWindowIST(new Date('2026-12-05T10:00:00+05:30')), true);
    assert.equal(isWithinLocationWindowIST(new Date('2026-12-05T18:59:00+05:30')), true);
    assert.equal(isWithinLocationWindowIST(new Date('2026-12-05T19:00:00+05:30')), false);
    assert.equal(isWithinLocationWindowIST(new Date('2026-12-05T19:01:00+05:30')), false);

    const inWindowNow = isWithinLocationWindowIST(new Date());
    const res = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${employeeToken}`)
      .set('x-bypass-sunday', 'true')
      .send({ consent: true, latitude: 12.34, longitude: 56.78, accuracy: 15 });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.attendance.checkIn);

    const lunchStartRes = await request(app)
      .post('/api/attendance/lunch/start')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ latitude: 22.71, longitude: 75.81, accuracy: 10 });
    assert.equal(lunchStartRes.statusCode, 200);

    const lunchEndRes = await request(app)
      .post('/api/attendance/lunch/end')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ latitude: 22.72, longitude: 75.82, accuracy: 10 });
    assert.equal(lunchEndRes.statusCode, 200);

    const checkOutRes = await request(app)
      .post('/api/attendance/check-out')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ latitude: 44.44, longitude: 55.55, accuracy: 5 });
    assert.equal(checkOutRes.statusCode, 200);

    const locRes = await request(app)
      .get('/api/attendance/admin/live-locations')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(locRes.statusCode, 200);
    if (inWindowNow) {
      assert.equal(res.body.attendance.location.latitude, 12.34);
      assert.equal(locRes.body.employees.length, 1);
      assert.equal(locRes.body.employees[0].checkInLocation.latitude, 12.34);
      assert.equal(locRes.body.employees[0].lastLocation.latitude, 12.34);
      assert.equal(locRes.body.employees[0].lunchStartLocation.latitude, 22.71);
      assert.equal(locRes.body.employees[0].lunchEndLocation.latitude, 22.72);

      const allRes = await request(app)
        .get('/api/attendance/admin')
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(allRes.statusCode, 200);
      assert.equal(allRes.body.records[0].location.latitude, 12.34);
      assert.equal(allRes.body.records[0].lunchStartLocation.latitude, 22.71);
      assert.equal(allRes.body.records[0].lunchEndLocation.latitude, 22.72);
    } else {
      assert.equal(locRes.body.outsideWindow, true);
      assert.equal(locRes.body.employees.length, 0);
    }
  });

  await t.test('Employee can upload attendance photo and store face hash', async () => {
    const imgPath = createTempImage();
    const res = await request(app)
      .post('/api/attendance/photo')
      .set('Authorization', `Bearer ${employeeToken}`)
      .attach('photo', imgPath);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
  });

  await t.test('Events endpoint supports CORS and JSON body', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Origin', 'http://localhost:5178')
      .send({ title: 'Republic Day', type: 'holiday', date: '2026-01-26' });
    assert.equal(createRes.statusCode, 201);
    assert.equal(createRes.headers['access-control-allow-origin'], '*');

    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${employeeToken}`)
      .set('Origin', 'http://localhost:5178');
    assert.equal(listRes.statusCode, 200);
    assert.ok(listRes.body.events.length >= 1);
  });

  await t.test('Admin can update salary, mark/remove leave, and fetch monthly payroll summary', async () => {
    const salRes = await request(app)
      .patch(`/api/employees/${registeredEmployeeId}/salary`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ monthlySalary: 30000 });
    assert.equal(salRes.statusCode, 200);
    assert.equal(salRes.body.employee.monthlySalary, 30000);

    // Verify 26-to-25 salary cycle (2027-02-26 to 2027-03-25 for month=2027-03)
    const paidRes = await request(app)
      .post('/api/attendance/admin/leave')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: registeredEmployeeId, date: '2027-02-26', leaveType: 'paid', leaveReason: 'Medical' });
    assert.equal(paidRes.statusCode, 200);
    assert.equal(paidRes.body.attendance.status, 'leave');
    assert.equal(paidRes.body.attendance.leaveType, 'paid');

    const unpaidRes = await request(app)
      .post('/api/attendance/admin/leave')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: registeredEmployeeId, date: '2027-03-02', leaveType: 'unpaid', leaveReason: 'Personal' });
    assert.equal(unpaidRes.statusCode, 200);
    assert.equal(unpaidRes.body.attendance.leaveType, 'unpaid');

    const payrollRes = await request(app)
      .get('/api/attendance/admin/payroll?month=2027-03')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(payrollRes.statusCode, 200);
    assert.equal(payrollRes.body.startDate, '2027-02-26');
    assert.equal(payrollRes.body.endDate, '2027-03-25');
    assert.equal(payrollRes.body.totalCycleDays, 28);
    assert.equal(payrollRes.body.payroll.length, 1);
    const empPay = payrollRes.body.payroll[0];
    assert.equal(empPay.monthlySalary, 30000);
    assert.equal(empPay.paidLeaveDays, 1);
    assert.equal(empPay.unpaidLeaveDays, 1);
    assert.ok(empPay.deductionAmount > 0);
    assert.equal(empPay.netSalary, 30000 - empPay.deductionAmount);

    const delRes = await request(app)
      .delete(`/api/attendance/admin/leave/${unpaidRes.body.attendance._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(delRes.statusCode, 200);

    const presentRes = await request(app)
      .post('/api/attendance/admin/present')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: registeredEmployeeId, date: '2027-03-03', checkInTime: '10:00', checkOutTime: '19:00' });
    assert.equal(presentRes.statusCode, 200);
    assert.equal(presentRes.body.attendance.status, 'checked-out');
    assert.ok(presentRes.body.attendance.checkIn);
    assert.ok(presentRes.body.attendance.checkOut);
  });

  await t.test('Open shift is automatically checked out at 7:00 PM IST', async () => {
    const openRec = await Attendance.create({
      employee: registeredEmployeeId,
      date: '2026-12-01',
      checkIn: new Date('2026-12-01T10:05:00+05:30'),
      status: 'checked-in',
    });

    await autoCloseExpiredShifts(new Date('2026-12-01T19:01:00+05:30'), registeredEmployeeId);

    const updated = await Attendance.findById(openRec._id);
    assert.equal(updated.status, 'checked-out');
    assert.equal(updated.checkOut.toISOString(), new Date('2026-12-01T19:00:00+05:30').toISOString());
  });

  await t.test('Late grace period is 10:15 AM IST (10:15 on-time, 10:16 late)', async () => {
    const onTimeRes = await request(app)
      .post('/api/attendance/admin/present')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: registeredEmployeeId, date: '2027-03-04', checkInTime: '10:15', checkOutTime: '19:00' });
    assert.equal(onTimeRes.statusCode, 200);
    assert.equal(onTimeRes.body.attendance.late, false);

    const lateRes = await request(app)
      .post('/api/attendance/admin/present')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: registeredEmployeeId, date: '2027-03-05', checkInTime: '10:16', checkOutTime: '19:00' });
    assert.equal(lateRes.statusCode, 200);
    assert.equal(lateRes.body.attendance.late, true);

    const payrollRes = await request(app)
      .get('/api/attendance/admin/payroll?month=2027-03')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(payrollRes.statusCode, 200);
    const empPay = payrollRes.body.payroll[0];
    const dayOnTime = empPay.dailyBreakdown.find((d) => d.date === '2027-03-04');
    const dayLate = empPay.dailyBreakdown.find((d) => d.date === '2027-03-05');
    assert.equal(dayOnTime?.late, false);
    assert.equal(dayLate?.late, true);
  });

  await t.test('Super Admin can create another admin, update own Admin ID & password, and remove other admin', async () => {
    const statusRes = await request(app).get('/api/auth/setup-status');
    assert.equal(statusRes.statusCode, 200);
    assert.equal(statusRes.body.needsAdminSetup, false);

    const dbInfoRes = await request(app)
      .get('/api/auth/db-info')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dbInfoRes.statusCode, 200);
    assert.equal(dbInfoRes.body.success, true);

    const createRes = await request(app)
      .post('/api/auth/admins')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Second Admin',
        employeeId: 'ADM002',
        email: 'admin2_test@example.com',
        password: 'NewPass123',
      });
    assert.equal(createRes.statusCode, 201);
    assert.equal(createRes.body.admin.employeeId, 'ADM002');
    const secondAdminId = createRes.body.admin._id;

    const updateRes = await request(app)
      .put('/api/auth/admin/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        currentPassword: adminCred.password,
        name: 'Updated Admin',
        employeeId: 'ADM_NEW',
        email: adminCred.email,
        newPassword: 'UpdatedPass99',
      });
    assert.equal(updateRes.statusCode, 200);
    assert.equal(updateRes.body.user.employeeId, 'ADM_NEW');

    const reloginRes = await request(app)
      .post('/api/auth/login')
      .send({ employeeId: 'ADM_NEW', password: 'UpdatedPass99' });
    assert.equal(reloginRes.statusCode, 200);
    assert.ok(reloginRes.body.token);

    const delRes = await request(app)
      .delete(`/api/auth/admins/${secondAdminId}`)
      .set('Authorization', `Bearer ${reloginRes.body.token}`);
    assert.equal(delRes.statusCode, 200);
  });
});
