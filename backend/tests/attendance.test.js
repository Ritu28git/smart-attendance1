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

function createTempImage() {
  const imgPath = path.join(__dirname, 'temp-image.png');
  const base64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAusB9Y1b1RAAAAAASUVORK5CYII=';
  fs.writeFileSync(imgPath, Buffer.from(base64, 'base64'));
  return imgPath;
}

test('Smart Office Attendance Backend End-to-End', async (t) => {
  const mongod = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongod.getUri();
  await mongoose.connect(process.env.MONGO_URI);

  let adminToken;
  let employeeToken;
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

  await t.test('Employee can check-in with location consent and update live location', async () => {
    const res = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${employeeToken}`)
      .set('x-bypass-sunday', 'true')
      .send({ consent: true, latitude: 12.34, longitude: 56.78, accuracy: 15 });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.attendance.location.latitude, 12.34);
    assert.equal(res.body.attendance.location.longitude, 56.78);

    const locRes = await request(app)
      .get('/api/attendance/admin/live-locations')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(locRes.statusCode, 200);
    assert.equal(locRes.body.employees.length, 1);
    assert.equal(locRes.body.employees[0].lastLocation.latitude, 12.34);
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
});
