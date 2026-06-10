import express from "express";
import cors from "cors";
import crypto from "crypto";
import { openDb, initDb, run, all, get } from "./db.js";
import { hashPassword, verifyPassword } from "./password-utils.js";

const app = express();
const PORT = process.env.PORT || 4000;

process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
});

function generateUUID() {
  try {
    return crypto.randomUUID();
  } catch {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }
}

app.use(cors());
app.use(express.json());

function getRequestUserRole(req) {
    const roleHeader = req.headers["x-user-role"];
    let role = roleHeader ? String(roleHeader).toLowerCase().trim() : "";

    // Map display roles to backend roles if sent from frontend
    if (role === "administrator") role = "admin";

    console.log(`[AUTH] Header "x-user-role": ${roleHeader}`);
    console.log(`[AUTH] Parsed role: ${role}`);

    return role;
}

function getRequestUserId(req) {
  return String(req.headers["x-user-id"] ?? "");
}

function normalizeSemester(value) {
  if (typeof value !== "string") return value;
  const normalized = value.trim().toLowerCase();
  if (normalized === "1" || normalized === "1st semester" || normalized === "1st sem" || normalized === "first semester") {
    return "1st Semester";
  }
  if (normalized === "2" || normalized === "2nd semester" || normalized === "2nd sem" || normalized === "second semester") {
    return "2nd Semester";
  }
  if (normalized === "summer") {
    return "Summer";
  }
  return value.trim();
}

async function findFacultyByNameOrUsername(db, instructor) {
  if (!instructor) return null;
  const normalized = String(instructor).trim().toLowerCase();
  return await get(
    db,
    "SELECT * FROM users WHERE role = 'faculty' AND status = 'active' AND (LOWER(name) = ? OR LOWER(username) = ?)",
    [normalized, normalized],
  );
}

async function findFacultyById(db, facultyId) {
  if (!facultyId) return null;
  return await get(
    db,
    "SELECT * FROM users WHERE id = ? AND role = 'faculty' AND status = 'active'",
    [facultyId],
  );
}

async function ensureFacultyAssignment(db, subjectId, facultyId, instructor, assignedBy) {
  let faculty = null;
  if (facultyId) {
    faculty = await findFacultyById(db, facultyId);
  }
  if (!faculty && instructor) {
    faculty = await findFacultyByNameOrUsername(db, instructor);
  }

  if (!faculty) {
    await run(db, "DELETE FROM faculty_assignments WHERE subject_id = ?", [subjectId]);
    await run(db, "UPDATE subjects SET instructor = 'Faculty', faculty_id = NULL WHERE id = ?", [subjectId]);
    return;
  }

  const existing = await get(db, "SELECT * FROM faculty_assignments WHERE subject_id = ?", [subjectId]);
  const assignedDate = new Date().toISOString();
  if (existing) {
    await run(
      db,
      `UPDATE faculty_assignments SET faculty_id = ?, section_id = ?, assigned_by = ?, assigned_date = ? WHERE subject_id = ?`,
      [faculty.id, null, assignedBy ?? existing.assigned_by, assignedDate, subjectId],
    );
  } else {
    await run(
      db,
      `INSERT INTO faculty_assignments (id, faculty_id, subject_id, section_id, assigned_by, assigned_date) VALUES (?, ?, ?, ?, ?, ?)`,
      [generateUUID(), faculty.id, subjectId, null, assignedBy || "registrar", assignedDate],
    );
  }

  await run(db, "UPDATE subjects SET instructor = ?, faculty_id = ? WHERE id = ?", [faculty.name, faculty.id, subjectId]);
}

async function verifyStoredPassword(password, passwordHash, legacyPassword) {
  if (passwordHash) {
    return verifyPassword(password, passwordHash);
  }
  return legacyPassword === password;
}

async function findStudentByHeaderId(db, req) {
  const userId = getRequestUserId(req);
  if (!userId) return null;

  return await get(
    db,
    "SELECT * FROM students WHERE id = ? OR studentId = ?",
    [userId, userId]
  );
}

function requireAdminRole(req, res) {
  const role = getRequestUserRole(req);
  if (role !== "admin" && role !== "registrar") {
    res.status(403).json({ error: "Admin or Registrar role required for this action." });
    return false;
  }
  return true;
}

function requireRegistrarOrAdminRole(req, res) {
  const role = getRequestUserRole(req);
  if (role !== "registrar" && role !== "admin") {
    res.status(403).json({ error: "Registrar or admin role required for this action." });
    return false;
  }
  return true;
}

function requireFacultyRole(req, res) {
  if (getRequestUserRole(req) !== "faculty") {
    res.status(403).json({ error: "Faculty role required for this action." });
    return false;
  }
  return true;
}

function requireFacultyOrRegistrarRole(req, res) {
  const role = getRequestUserRole(req);
  if (role !== "faculty" && role !== "registrar" && role !== "admin") {
    res.status(403).json({ error: "Faculty or Registrar role required for this action." });
    return false;
  }
  return true;
}

async function verifyFacultyAssignment(req, subjectId) {
  const role = getRequestUserRole(req);
  if (role !== "faculty") {
    return true;
  }
  const facultyId = getRequestUserId(req);
  const assignment = await get(db, "SELECT id FROM faculty_assignments WHERE subject_id = ? AND faculty_id = ?", [subjectId, facultyId]);
  if (!assignment) {
    return false;
  }
  return true;
}

function calculateGradeAverage(rows) {
  if (!rows || rows.length === 0) return 0;
  return rows.reduce((sum, row) => sum + Number(row.score || 0), 0) / rows.length;
}

async function computeAndStoreFinalGrade(studentId, subjectId, facultyId) {
  const activities = await all(
    db,
    `SELECT score FROM activities WHERE student_id = ? AND subject_id = ?`,
    [studentId, subjectId],
  );
  const quizzes = await all(
    db,
    `SELECT score FROM quizzes WHERE student_id = ? AND subject_id = ?`,
    [studentId, subjectId],
  );
  const exams = await all(
    db,
    `SELECT score FROM exams WHERE student_id = ? AND subject_id = ?`,
    [studentId, subjectId],
  );

  const activityAverage = Number(calculateGradeAverage(activities).toFixed(2));
  const quizAverage = Number(calculateGradeAverage(quizzes).toFixed(2));
  const examAverage = Number(calculateGradeAverage(exams).toFixed(2));
  const finalGrade = Number(
    ((activityAverage * 0.3) + (quizAverage * 0.3) + (examAverage * 0.4)).toFixed(2),
  );

  const existing = await get(db, "SELECT * FROM grades WHERE student_id = ? AND subject_id = ?", [studentId, subjectId]);
  const submittedAt = Date.now();
  if (existing) {
    await run(
      db,
      `UPDATE grades SET grade = ?, final_grade = ?, activity_average = ?, quiz_average = ?, exam_average = ?, faculty_id = ?, submittedAt = ? WHERE id = ?`,
      [finalGrade, finalGrade, activityAverage, quizAverage, examAverage, facultyId || existing.faculty_id, submittedAt, existing.id],
    );
    return {
      studentId,
      subjectId,
      activityAverage,
      quizAverage,
      examAverage,
      finalGrade,
    };
  }

  await run(
    db,
    `INSERT INTO grades (id, student_id, subject_id, faculty_id, grade, activity_average, quiz_average, exam_average, final_grade, submittedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [generateUUID(), studentId, subjectId, facultyId, finalGrade, activityAverage, quizAverage, examAverage, finalGrade, submittedAt],
  );

  return {
    studentId,
    subjectId,
    activityAverage,
    quizAverage,
    examAverage,
    finalGrade,
  };
}

const TUITION_PER_UNIT = 1500;
const MISC_FEE = 5000;
const LAB_FEE_PER_LAB_SUBJECT = 1000;
const OTHER_FEES = 2000;

async function calculateStudentAssessment(db, studentId) {
  const subjects = await all(
    db,
    `SELECT s.units, s.title FROM enrollments e JOIN subjects s ON s.id = e.subject_id WHERE e.student_id = ?`,
    [studentId],
  );
  if (!subjects || subjects.length === 0) {
    return { assessed: 0, totalUnits: 0, tuition: 0, labFee: 0, miscellaneous: 0, other: 0 };
  }

  const totalUnits = subjects.reduce((sum, row) => sum + Number(row.units || 0), 0);
  const labCount = subjects.filter((row) => String(row.title ?? "").toLowerCase().includes("lab")).length;
  const tuition = Math.round(totalUnits * TUITION_PER_UNIT);
  const labFee = labCount * LAB_FEE_PER_LAB_SUBJECT;
  const assessed = Math.round(tuition + MISC_FEE + labFee + OTHER_FEES);
  return { assessed, totalUnits, tuition, labFee, miscellaneous: MISC_FEE, other: OTHER_FEES };
}

async function createOrUpdateStudentAccount(db, studentId) {
  const student = await get(db, "SELECT * FROM students WHERE id = ?", [studentId]);
  if (!student) return null;

  const { assessed } = await calculateStudentAssessment(db, student.id);
  if (assessed === 0) {
    return null;
  }

  const existingAccount = await get(db, "SELECT * FROM accounts WHERE id = ?", [student.studentId]);
  const paid = existingAccount ? Number(existingAccount.paid || 0) : 0;
  const balance = Math.max(0, assessed - paid);
  const accountName = `${student.firstName} ${student.lastName}`;
  const program = student.program_code || student.program || "";
  const yearLevel = student.year_level || student.yearLevel || "";
  const semester = student.semester || "";
  const academicYear = student.academicYear || student.academic_year || "";

  if (existingAccount) {
    await run(
      db,
      `UPDATE accounts SET name = ?, program = ?, year_level = ?, semester = ?, academicYear = ?, assessed = ?, paid = ?, balance = ? WHERE id = ?`,
      [accountName, program, yearLevel, semester, academicYear, assessed, paid, balance, student.studentId],
    );
  } else {
    await run(
      db,
      `INSERT INTO accounts (id, name, program, year_level, semester, academicYear, assessed, paid, balance)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [student.studentId, accountName, program, yearLevel, semester, academicYear, assessed, paid, balance],
    );
  }

  return await get(db, "SELECT * FROM accounts WHERE id = ?", [student.studentId]);
}

async function adjustAccountForPayment(db, studentId, amount, delta) {
  const account = await get(db, "SELECT * FROM accounts WHERE id = ?", [studentId]);
  if (!account) return;
  const updatedPaid = Math.max(0, Number(account.paid || 0) + delta);
  const updatedBalance = Math.max(0, Number(account.assessed || 0) - updatedPaid);
  await run(db, "UPDATE accounts SET paid = ?, balance = ? WHERE id = ?", [updatedPaid, updatedBalance, studentId]);
}

const db = await openDb();
await initDb(db);

app.get("/api/subjects", async (req, res) => {
  const { program_code, year_level, semester, academicYear, studentId, facultyId } = req.query;
  const requestRole = getRequestUserRole(req);
  const requestUserId = getRequestUserId(req);

  let filters = [];
  let params = [];

  if (requestRole === "faculty") {
    const effectiveFacultyId = facultyId ? String(facultyId) : requestUserId;
    if (!effectiveFacultyId) {
      return res.status(403).json({ error: "Faculty ID required for this action." });
    }
    if (String(facultyId) && String(facultyId) !== requestUserId) {
      return res.status(403).json({ error: "Cannot query assignments for another faculty member." });
    }
    filters.push("s.id IN (SELECT subject_id FROM faculty_assignments WHERE faculty_id = ?)");
    params.push(effectiveFacultyId);
  } else if (facultyId) {
    filters.push("s.id IN (SELECT subject_id FROM faculty_assignments WHERE faculty_id = ?)");
    params.push(String(facultyId));
  }

  if (studentId) {
    const student = await get(db, "SELECT program_code, year_level, semester FROM students WHERE studentId = ?", [studentId]);
    if (student) {
      filters.push("s.program_code = ?");
      params.push(student.program_code);
      filters.push("s.year_level = ?");
      params.push(student.year_level);
      filters.push("s.semester = ?");
      params.push(normalizeSemester(student.semester));
    }
  } else {
    if (program_code) {
      filters.push("s.program_code = ?");
      params.push(program_code);
    }
    if (year_level) {
      filters.push("s.year_level = ?");
      params.push(year_level);
    }
    if (semester) {
      filters.push("s.semester = ?");
      params.push(normalizeSemester(semester));
    }
    if (academicYear) {
      filters.push("s.academicYear = ?");
      params.push(academicYear);
    }
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const rows = await all(
    db,
    `SELECT s.*, fa.faculty_id AS facultyId, u.name AS facultyName,
     (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id = s.id AND e.status = 'enrolled') AS enrollmentCount
     FROM subjects s
     LEFT JOIN faculty_assignments fa ON fa.subject_id = s.id
     LEFT JOIN users u ON u.id = fa.faculty_id
     ${where}
     ORDER BY s.code ASC`,
    params,
  );
  res.json(rows);
});

app.get("/api/subjects/:id", async (req, res) => {
  const row = await get(
    db,
    `SELECT s.*, fa.faculty_id AS facultyId, u.name AS facultyName,
     (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id = s.id AND e.status = 'enrolled') AS enrollmentCount
     FROM subjects s
     LEFT JOIN faculty_assignments fa ON fa.subject_id = s.id
     LEFT JOIN users u ON u.id = fa.faculty_id
     WHERE s.id = ?`,
    [req.params.id],
  );
  if (!row) return res.status(404).json({ error: "Subject not found" });
  res.json(row);
});

app.get("/api/faculty-assigned-subjects", async (req, res) => {
  const { facultyId } = req.query;
  const requestRole = getRequestUserRole(req);
  const requestUserId = getRequestUserId(req);

  if (!facultyId && requestRole !== "faculty") {
    return res.status(400).json({ error: "Faculty ID is required." });
  }

  const effectiveFacultyId = facultyId ? String(facultyId) : requestUserId;
  if (!effectiveFacultyId) {
    return res.status(400).json({ error: "Faculty ID is required." });
  }

  if (requestRole === "faculty" && effectiveFacultyId !== requestUserId) {
    return res.status(403).json({ error: "Cannot retrieve assignments for another faculty member." });
  }

  const rows = await all(
    db,
    `SELECT s.*, fa.faculty_id AS facultyId, u.name AS facultyName,
      (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id = s.id AND e.status = 'enrolled') AS enrollmentCount
      FROM subjects s
      JOIN faculty_assignments fa ON fa.subject_id = s.id
      LEFT JOIN users u ON u.id = fa.faculty_id
      WHERE fa.faculty_id = ?
      ORDER BY s.code ASC`,
    [effectiveFacultyId],
  );
  res.json(rows);
});

app.get("/api/faculty-assignments", async (req, res) => {
  const { facultyId, subjectId } = req.query;
  const requestRole = getRequestUserRole(req);
  const requestUserId = getRequestUserId(req);
  const conditions = [];
  const params = [];

  if (facultyId) {
    if (requestRole === "faculty" && String(facultyId) !== requestUserId) {
      return res.status(403).json({ error: "Cannot retrieve assignments for another faculty member." });
    }
    conditions.push("fa.faculty_id = ?");
    params.push(String(facultyId));
  }

  if (subjectId) {
    conditions.push("fa.subject_id = ?");
    params.push(String(subjectId));
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await all(
    db,
    `SELECT fa.id, fa.faculty_id AS facultyId, fa.subject_id AS subjectId, fa.section_id AS sectionId, fa.assigned_by AS assignedBy, fa.assigned_date AS assignedDate
     FROM faculty_assignments fa
     ${where}
     ORDER BY fa.assigned_date DESC`,
    params,
  );
  res.json(rows);
});

app.post("/api/faculty-assignments", async (req, res) => {
  if (!requireRegistrarOrAdminRole(req, res)) return;
  const { facultyId, subjectId, sectionId } = req.body;
  if (!facultyId || !subjectId) {
    return res.status(400).json({ error: "facultyId and subjectId are required" });
  }

  const faculty = await findFacultyById(db, facultyId);
  if (!faculty) {
    return res.status(400).json({ error: "Assigned faculty not found or is inactive." });
  }

  const subject = await get(db, "SELECT * FROM subjects WHERE id = ?", [subjectId]);
  if (!subject) {
    return res.status(404).json({ error: "Subject not found" });
  }

  const assignedDate = new Date().toISOString();
  const existing = await get(db, "SELECT * FROM faculty_assignments WHERE subject_id = ?", [subjectId]);
  if (existing) {
    await run(
      db,
      `UPDATE faculty_assignments SET faculty_id = ?, section_id = ?, assigned_by = ?, assigned_date = ? WHERE subject_id = ?`,
      [facultyId, sectionId || null, getRequestUserId(req) || "registrar", assignedDate, subjectId],
    );
  } else {
    await run(
      db,
      `INSERT INTO faculty_assignments (id, faculty_id, subject_id, section_id, assigned_by, assigned_date) VALUES (?, ?, ?, ?, ?, ?)`,
      [generateUUID(), facultyId, subjectId, sectionId || null, getRequestUserId(req) || "registrar", assignedDate],
    );
  }

  await run(db, "UPDATE subjects SET instructor = ?, faculty_id = ? WHERE id = ?", [faculty.name, faculty.id, subjectId]);

  const row = await get(db, "SELECT * FROM faculty_assignments WHERE subject_id = ?", [subjectId]);
  res.status(200).json(row);
});

app.post("/api/subjects", async (req, res) => {
  if (!requireRegistrarOrAdminRole(req, res)) return;
  const { code, title, units, schedule, room, facultyId, program_code, year_level, semester, academicYear } = req.body;
  
  if (!code || !title || !program_code || !year_level || !semester || !facultyId) {
    return res.status(400).json({ error: "Subject code, title, program_code, year_level, semester, and facultyId are required" });
  }
  
  const program = await get(db, "SELECT code FROM programs WHERE code = ?", [program_code]);
  if (!program) {
    return res.status(400).json({ error: "Program not found" });
  }

  const faculty = await findFacultyById(db, facultyId);
  if (!faculty) {
    return res.status(400).json({ error: "Assigned faculty not found or is inactive." });
  }
  
  const normalizedSemester = normalizeSemester(semester);
  const newSubject = {
    id: generateUUID(),
    code: String(code).toUpperCase(),
    title: String(title).trim(),
    units: Number(units) || 3,
    schedule: String(schedule || "TBA").trim(),
    room: String(room || "TBA").trim(),
    instructor: faculty.name,
    faculty_id: faculty.id,
    program_code: String(program_code).trim(),
    year_level: String(year_level).trim(),
    semester: normalizedSemester,
    academicYear: academicYear ? String(academicYear).trim() : null,
    createdAt: Date.now(),
  };

  const columns = Object.keys(newSubject);
  const placeholders = columns.map(() => "?").join(", ");
  const values = Object.values(newSubject);

  await run(
    db,
    `INSERT INTO subjects (${columns.join(", ")}) VALUES (${placeholders})`,
    values,
  );

  await ensureFacultyAssignment(db, newSubject.id, facultyId, newSubject.instructor, getRequestUserId(req) || "registrar");

  res.status(201).json(newSubject);
  });

app.put("/api/subjects/:id", async (req, res) => {
  if (!requireRegistrarOrAdminRole(req, res)) return;
  const existing = await get(db, "SELECT * FROM subjects WHERE id = ?", [req.params.id]);
  if (!existing) return res.status(404).json({ error: "Subject not found" });

  const subjectUpdateWhitelist = [
    "code", "title", "units", "schedule", "room", "program_code", "year_level", "semester", "academicYear"
  ];

  const updateFields = {};
  subjectUpdateWhitelist.forEach(field => {
    if (req.body[field] !== undefined) {
      let val = req.body[field];
      if (field === "code") val = String(val).toUpperCase();
      if (field === "semester") val = normalizeSemester(val);
      if (typeof val === "string" && field !== "code") val = val.trim();
      updateFields[field] = val;
    }
  });

  const { facultyId } = req.body;
  if (facultyId) {
    const faculty = await findFacultyById(db, facultyId);
    if (!faculty) {
      return res.status(400).json({ error: "Assigned faculty not found or is inactive." });
    }
    updateFields.instructor = faculty.name;
    updateFields.faculty_id = faculty.id;
  }

  if (Object.keys(updateFields).length > 0) {
    const setClause = Object.keys(updateFields).map(key => `${key} = ?`).join(", ");
    const values = [...Object.values(updateFields), req.params.id];

    await run(
      db,
      `UPDATE subjects SET ${setClause} WHERE id = ?`,
      values
    );
  }

  const updated = { ...existing, ...updateFields };
  await ensureFacultyAssignment(db, req.params.id, facultyId, updated.instructor, getRequestUserId(req) || "registrar");
  res.json(updated);
});

app.delete("/api/subjects/:id", async (req, res) => {
  if (!requireRegistrarOrAdminRole(req, res)) return;
  await run(db, "DELETE FROM faculty_assignments WHERE subject_id = ?", [req.params.id]);
  await run(db, "DELETE FROM subjects WHERE id = ?", [req.params.id]);
  res.status(204).end();
});

app.get("/api/students", async (req, res) => {
  const status = req.query.status ? String(req.query.status) : null;
  const query = status
    ? { sql: "SELECT * FROM students WHERE status = ? ORDER BY lastName, firstName", params: [status] }
    : { sql: "SELECT * FROM students ORDER BY lastName, firstName", params: [] };
  const rows = await all(db, query.sql, query.params);
  res.json(rows);
});

app.get("/api/students/:studentId", async (req, res) => {
  const row = await get(db, "SELECT * FROM students WHERE studentId = ?", [req.params.studentId]);
  if (!row) return res.status(404).json({ error: "Student not found" });
  res.json(row);
});

app.post("/api/students", async (req, res) => {
  const {
    firstName,
    lastName,
    middleName,
    suffix,
    email,
    password,
    gender,
    dob,
    age,
    civilStatus,
    nationality,
    religion,
    educationLevel,
    program,
    yearLevel,
    gradeLevel,
    strand,
    studentType,
    academicYear,
    semester,
    section,
    previousSchool,
    lastGrade,
    contactNumber,
    address,
    city,
    province,
    zip,
    fatherName,
    fatherOccupation,
    fatherContact,
    motherName,
    motherOccupation,
    motherContact,
    guardianName,
    guardianOccupation,
    guardianContact,
    guardianRelation,
    parentName,
    parentContact,
    parentAddress,
    emergencyName,
    emergencyContact,
    emergencyAddress,
    emergencyRelation,
  } = req.body;
  if (!firstName || !lastName || !email || !password || !educationLevel) {
    return res.status(400).json({ error: "Missing required student registration fields" });
  }
  const students = await all(db, "SELECT studentId FROM students WHERE studentId LIKE ?", [`${new Date().getFullYear()}-%`]);
  const nextId = `${new Date().getFullYear()}-${String(students.length + 1).padStart(5, "0")}`;
  const student = {
    id: generateUUID(),
    studentId: nextId,
    firstName: String(firstName).trim(),
    lastName: String(lastName).trim(),
    middleName: middleName ? String(middleName).trim() : null,
    suffix: suffix ? String(suffix).trim() : null,
    email: String(email).trim().toLowerCase(),
    password: String(password),
    gender: gender ? String(gender) : null,
    dob: dob ? String(dob) : null,
    age: age ? Number(age) : null,
    civilStatus: civilStatus ? String(civilStatus) : null,
    nationality: nationality ? String(nationality) : null,
    religion: religion ? String(religion) : null,
    educationLevel: String(educationLevel),
    program_code: String(program || ""),
    year_level: String(yearLevel || ""),
    gradeLevel: String(gradeLevel || ""),
    strand: String(strand || ""),
    studentType: studentType ? String(studentType) : null,
    academicYear: academicYear ? String(academicYear) : null,
    semester: semester ? String(semester) : null,
    section: section ? String(section) : null,
    previousSchool: previousSchool ? String(previousSchool).trim() : null,
    lastGrade: lastGrade ? String(lastGrade).trim() : null,
    contactNumber: String(contactNumber || ""),
    city: city ? String(city).trim() : null,
    province: province ? String(province).trim() : null,
    zip: zip ? String(zip).trim() : null,
    fatherName: fatherName ? String(fatherName).trim() : null,
    fatherOccupation: fatherOccupation ? String(fatherOccupation).trim() : null,
    fatherContact: fatherContact ? String(fatherContact).trim() : null,
    motherName: motherName ? String(motherName).trim() : null,
    motherOccupation: motherOccupation ? String(motherOccupation).trim() : null,
    motherContact: motherContact ? String(motherContact).trim() : null,
    guardianName: guardianName ? String(guardianName).trim() : null,
    guardianOccupation: guardianOccupation ? String(guardianOccupation).trim() : null,
    guardianContact: guardianContact ? String(guardianContact).trim() : null,
    guardianRelation: guardianRelation ? String(guardianRelation).trim() : null,
    parentName: parentName ? String(parentName).trim() : null,
    parentContact: parentContact ? String(parentContact).trim() : null,
    parentAddress: parentAddress ? String(parentAddress).trim() : null,
    emergencyName: emergencyName ? String(emergencyName).trim() : null,
    emergencyContact: emergencyContact ? String(emergencyContact).trim() : null,
    emergencyAddress: emergencyAddress ? String(emergencyAddress).trim() : null,
    emergencyRelation: emergencyRelation ? String(emergencyRelation).trim() : null,
    address: address ? String(address).trim() : null,
    status: "pending",
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
    reviewNote: null,
  };
  const columns = Object.keys(student);
  const placeholders = columns.map(() => "?").join(", ");
  const values = Object.values(student);

  await run(
    db,
    `INSERT INTO students (${columns.join(", ")}) VALUES (${placeholders})`,
    values,
  );
  res.status(201).json(student);
});

app.put("/api/students/:studentId", async (req, res) => {
  const existing = await get(db, "SELECT * FROM students WHERE studentId = ?", [req.params.studentId]);
  if (!existing) return res.status(404).json({ error: "Student not found" });

  // Whitelist of allowed fields for student updates (DTO mapping)
  const studentUpdateWhitelist = [
    "firstName", "lastName", "middleName", "suffix", "email", "password", "gender", 
    "dob", "age", "civilStatus", "nationality", "religion", "educationLevel", 
    "program_code", "year_level", "gradeLevel", "strand", "studentType", 
    "academicYear", "semester", "section", "previousSchool", "lastGrade", 
    "contactNumber", "address", "city", "province", "zip", "fatherName", 
    "fatherOccupation", "fatherContact", "motherName", "motherOccupation", 
    "motherContact", "guardianName", "guardianOccupation", "guardianContact", 
    "guardianRelation", "parentName", "parentContact", "parentAddress", 
    "emergencyName", "emergencyContact", "emergencyAddress", "emergencyRelation", 
    "status", "reviewedAt", "reviewNote"
  ];

  const updateFields = {};
  studentUpdateWhitelist.forEach(field => {
    if (req.body[field] !== undefined) {
      let val = req.body[field];
      if (field === "semester") val = normalizeSemester(val);
      if (field === "email") val = String(val).trim().toLowerCase();
      updateFields[field] = val;
    }
  });

  if (Object.keys(updateFields).length > 0) {
    const setClause = Object.keys(updateFields).map(key => `${key} = ?`).join(", ");
    const values = [...Object.values(updateFields), req.params.studentId];

    await run(
      db,
      `UPDATE students SET ${setClause} WHERE studentId = ?`,
      values
    );
  }

  // Merge for post-update logic
  const updates = { ...existing, ...updateFields };



  // Auto-enroll approved student into subjects matching their program, year level, and semester
  if (existing.status !== "approved" && updates.status === "approved") {
    if (updates.program_code && updates.year_level && updates.semester) {
      const normalizedSemester = normalizeSemester(updates.semester);
      const enrollmentSchoolYear = updates.academicYear || existing.academicYear || "2024-2025";
      
      const subjectRows = await all(
        db,
        `SELECT * FROM subjects WHERE program_code = ? AND year_level = ? AND semester = ?`,
        [updates.program_code, updates.year_level, normalizedSemester],
      );

      for (const subject of subjectRows) {
        const existingEnrollment = await get(
          db,
          `SELECT * FROM enrollments WHERE student_id = ? AND subject_id = ? AND semester = ? AND school_year = ?`,
          [existing.id, subject.id, normalizedSemester, enrollmentSchoolYear],
        );
        if (!existingEnrollment) {
          await run(
            db,
            `INSERT INTO enrollments (id, student_id, subject_id, semester, school_year, status, enrolledAt) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              generateUUID(),
              existing.id,
              subject.id,
              updates.semester,
              enrollmentSchoolYear,
              "enrolled",
              Date.now(),
            ],
          );
        }
      }
      await createOrUpdateStudentAccount(db, existing.id);
    }
  }

  res.json(updates);
});

/**
 * Create a new student account with auto-generated credentials
 * Admin-only endpoint for creating student accounts with temporary passwords
 * 
 * Request body:
 * {
 *   firstName: string (required)
 *   lastName: string (required)
 *   middleName?: string
 *   email: string (required)
 *   program_code: string (required)
 *   year_level: string (required)
 * }
 * 
 * Response includes generated credentials:
 * {
 *   success: true,
 *   studentId: "2026-00001",
 *   username: "juan.delacruz",
 *   tempPassword: "aB3$xK9@mL2",
 *   email: "juan@example.com",
 *   message: "Account created successfully"
 * }
 */
app.post("/api/students/account-creation", async (req, res) => {
  try {
    if (!requireRegistrarOrAdminRole(req, res)) return;

    // Extract required fields - Support both frontend and backend field names
    const { 
      firstName, 
      lastName, 
      middleName, 
      email, 
      program_code, 
      program,
      year_level, 
      yearLevel,
      semester,
      educationLevel 
    } = req.body;
    
    const effectiveProgram = program_code || program;
    const effectiveYearLevel = year_level || yearLevel;
    const effectiveSemester = semester || "1st Semester";
    
    const safeEducationLevel = ["JHS", "SHS", "College"].includes(educationLevel)
      ? educationLevel
      : "College";

    // Validate required fields
    if (!firstName || !lastName || !email || !effectiveProgram || !effectiveYearLevel) {
      return res.status(400).json({
        error: "Missing required fields: firstName, lastName, email, program, yearLevel",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if email already exists in either table
    const existingStudent = await get(db, "SELECT id FROM students WHERE LOWER(email) = ?", [normalizedEmail]);
    const existingUser = await get(db, "SELECT id FROM users WHERE LOWER(email) = ?", [normalizedEmail]);
    
    if (existingStudent || existingUser) {
      return res.status(409).json({ error: "Email already exists in the system" });
    }

    // Generate student ID (format: YYYY-NNNNN) - Find the highest current ID to avoid collisions
    const lastStudent = await get(
      db,
      "SELECT studentId FROM students WHERE studentId LIKE ? ORDER BY studentId DESC LIMIT 1",
      [`${new Date().getFullYear()}-%`]
    );
    
    let nextSequence = 1;
    if (lastStudent) {
      const parts = lastStudent.studentId.split("-");
      if (parts.length === 2) {
        nextSequence = parseInt(parts[1]) + 1;
      }
    }
    const studentId = `${new Date().getFullYear()}-${String(nextSequence).padStart(5, "0")}`;

    // Generate username from name
    const sanitize = (name) =>
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "")
        .replace(/(^\.|\.$)/g, "");
    
    let baseUsername = `${sanitize(firstName)}.${sanitize(lastName)}`;
    let username = baseUsername;
    let counter = 1;
    
    // Check if username already exists in either table and append number if needed
    while (true) {
      const existingUsername = await get(db, "SELECT id FROM students WHERE LOWER(username) = ?", [username.toLowerCase()]);
      const existingUserUsername = await get(db, "SELECT id FROM users WHERE LOWER(username) = ?", [username.toLowerCase()]);
      
      if (!existingUsername && !existingUserUsername) {
        break;
      }
      username = `${baseUsername}${counter}`;
      counter++;
    }

    // Generate secure temporary password
    const generateSecurePassword = () => {
      const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      const lowercase = "abcdefghijklmnopqrstuvwxyz";
      const numbers = "0123456789";
      const specialChars = "@#$%^&*!";

      const requiredChars = [
        uppercase[Math.floor(Math.random() * uppercase.length)],
        lowercase[Math.floor(Math.random() * lowercase.length)],
        numbers[Math.floor(Math.random() * numbers.length)],
        specialChars[Math.floor(Math.random() * specialChars.length)],
      ];

      const allChars = uppercase + lowercase + numbers + specialChars;
      const remainingLength = Math.floor(Math.random() * 3) + 7;

      for (let i = 0; i < remainingLength; i++) {
        requiredChars.push(allChars[Math.floor(Math.random() * allChars.length)]);
      }

      return requiredChars.sort(() => Math.random() - 0.5).slice(0, 12).join("");
    };

    const tempPassword = generateSecurePassword();
    const passwordHash = await hashPassword(tempPassword);

    // Create the student account
    const accountId = generateUUID();
    const now = new Date().toISOString();

    await run(
      db,
      `INSERT INTO students (
        id, studentId, firstName, lastName, middleName, email, username, 
        password, password_hash, program_code, year_level, educationLevel,
        status, submittedAt, first_login_required, semester
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        accountId,
        studentId,
        firstName.trim(),
        lastName.trim(),
        middleName ? middleName.trim() : null,
        normalizedEmail,
        username,
        tempPassword, // Keep plain for backward compatibility
        passwordHash,
        effectiveProgram,
        effectiveYearLevel,
        safeEducationLevel,
        "draft", // Account status: draft — student must complete registration
        now, // submittedAt timestamp when account is created
        1, // first_login_required = true
        effectiveSemester
      ],
    );

    // Return generated credentials
    res.json({
      success: true,
      studentId,
      username,
      tempPassword,
      email: normalizedEmail,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      program_code: effectiveProgram,
      year_level: effectiveYearLevel,
      educationLevel: safeEducationLevel,
      message: "Student account created successfully. Credentials are ready to use.",
    });
  } catch (error) {
    console.error("Account creation error:", error);
    res.status(500).json({ error: `Failed to create account: ${error.message}` });
  }
});

app.post("/api/users", async (req, res) => {
  console.log("User creation request received:", req.body);
  try {
    if (!requireRegistrarOrAdminRole(req, res)) {
      console.log("Authorization check failed for user creation (Admin/Registrar required)");
      return;
    }

    const { name, email, username, password, role, department } = req.body;

    if (!name || !email || !username || !password || !role) {
      console.log("Missing fields for user creation:", { name: !!name, email: !!email, username: !!username, password: !!password, role: !!role });
      return res.status(400).json({ error: "Missing required fields: name, email, username, password, role" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedUsername = username.toLowerCase().trim();
    const normalizedRole = role.toLowerCase().trim();

    if (normalizedRole === "faculty" && !department) {
      return res.status(400).json({ error: "Department is required for faculty accounts" });
    }

    // Check email uniqueness across both tables
    const existingUserByEmail = await get(db, "SELECT id FROM users WHERE LOWER(email) = ?", [normalizedEmail]);
    const existingStudentByEmail = await get(db, "SELECT id FROM students WHERE LOWER(email) = ?", [normalizedEmail]);
    if (existingUserByEmail || existingStudentByEmail) {
      return res.status(409).json({ error: "Email already exists in the system" });
    }

    // Check username uniqueness across both tables
    const existingUserByUsername = await get(db, "SELECT id FROM users WHERE LOWER(username) = ?", [normalizedUsername]);
    const existingStudentByUsername = await get(db, "SELECT id FROM students WHERE LOWER(username) = ?", [normalizedUsername]);
    if (existingUserByUsername || existingStudentByUsername) {
      return res.status(409).json({ error: "Username already exists in the system" });
    }

    const passwordHash = await hashPassword(password);

    const newUser = {
      id: generateUUID(),
      name: name.trim(),
      email: normalizedEmail,
      username: normalizedUsername,
      password,
      password_hash: passwordHash,
      role: normalizedRole,
      status: "active",
      department: department?.trim() || null,
      createdAt: new Date().toISOString(),
    };

    const columns = Object.keys(newUser);
    const placeholders = columns.map(() => "?").join(", ");
    const values = Object.values(newUser);

    try {
      await run(
        db,
        `INSERT INTO users (${columns.join(", ")}) VALUES (${placeholders})`,
        values,
      );
    } catch (dbError) {
      console.error("Database error during user insertion:", dbError);
      return res.status(500).json({ 
        error: "Database insertion failed", 
        message: dbError.message,
        code: dbError.code 
      });
    }

    const { password: _, password_hash: __, ...safeUser } = newUser;
    res.json({ ...safeUser, status: "active" });
  } catch (error) {
    console.error("User creation error:", error);
    res.status(500).json({ error: `Failed to create user: ${error.message}` });
  }
});

app.put("/api/users/:id", async (req, res) => {
  try {
    if (!requireRegistrarOrAdminRole(req, res)) return;

    const { name, email, role, status, department, password: newPassword } = req.body;
    const existing = await get(db, "SELECT * FROM users WHERE id = ?", [req.params.id]);
    
    if (!existing) {
      return res.status(404).json({ error: "User not found" });
    }

    const updates = [];
    const values = [];

    if (name) { updates.push("name = ?"); values.push(name.trim()); }
    if (email) { updates.push("email = ?"); values.push(email.toLowerCase().trim()); }
    if (role) { updates.push("role = ?"); values.push(role.toLowerCase().trim()); }
    if (status) { updates.push("status = ?"); values.push(status.toLowerCase().trim()); }
    if (department !== undefined) { updates.push("department = ?"); values.push(department?.trim() || null); }
    if (newPassword) {
      const passwordHash = await hashPassword(newPassword);
      updates.push("password = ?");
      values.push(newPassword);
      updates.push("password_hash = ?");
      values.push(passwordHash);
    }

    if (updates.length === 0) {
      return res.json(existing);
    }

    values.push(req.params.id);
    await run(db, `UPDATE users SET ${updates.join(", ")} WHERE id = ?`, values);
    
    const updated = await get(db, "SELECT * FROM users WHERE id = ?", [req.params.id]);
    const { password, password_hash, ...safeUser } = updated;
    res.json(safeUser);
  } catch (error) {
    console.error("User update error:", error);
    res.status(500).json({ error: `Failed to update user: ${error.message}` });
  }
});

app.delete("/api/users/:id", async (req, res) => {
  try {
    if (!requireRegistrarOrAdminRole(req, res)) return;

    const existing = await get(db, "SELECT id FROM users WHERE id = ?", [req.params.id]);
    if (!existing) {
      return res.status(404).json({ error: "User not found" });
    }

    await run(db, "DELETE FROM users WHERE id = ?", [req.params.id]);
    res.json({ success: true, message: "User deleted successfully" });
  } catch (error) {
    console.error("User deletion error:", error);
    res.status(500).json({ error: `Failed to delete user: ${error.message}` });
  }
});

app.delete("/api/students/:id", async (req, res) => {
  try {
    if (!requireRegistrarOrAdminRole(req, res)) return;

    const existing = await get(db, "SELECT id FROM students WHERE id = ?", [req.params.id]);
    if (!existing) {
      return res.status(404).json({ error: "Student not found" });
    }

    await run(db, "DELETE FROM students WHERE id = ?", [req.params.id]);
    res.json({ success: true, message: "Student deleted successfully" });
  } catch (error) {
    console.error("Student deletion error:", error);
    res.status(500).json({ error: `Failed to delete student: ${error.message}` });
  }
});

/**
 * Change password on first login
 * Students must change their password before accessing the dashboard
 */
app.post("/api/students/change-password", async (req, res) => {
  try {
    const { studentId, currentPassword, newPassword } = req.body;

    if (!studentId || !currentPassword || !newPassword) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Get student account
    const student = await get(db, "SELECT * FROM students WHERE studentId = ?", [studentId]);
    if (!student) {
      return res.status(404).json({ error: "Student account not found" });
    }

    // Verify current password
    const passwordValid = await verifyPassword(currentPassword, student.password_hash);
    if (!passwordValid) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }

    // Hash new password
    const newPasswordHash = await hashPassword(newPassword);

    // Update password and clear first login flag
    await run(
      db,
      `UPDATE students SET password = ?, password_hash = ?, first_login_required = 0 WHERE studentId = ?`,
      [newPassword, newPasswordHash, studentId],
    );

    res.json({
      success: true,
      message: "Password changed successfully. You can now access your dashboard.",
    });
  } catch (error) {
    console.error("Password change error:", error);
    res.status(500).json({ error: `Failed to change password: ${error.message}` });
  }
});

/**
 * Validate login with email/username and password
 */
app.post("/api/students/validate-login", async (req, res) => {
  try {
    const { usernameOrEmail, password } = req.body;

    if (!usernameOrEmail || !password) {
      return res.status(400).json({ error: "Username/Email and password required" });
    }

    // Find student by email or username
    const student = await get(
      db,
      `SELECT * FROM students WHERE email = ? OR username = ? LIMIT 1`,
      [usernameOrEmail.toLowerCase(), usernameOrEmail.toLowerCase()],
    );

    if (!student) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Verify password
    const passwordValid = await verifyPassword(password, student.password_hash);
    if (!passwordValid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Check if first login change is required
    const requiresPasswordChange = student.first_login_required === 1;

    res.json({
      success: true,
      studentId: student.studentId,
      requiresPasswordChange,
      message: requiresPasswordChange ? "Please change your password to continue" : "Login successful",
    });
  } catch (error) {
    console.error("Login validation error:", error);
    res.status(500).json({ error: `Login failed: ${error.message}` });
  }
});

app.get("/api/enrollments/all", async (req, res) => {
  const { status, program_code, year_level, semester, studentId, subjectId } = req.query;
  const filters = ["1 = 1"];
  const params = [];

  if (studentId) {
    filters.push("e.student_id = ?");
    params.push(String(studentId));
  }
  if (subjectId) {
    filters.push("e.subject_id = ?");
    params.push(String(subjectId));
  }
  if (status) {
    filters.push("LOWER(e.status) = LOWER(?)");
    params.push(String(status));
  }
  if (program_code) {
    filters.push("LOWER(s.program_code) = LOWER(?)");
    params.push(String(program_code));
  }
  if (year_level) {
    filters.push("LOWER(s.year_level) = LOWER(?)");
    params.push(String(year_level));
  }
  if (semester) {
    filters.push("LOWER(e.semester) = LOWER(?)");
    params.push(normalizeSemester(String(semester)));
  }

  const rows = await all(
    db,
    `SELECT e.*, s.code as subjectCode, s.title as subjectTitle, s.units, s.schedule, s.room, s.instructor, s.program_code as subjectProgramCode, s.year_level as subjectYearLevel, s.semester as subjectSemester, st.firstName as studentFirstName, st.lastName as studentLastName, st.program_code as studentProgramCode, st.year_level as studentYearLevel, st.semester as studentSemester
     FROM enrollments e
     JOIN subjects s ON s.id = e.subject_id
     JOIN students st ON st.id = e.student_id
     WHERE ${filters.join(" AND ")}
     ORDER BY e.enrolledAt DESC`,
    params,
  );

  const result = rows.map((row) => ({
    id: row.id,
    student_id: row.student_id,
    subject_id: row.subject_id,
    status: row.status,
    semester: row.semester,
    school_year: row.school_year,
    enrolledAt: row.enrolledAt,
    studentName: `${row.studentFirstName} ${row.studentLastName}`,
    studentProgramCode: row.studentProgramCode,
    studentYearLevel: row.studentYearLevel,
    studentSemester: row.studentSemester,
    subject: {
      id: row.subject_id,
      code: row.subjectCode,
      title: row.subjectTitle,
      units: row.units,
      schedule: row.schedule,
      room: row.room,
      instructor: row.instructor,
      program_code: row.subjectProgramCode,
      year_level: row.subjectYearLevel,
      semester: row.subjectSemester,
    },
  }));

  res.json(result);
});

app.post("/api/students/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email and password are required" });
  const student = await get(
    db,
    "SELECT * FROM students WHERE LOWER(email) = LOWER(?) OR LOWER(studentId) = LOWER(?) OR LOWER(username) = LOWER(?)",
    [email, email, email],
  );
  if (!student || !(await verifyStoredPassword(password, student.password_hash, student.password))) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  res.json(student);
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email and password are required" });

  const staff = await get(
    db,
    "SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)",
    [email, email],
  );

  if (staff && (await verifyStoredPassword(password, staff.password_hash, staff.password))) {
    return res.json({
      id: staff.id,
      name: staff.name,
      email: staff.email,
      username: staff.username,
      role: staff.role,
      status: staff.status,
    });
  }

  const student = await get(
    db,
    "SELECT * FROM students WHERE LOWER(email) = LOWER(?) OR LOWER(studentId) = LOWER(?) OR LOWER(username) = LOWER(?)",
    [email, email, email],
  );

  if (!student || !(await verifyStoredPassword(password, student.password_hash, student.password))) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  return res.json({
    id: student.id,
    name: `${student.firstName} ${student.lastName}`,
    email: student.email,
    role: "student",
    studentId: student.studentId,
    status: student.status,
    semester: student.semester,
    academicYear: student.academicYear,
    requiresPasswordChange: student.first_login_required === 1,
  });
});

app.get("/api/enrollments", async (req, res) => {
  const { studentId, status, semester, school_year } = req.query;
  if (!studentId) return res.status(400).json({ error: "studentId is required" });

  const student = await get(db, "SELECT id FROM students WHERE studentId = ?", [studentId]);
  if (!student) return res.status(404).json({ error: "Student not found" });

  const filters = ["e.student_id = ?"];
  const params = [student.id];

  if (status) {
    filters.push("LOWER(e.status) = LOWER(?)");
    params.push(String(status));
  }
  if (school_year) {
    filters.push("LOWER(e.school_year) = LOWER(?)");
    params.push(String(school_year));
  }
  if (semester) {
    filters.push("LOWER(e.semester) = LOWER(?)");
    params.push(normalizeSemester(String(semester)));
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const rows = await all(
    db,
    `SELECT e.*, s.code as subjectCode, s.title as subjectTitle, s.units, s.schedule, s.room, s.instructor, s.program_code as subjectProgramCode, s.year_level as subjectYearLevel, s.semester as subjectSemester
     FROM enrollments e
     JOIN subjects s ON s.id = e.subject_id
     ${where}
     ORDER BY e.enrolledAt DESC`,
    params,
  );

  const result = rows.map((row) => ({
    id: row.id,
    student_id: row.student_id,
    subject_id: row.subject_id,
    status: row.status,
    semester: row.semester,
    school_year: row.school_year,
    enrolledAt: row.enrolledAt,
    subject: {
      id: row.subject_id,
      code: row.subjectCode,
      title: row.subjectTitle,
      units: row.units,
      schedule: row.schedule,
      room: row.room,
      instructor: row.instructor,
      program_code: row.subjectProgramCode,
      year_level: row.subjectYearLevel,
      semester: row.subjectSemester,
    },
  }));

  res.json(result);
});

app.post("/api/enrollments", async (req, res) => {
  if (!requireRegistrarOrAdminRole(req, res)) return;
  const { studentId, subjectId, semester, school_year } = req.body;
  if (!studentId || !subjectId || !semester || !school_year) {
    return res.status(400).json({ error: "studentId, subjectId, semester, and school_year are required" });
  }

  const student = await get(db, "SELECT * FROM students WHERE studentId = ?", [studentId]);
  if (!student) return res.status(404).json({ error: "Student not found" });
  if (student.status !== "approved") {
    return res.status(400).json({ error: "Only approved students can enroll" });
  }

  const subject = await get(db, "SELECT * FROM subjects WHERE id = ?", [subjectId]);
  if (!subject) return res.status(404).json({ error: "Subject not found" });

  const normalizedSemester = normalizeSemester(semester);
  const subjectSemester = normalizeSemester(subject.semester);

  // Verify subject matches student's program, year level, and semester
  if (subject.program_code !== student.program_code || subject.year_level !== student.year_level || subjectSemester !== normalizedSemester) {
    return res.status(400).json({ error: "Subject does not match student's program, year level, or semester" });
  }

  const existing = await get(
    db,
    `SELECT * FROM enrollments WHERE student_id = ? AND subject_id = ? AND semester = ? AND school_year = ?`,
    [student.id, subjectId, normalizedSemester, school_year],
  );
  if (existing) {
    return res.status(409).json({ error: "Subject already enrolled for the selected term" });
  }

  const enrollment = {
    id: generateUUID(),
    student_id: student.id,
    subject_id: subjectId,
    semester: normalizedSemester,
    school_year,
    status: "enrolled",
    enrolledAt: Date.now(),
  };
  await run(
    db,
    `INSERT INTO enrollments (id, student_id, subject_id, semester, school_year, status, enrolledAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      enrollment.id,
      enrollment.student_id,
      enrollment.subject_id,
      enrollment.semester,
      enrollment.school_year,
      enrollment.status,
      enrollment.enrolledAt,
    ],
  );

  await createOrUpdateStudentAccount(db, student.id);

  res.status(201).json({
    ...enrollment,
    subject: {
      id: subject.id,
      code: subject.code,
      title: subject.title,
      units: subject.units,
      schedule: subject.schedule,
      room: subject.room,
      instructor: subject.instructor,
      program_code: subject.program_code,
      year_level: subject.year_level,
      semester: subject.semester,
    },
  });
});

app.post("/api/enrollments/assign-curriculum", async (req, res) => {
  if (!requireRegistrarOrAdminRole(req, res)) return;
  const { studentId } = req.body;
  if (!studentId) {
    return res.status(400).json({ error: "studentId is required" });
  }

  const student = await get(db, "SELECT * FROM students WHERE studentId = ?", [studentId]);
  if (!student) return res.status(404).json({ error: "Student not found" });
  if (student.status !== "approved") {
    return res.status(400).json({ error: "Only approved students can be assigned curriculum subjects" });
  }
  if (!student.program_code || !student.year_level || !student.semester) {
    return res.status(400).json({ error: "Student program, year level, and semester are required" });
  }

  const normalizedSemester = normalizeSemester(student.semester);
  const enrollmentSchoolYear = student.academicYear || "2024-2025";
  const subjects = await all(
    db,
    `SELECT * FROM subjects WHERE program_code = ? AND year_level = ? AND semester = ?`,
    [student.program_code, student.year_level, normalizedSemester],
  );

  const assignments = [];
  for (const subject of subjects) {
    const existingEnrollment = await get(
      db,
      `SELECT * FROM enrollments WHERE student_id = ? AND subject_id = ? AND semester = ? AND school_year = ?`,
      [student.id, subject.id, normalizedSemester, enrollmentSchoolYear],
    );
    if (!existingEnrollment) {
      const enrollment = {
        id: generateUUID(),
        student_id: student.id,
        subject_id: subject.id,
        semester: normalizedSemester,
        school_year: enrollmentSchoolYear,
        status: "enrolled",
        enrolledAt: Date.now(),
      };
      await run(
        db,
        `INSERT INTO enrollments (id, student_id, subject_id, semester, school_year, status, enrolledAt) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          enrollment.id,
          enrollment.student_id,
          enrollment.subject_id,
          enrollment.semester,
          enrollment.school_year,
          enrollment.status,
          enrollment.enrolledAt,
        ],
      );
      assignments.push({
        ...enrollment,
        subject: {
          id: subject.id,
          code: subject.code,
          title: subject.title,
          units: subject.units,
          schedule: subject.schedule,
          room: subject.room,
          instructor: subject.instructor,
          program_code: subject.program_code,
          year_level: subject.year_level,
          semester: subject.semester,
        },
      });
    }
  }

  await createOrUpdateStudentAccount(db, student.id);

  res.status(200).json(assignments);
});

app.get("/api/grades", async (req, res) => {
  const { subjectId, studentId } = req.query;
  const requestRole = getRequestUserRole(req);
  const requestUserId = getRequestUserId(req);

  const conditions = [];
  const params = [];

  if (subjectId) {
    conditions.push("g.subject_id = ?");
    params.push(String(subjectId));
  }
  if (studentId) {
    conditions.push("g.student_id = ?");
    params.push(String(studentId));
  }

  if (requestRole === "student") {
    if (!studentId || String(studentId) !== requestUserId) {
      return res.status(403).json({ error: "Students may only view their own grades." });
    }
  }

  if (requestRole === "faculty") {
    conditions.push("g.subject_id IN (SELECT subject_id FROM faculty_assignments WHERE faculty_id = ?)");
    params.push(requestUserId);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await all(
    db,
    `SELECT g.id,
            g.student_id as studentId,
            g.subject_id as subjectId,
            g.grade,
            g.activity_average as activityAverage,
            g.quiz_average as quizAverage,
            g.exam_average as examAverage,
            g.final_grade as finalGrade,
            g.remarks,
            g.submittedAt,
            s.code as subjectCode,
            s.title as subjectTitle,
            st.firstName as studentFirstName,
            st.lastName as studentLastName
     FROM grades g
     JOIN subjects s ON s.id = g.subject_id
     JOIN students st ON st.id = g.student_id
     JOIN enrollments e ON e.student_id = g.student_id AND e.subject_id = g.subject_id
     ${where}
     ORDER BY g.submittedAt DESC`,
    params,
  );
  res.json(rows);
});

app.post("/api/grades", async (req, res) => {
  if (!requireFacultyOrRegistrarRole(req, res)) return;
  const { studentId, subjectId, grade, remarks } = req.body;
  if (!studentId || !subjectId || grade === undefined) {
    return res.status(400).json({ error: "studentId, subjectId, and grade are required" });
  }
  if (getRequestUserRole(req) === "faculty") {
    const allowed = await verifyFacultyAssignment(req, subjectId);
    if (!allowed) {
      return res.status(403).json({ error: "You are not assigned to this subject." });
    }
  }

  const existing = await get(db, "SELECT * FROM grades WHERE student_id = ? AND subject_id = ?", [studentId, subjectId]);
  if (existing) {
    await run(
      db,
      `UPDATE grades SET grade = ?, final_grade = ?, activity_average = ?, quiz_average = ?, exam_average = ?, remarks = ?, faculty_id = ?, submittedAt = ? WHERE id = ?`,
      [Number(grade), Number(grade), 0, 0, 0, remarks || null, getRequestUserId(req), Date.now(), existing.id],
    );
    const updated = await get(
      db,
      `SELECT id, student_id as studentId, subject_id as subjectId, grade, activity_average as activityAverage, quiz_average as quizAverage, exam_average as examAverage, final_grade as finalGrade, remarks, submittedAt FROM grades WHERE id = ?`,
      [existing.id],
    );
    return res.json(updated);
  }
  const entry = {
    id: generateUUID(),
    studentId: String(studentId),
    subjectId: String(subjectId),
    grade: Number(grade),
    remarks: remarks ? String(remarks).trim() : null,
    submittedAt: Date.now(),
  };
  await run(
    db,
    `INSERT INTO grades (id, student_id, subject_id, faculty_id, grade, final_grade, activity_average, quiz_average, exam_average, remarks, submittedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [entry.id, entry.studentId, entry.subjectId, getRequestUserId(req), entry.grade, entry.grade, 0, 0, 0, entry.remarks, entry.submittedAt],
  );
  res.status(201).json(entry);
});

app.delete("/api/grades", async (req, res) => {
  if (!requireFacultyOrRegistrarRole(req, res)) return;
  const { studentId, subjectId } = req.query;
  if (!studentId || !subjectId) return res.status(400).json({ error: "studentId and subjectId are required" });
  if (getRequestUserRole(req) === "faculty") {
    const allowed = await verifyFacultyAssignment(req, subjectId);
    if (!allowed) {
      return res.status(403).json({ error: "You are not assigned to this subject." });
    }
  }
  await run(db, "DELETE FROM grades WHERE student_id = ? AND subject_id = ?", [String(studentId), String(subjectId)]);
  res.status(204).end();
});

app.get("/api/grade-components", async (req, res) => {
  const { subjectId, studentId } = req.query;
  if (!subjectId) {
    return res.status(400).json({ error: "subjectId is required" });
  }

  const requestRole = getRequestUserRole(req);
  const requestUserId = getRequestUserId(req);

  if (requestRole === "student") {
    if (!studentId || String(studentId) !== requestUserId) {
      return res.status(403).json({ error: "Students may only view their own grade components." });
    }
  }

  if (requestRole === "faculty") {
    const assigned = await verifyFacultyAssignment(req, subjectId);
    if (!assigned) {
      return res.status(403).json({ error: "You are not assigned to this subject." });
    }
  }

  const activityRows = await all(
    db,
    `SELECT id, student_id AS studentId, subject_id AS subjectId, faculty_id AS facultyId, label, score, recorded_at AS recordedAt, updated_at AS updatedAt
     FROM activities
     WHERE subject_id = ? ${studentId ? "AND student_id = ?" : ""}
     ORDER BY label ASC`,
    studentId ? [String(subjectId), String(studentId)] : [String(subjectId)],
  );

  const quizRows = await all(
    db,
    `SELECT id, student_id AS studentId, subject_id AS subjectId, faculty_id AS facultyId, label, score, recorded_at AS recordedAt, updated_at AS updatedAt
     FROM quizzes
     WHERE subject_id = ? ${studentId ? "AND student_id = ?" : ""}
     ORDER BY label ASC`,
    studentId ? [String(subjectId), String(studentId)] : [String(subjectId)],
  );

  const examRows = await all(
    db,
    `SELECT id, student_id AS studentId, subject_id AS subjectId, faculty_id AS facultyId, label, score, recorded_at AS recordedAt, updated_at AS updatedAt
     FROM exams
     WHERE subject_id = ? ${studentId ? "AND student_id = ?" : ""}
     ORDER BY label ASC`,
    studentId ? [String(subjectId), String(studentId)] : [String(subjectId)],
  );

  const grouped = {};
  const addRows = (rows, key) => {
    for (const row of rows) {
      if (!grouped[row.studentId]) {
        grouped[row.studentId] = {
          studentId: row.studentId,
          subjectId: row.subjectId,
          activities: [],
          quizzes: [],
          exams: [],
          activityAverage: 0,
          quizAverage: 0,
          examAverage: 0,
          finalGrade: 0,
        };
      }
      grouped[row.studentId][key].push(row);
    }
  };

  addRows(activityRows, "activities");
  addRows(quizRows, "quizzes");
  addRows(examRows, "exams");

  const summaries = Object.values(grouped).map((record) => {
    const activityAverage = Number(calculateGradeAverage(record.activities).toFixed(2));
    const quizAverage = Number(calculateGradeAverage(record.quizzes).toFixed(2));
    const examAverage = Number(calculateGradeAverage(record.exams).toFixed(2));
    const finalGrade = Number(((activityAverage * 0.3) + (quizAverage * 0.3) + (examAverage * 0.4)).toFixed(2));
    return {
      ...record,
      activityAverage,
      quizAverage,
      examAverage,
      finalGrade,
    };
  });

  if (studentId) {
    return res.json(summaries[0] || {
      studentId: String(studentId),
      subjectId: String(subjectId),
      activities: [],
      quizzes: [],
      exams: [],
      activityAverage: 0,
      quizAverage: 0,
      examAverage: 0,
      finalGrade: 0,
    });
  }

  res.json({ subjectId: String(subjectId), students: summaries });
});

app.post("/api/grade-components/batch", async (req, res) => {
  if (!requireFacultyOrRegistrarRole(req, res)) return;
  const { studentId, subjectId, activities, quizzes, exams } = req.body;

  if (!studentId || !subjectId) {
    return res.status(400).json({ error: "studentId and subjectId are required" });
  }
  if (getRequestUserRole(req) === "faculty") {
    const assigned = await verifyFacultyAssignment(req, subjectId);
    if (!assigned) {
      return res.status(403).json({ error: "You are not assigned to this subject." });
    }
  }

  const normalizedActivities = Array.isArray(activities) ? activities : [];
  const normalizedQuizzes = Array.isArray(quizzes) ? quizzes : [];
  const normalizedExams = Array.isArray(exams) ? exams : [];
  const facultyId = getRequestUserId(req);
  const now = Date.now();

  await run(db, "DELETE FROM activities WHERE student_id = ? AND subject_id = ?", [String(studentId), String(subjectId)]);
  await run(db, "DELETE FROM quizzes WHERE student_id = ? AND subject_id = ?", [String(studentId), String(subjectId)]);
  await run(db, "DELETE FROM exams WHERE student_id = ? AND subject_id = ?", [String(studentId), String(subjectId)]);

  const insertComponent = async (table, item) => {
    if (!item || !item.label || item.score === undefined || item.score === null || Number.isNaN(Number(item.score))) {
      return;
    }
    await run(
      db,
      `INSERT INTO ${table} (id, student_id, subject_id, faculty_id, label, score, recorded_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [generateUUID(), String(studentId), String(subjectId), facultyId, String(item.label), Number(item.score), now, now],
    );
  };

  for (const item of normalizedActivities) {
    await insertComponent("activities", item);
  }
  for (const item of normalizedQuizzes) {
    await insertComponent("quizzes", item);
  }
  for (const item of normalizedExams) {
    await insertComponent("exams", item);
  }

  const summary = await computeAndStoreFinalGrade(String(studentId), String(subjectId), facultyId);
  return res.json(summary);
});

app.get("/api/attendance", async (req, res) => {
  const subjectId = req.query.subjectId ? String(req.query.subjectId) : null;
  const date = req.query.date ? String(req.query.date) : null;
  if (!subjectId || !date) return res.status(400).json({ error: "subjectId and date are required" });
  const rows = await all(
    db,
    `SELECT id,
            student_id AS studentId,
            subject_id AS subjectId,
            date,
            status,
            updatedAt
     FROM attendance
     WHERE subject_id = ? AND date = ?
     ORDER BY student_id`,
    [subjectId, date],
  );
  res.json(rows);
});

app.post("/api/attendance", async (req, res) => {
  const { studentId, subjectId, date, status } = req.body;
  if (!studentId || !subjectId || !date || !status) {
    return res.status(400).json({ error: "studentId, subjectId, date, and status are required" });
  }
  const existing = await get(
    db,
    "SELECT * FROM attendance WHERE student_id = ? AND subject_id = ? AND date = ?",
    [studentId, subjectId, date],
  );
  if (existing) {
    await run(
      db,
      "UPDATE attendance SET status = ?, updatedAt = ? WHERE id = ?",
      [String(status), Date.now(), existing.id],
    );
    const updated = await get(
      db,
      "SELECT id, student_id AS studentId, subject_id AS subjectId, date, status, updatedAt FROM attendance WHERE id = ?",
      [existing.id],
    );
    return res.json(updated);
  }

  const record = {
    id: generateUUID(),
    studentId: String(studentId),
    subjectId: String(subjectId),
    date: String(date),
    status: String(status),
    updatedAt: Date.now(),
  };
  await run(
    db,
    "INSERT INTO attendance (id, student_id, subject_id, date, status, updatedAt) VALUES (?, ?, ?, ?, ?, ?)",
    [record.id, record.studentId, record.subjectId, record.date, record.status, record.updatedAt],
  );
  res.status(201).json(record);
});

app.get("/api/accounts", async (req, res) => {
  const studentId = req.query.studentId ? String(req.query.studentId) : null;
  if (studentId) {
    const row = await get(db, "SELECT * FROM accounts WHERE id = ?", [studentId]);
    return res.json(row ? [row] : []);
  }
  const rows = await all(db, "SELECT * FROM accounts ORDER BY name");
  res.json(rows);
});

app.get("/api/accounts/:studentId", async (req, res) => {
  const row = await get(db, "SELECT * FROM accounts WHERE id = ?", [req.params.studentId]);
  if (!row) return res.status(404).json({ error: "Account not found" });
  res.json(row);
});

app.put("/api/accounts/:studentId/pay", async (req, res) => {
  const existing = await get(db, "SELECT * FROM accounts WHERE id = ?", [req.params.studentId]);
  if (!existing) {
    return res.status(404).json({ error: "Account not found" });
  }
  await run(db, "UPDATE accounts SET paid = assessed, balance = 0 WHERE id = ?", [req.params.studentId]);
  const updated = await get(db, "SELECT * FROM accounts WHERE id = ?", [req.params.studentId]);
  res.json(updated);
});

app.get("/api/clearances", async (req, res) => {
  const studentId = req.query.studentId ? String(req.query.studentId) : null;
  const semester = req.query.semester ? String(req.query.semester) : null;
  const conditions = [];
  const params = [];
  if (studentId) {
    conditions.push("studentId = ?");
    params.push(studentId);
  }
  if (semester) {
    conditions.push("semester = ?");
    params.push(semester);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await all(
    db,
    `SELECT * FROM clearances ${where} ORDER BY issuedAt DESC`,
    params,
  );
  res.json(rows);
});

app.post("/api/clearances", async (req, res) => {
  const { studentId, issuedBy, semester } = req.body;
  if (!studentId || !issuedBy || !semester) {
    return res.status(400).json({ error: "studentId, issuedBy, and semester are required" });
  }

  const account = await get(db, "SELECT * FROM accounts WHERE id = ?", [studentId]);
  if (!account) {
    return res.status(404).json({ error: "Account not found" });
  }
  if (account.balance > 0) {
    return res.status(400).json({ error: "Account balance must be zero to issue clearance" });
  }

  const existing = await get(
    db,
    "SELECT * FROM clearances WHERE studentId = ? AND semester = ? AND status = 'issued'",
    [studentId, semester],
  );
  if (existing) {
    return res.status(400).json({ error: "Clearance already issued for this semester" });
  }

  const student = await get(db, "SELECT * FROM students WHERE studentId = ?", [studentId]);
  const entry = {
    id: generateUUID(),
    studentId: String(studentId),
    studentName: student ? `${student.firstName} ${student.lastName}` : account.name,
    program: account.program || "",
    amountCleared: account.paid,
    referenceNumber: `FC-${new Date().getFullYear()}-${Math.floor(Math.random() * 9000 + 1000)}`,
    issuedAt: new Date().toISOString(),
    issuedBy: String(issuedBy),
    semester: String(semester),
    status: "issued",
    createdAt: new Date().toISOString(),
  };
  await run(
    db,
    `INSERT INTO clearances (id, studentId, studentName, program, amountCleared, referenceNumber, issuedAt, issuedBy, semester, status, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.id,
      entry.studentId,
      entry.studentName,
      entry.program,
      entry.amountCleared,
      entry.referenceNumber,
      entry.issuedAt,
      entry.issuedBy,
      entry.semester,
      entry.status,
      entry.createdAt,
    ],
  );
  res.status(201).json(entry);
});

app.patch("/api/clearances/:id", async (req, res) => {
  const existing = await get(db, "SELECT * FROM clearances WHERE id = ?", [req.params.id]);
  if (!existing) return res.status(404).json({ error: "Clearance not found" });
  const status = req.body.status ? String(req.body.status) : existing.status;
  await run(db, "UPDATE clearances SET status = ? WHERE id = ?", [status, req.params.id]);
  const updated = await get(db, "SELECT * FROM clearances WHERE id = ?", [req.params.id]);
  res.json(updated);
});

app.get("/api/payments", async (req, res) => {
  const studentId = req.query.studentId ? String(req.query.studentId) : null;
  const rows = studentId
    ? await all(db, "SELECT * FROM payments WHERE studentId = ? ORDER BY createdAt DESC", [studentId])
    : await all(db, "SELECT * FROM payments ORDER BY createdAt DESC");
  res.json(rows);
});

app.post("/api/payments", async (req, res) => {
  const { studentId, amount, checkoutUrl, referenceNumber, status, description, createdAt } = req.body;
  if (!studentId || amount === undefined || !checkoutUrl || !referenceNumber || !status) {
    return res.status(400).json({ error: "studentId, amount, checkoutUrl, referenceNumber, and status are required" });
  }

  const entry = {
    id: generateUUID(),
    studentId: String(studentId),
    amount: Number(amount),
    checkoutUrl: String(checkoutUrl),
    referenceNumber: String(referenceNumber),
    status: String(status),
    description: String(description || ""),
    createdAt: String(createdAt || new Date().toISOString()),
    updatedAt: new Date().toISOString(),
  };

  const columns = Object.keys(entry);
  const placeholders = columns.map(() => "?").join(", ");
  const values = Object.values(entry);

  await run(
    db,
    `INSERT INTO payments (${columns.join(", ")}) VALUES (${placeholders})`,
    values,
  );

  const student = await get(db, "SELECT * FROM students WHERE studentId = ?", [entry.studentId]);
  if (student) {
    await createOrUpdateStudentAccount(db, student.id);
    if (entry.status === "paid") {
      await adjustAccountForPayment(db, entry.studentId, entry.amount, entry.amount);
    }
  }

  res.status(201).json(entry);
});

app.put("/api/payments/:id", async (req, res) => {
  const existing = await get(db, "SELECT * FROM payments WHERE id = ?", [req.params.id]);
  if (!existing) return res.status(404).json({ error: "Payment not found" });
  const status = req.body.status ? String(req.body.status) : existing.status;
  const updatedAt = new Date().toISOString();
  await run(db, "UPDATE payments SET status = ?, updatedAt = ? WHERE id = ?", [status, updatedAt, req.params.id]);

  if (existing.status !== status) {
    const delta = status === "paid" && existing.status !== "paid" ? Number(existing.amount) : status !== "paid" && existing.status === "paid" ? -Number(existing.amount) : 0;
    if (delta !== 0) {
      await adjustAccountForPayment(db, existing.studentId, Number(existing.amount), delta);
    }
  }

  const updated = await get(db, "SELECT * FROM payments WHERE id = ?", [req.params.id]);
  res.json(updated);
});

// Notifications endpoints
app.get("/api/announcements", async (req, res) => {
  const rows = await all(db, "SELECT * FROM announcements ORDER BY pinned DESC, createdAt DESC");
  res.json(rows);
});

app.post("/api/announcements", async (req, res) => {
  const { title, body, category, audience, pinned, authorName, authorRole } = req.body;
  if (!title || !body || !category || !audience || !authorName || !authorRole) {
    return res.status(400).json({ error: "title, body, category, audience, authorName, and authorRole are required" });
  }

  const announcement = {
    id: generateUUID(),
    title: String(title).trim(),
    body: String(body).trim(),
    category: String(category).trim(),
    audience: String(audience).trim(),
    pinned: pinned ? 1 : 0,
    authorName: String(authorName).trim(),
    authorRole: String(authorRole).trim(),
    createdAt: Date.now(),
  };

  await run(
    db,
    `INSERT INTO announcements (id, title, body, category, audience, pinned, authorName, authorRole, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      announcement.id,
      announcement.title,
      announcement.body,
      announcement.category,
      announcement.audience,
      announcement.pinned,
      announcement.authorName,
      announcement.authorRole,
      announcement.createdAt,
    ],
  );

  res.status(201).json(announcement);
});

app.patch("/api/announcements/:id", async (req, res) => {
  const existing = await get(db, "SELECT * FROM announcements WHERE id = ?", [req.params.id]);
  if (!existing) return res.status(404).json({ error: "Announcement not found" });

  const pinned = req.body.pinned !== undefined ? (req.body.pinned ? 1 : 0) : existing.pinned;
  await run(db, "UPDATE announcements SET pinned = ? WHERE id = ?", [pinned, req.params.id]);
  const updated = await get(db, "SELECT * FROM announcements WHERE id = ?", [req.params.id]);
  res.json(updated);
});

app.delete("/api/announcements/:id", async (req, res) => {
  await run(db, "DELETE FROM announcements WHERE id = ?", [req.params.id]);
  res.status(204).end();
});

app.get("/api/notifications", async (req, res) => {
  const userId = req.query.userId ? String(req.query.userId) : null;
  if (!userId) return res.status(400).json({ error: "userId is required" });

  const rows = await all(
    db,
    "SELECT * FROM notifications WHERE userId = ? ORDER BY createdAt DESC",
    [userId],
  );
  res.json(rows);
});

app.post("/api/notifications", async (req, res) => {
  const { userId, type, title, message, relatedId } = req.body;
  if (!userId || !type || !title || !message) {
    return res.status(400).json({ error: "userId, type, title, and message are required" });
  }

  const notification = {
    id: generateUUID(),
    userId: String(userId),
    type: String(type),
    title: String(title).trim(),
    message: String(message).trim(),
    read: 0,
    createdAt: Date.now(),
    relatedId: relatedId ? String(relatedId) : null,
  };

  await run(
    db,
    `INSERT INTO notifications (id, userId, type, title, message, read, createdAt, relatedId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      notification.id,
      notification.userId,
      notification.type,
      notification.title,
      notification.message,
      notification.read,
      notification.createdAt,
      notification.relatedId,
    ],
  );

  res.status(201).json(notification);
});

app.patch("/api/notifications/:id/read", async (req, res) => {
  const notification = await get(db, "SELECT * FROM notifications WHERE id = ?", [req.params.id]);
  if (!notification) return res.status(404).json({ error: "Notification not found" });

  await run(db, "UPDATE notifications SET read = 1 WHERE id = ?", [req.params.id]);
  const updated = await get(db, "SELECT * FROM notifications WHERE id = ?", [req.params.id]);
  res.json(updated);
});

app.delete("/api/notifications", async (req, res) => {
  const userId = req.query.userId ? String(req.query.userId) : null;
  if (!userId) return res.status(400).json({ error: "userId is required" });

  await run(db, "DELETE FROM notifications WHERE userId = ?", [userId]);
  res.status(204).end();
});

// Get all users/staff members (admin endpoint)
app.get("/api/users", async (req, res) => {
  if (!requireRegistrarOrAdminRole(req, res)) return;

  const { role, status } = req.query;
  const filters = [];
  const params = [];

  if (role) {
    filters.push("LOWER(role) = LOWER(?)");
    params.push(String(role));
  }
  if (status) {
    filters.push("LOWER(status) = LOWER(?)");
    params.push(String(status));
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const rows = await all(
    db,
    `SELECT id, name, email, username, role, status, department, createdAt FROM users ${where} ORDER BY name ASC`,
    params,
  );
  res.json(rows);
});

app.get("/api/faculty", async (req, res) => {
  if (!requireRegistrarOrAdminRole(req, res)) return;

  const { status } = req.query;
  const filters = ["role = 'faculty'"];
  const params = [];

  if (status) {
    filters.push("LOWER(status) = LOWER(?)");
    params.push(String(status));
  }

  const where = `WHERE ${filters.join(" AND ")}`;
  const rows = await all(
    db,
    `SELECT id, name, email, username, role, status, department, createdAt FROM users ${where} ORDER BY name ASC`,
    params,
  );
  res.json(rows);
});

app.get("/api/programs", async (req, res) => {
  const rows = await all(db, "SELECT code, name FROM programs ORDER BY name ASC");
  res.json(rows);
});

// Get dashboard statistics (admin endpoint)
app.get("/api/stats/summary", async (req, res) => {
  try {
    // Count active students
    const totalStudents = await get(
      db,
      "SELECT COUNT(*) as count FROM students WHERE status = 'approved'"
    );
    
    // Count faculty
    const totalFaculty = await get(
      db,
      "SELECT COUNT(*) as count FROM users WHERE LOWER(role) = 'faculty' AND status = 'active'"
    );
    
    // Count finance staff
    const financeStaff = await get(
      db,
      "SELECT COUNT(*) as count FROM users WHERE LOWER(role) = 'finance' AND status = 'active'"
    );
    
    // Count registrar staff
    const registrarStaff = await get(
      db,
      "SELECT COUNT(*) as count FROM users WHERE LOWER(role) = 'registrar' AND status = 'active'"
    );
    
    // Count pending applications
    const pendingApplications = await get(
      db,
      "SELECT COUNT(*) as count FROM students WHERE status = 'pending'"
    );
    
    // Count approved applications
    const approvedApplications = await get(
      db,
      "SELECT COUNT(*) as count FROM students WHERE status = 'approved'"
    );
    
    // Count enrolled students in current enrollments
    const enrolledStudents = await get(
      db,
      "SELECT COUNT(DISTINCT student_id) as count FROM enrollments WHERE status = 'enrolled'"
    );
    
    // Count active users (students + staff)
    const staffCount = await get(
      db,
      "SELECT COUNT(*) as count FROM users WHERE status = 'active'"
    );
    const activeStudents = totalStudents.count || 0;
    const activeStaff = staffCount.count || 0;
    const activeUsers = activeStudents + activeStaff;

    // Get program enrollment distribution
    const programEnrollments = await all(
      db,
      `SELECT program_code, COUNT(DISTINCT studentId) as count FROM students WHERE status = 'approved' GROUP BY program_code ORDER BY count DESC`
    );

    res.json({
      totalStudents: totalStudents.count || 0,
      totalFaculty: totalFaculty.count || 0,
      totalRegistrar: registrarStaff.count || 0,
      totalFinance: financeStaff.count || 0,
      pendingApplications: pendingApplications.count || 0,
      approvedApplications: approvedApplications.count || 0,
      enrolledStudents: enrolledStudents.count || 0,
      activeUsers: activeUsers,
      programEnrollments: programEnrollments.map(p => ({
        program: p.program_code,
        count: p.count,
      })) || [],
    });
  } catch (error) {
    console.error("Error fetching statistics:", error);
    res.status(500).json({ error: "Failed to fetch statistics" });
  }
});

// ============ ROLE-BASED INTEGRATION ENDPOINTS ============

// Student Dashboard - Get enrolled subjects with grades and balance
app.get("/api/student/dashboard", async (req, res) => {
  try {
    const studentId = getRequestUserId(req);
    if (!studentId) {
      return res.status(400).json({ error: "Student ID is required." });
    }

    const student = await get(db, "SELECT id, studentId, firstName, lastName, program_code, year_level, semester, academicYear, status FROM students WHERE id = ?", [studentId]);
    if (!student) {
      return res.status(404).json({ error: "Student not found." });
    }

    // Get enrolled subjects with faculty and grades
    const enrolledSubjects = await all(
      db,
      `SELECT s.id, s.code, s.title, s.units, s.schedule, s.room, s.semester, s.academicYear,
              u.name AS facultyName, u.email AS facultyEmail,
              g.grade, g.final_grade, g.activity_average, g.quiz_average, g.exam_average
       FROM enrollments e
       JOIN subjects s ON e.subject_id = s.id
       LEFT JOIN faculty_assignments fa ON fa.subject_id = s.id
       LEFT JOIN users u ON u.id = fa.faculty_id
       LEFT JOIN grades g ON g.student_id = e.student_id AND g.subject_id = e.subject_id
       WHERE e.student_id = ? AND e.status = 'enrolled'
       ORDER BY s.semester, s.code`,
      [studentId]
    );

    // Get student balance/account
    const account = await get(db, "SELECT * FROM accounts WHERE id = ?", [student.studentId]);
    const balance = account ? account.balance : 0;

    // Get payment history
    const payments = await all(
      db,
      `SELECT id, amount, status, description, createdAt FROM payments WHERE studentId = ? ORDER BY createdAt DESC LIMIT 10`,
      [student.studentId]
    );

    res.json({
      student: {
        id: student.id,
        studentId: student.studentId,
        name: `${student.firstName} ${student.lastName}`,
        program: student.program_code,
        yearLevel: student.year_level,
        semester: student.semester,
        academicYear: student.academicYear,
        status: student.status,
      },
      enrolledSubjects,
      account: {
        balance,
        assessed: account ? account.assessed : 0,
        paid: account ? account.paid : 0,
      },
      recentPayments: payments,
    });
  } catch (error) {
    console.error("Error fetching student dashboard:", error);
    res.status(500).json({ error: "Failed to fetch dashboard data." });
  }
});

// Student Eligibility Check
app.get("/api/student/eligibility", async (req, res) => {
  try {
    const studentId = getRequestUserId(req);
    if (!studentId) {
      return res.status(400).json({ error: "Student ID is required." });
    }

    const student = await get(db, "SELECT id, status FROM students WHERE id = ?", [studentId]);
    if (!student) {
      return res.status(404).json({ error: "Student not found." });
    }

    res.json({
      isEligible: student.status === "approved",
      status: student.status,
      canAccessDashboard: student.status === "approved",
    });
  } catch (error) {
    console.error("Error checking student eligibility:", error);
    res.status(500).json({ error: "Failed to check eligibility." });
  }
});

// Registrar - Get Pending Student Approvals
app.get("/api/registrar/pending-approvals", async (req, res) => {
  try {
    const role = getRequestUserRole(req);
    if (role !== "registrar" && role !== "admin") {
      return res.status(403).json({ error: "Registrar role required." });
    }

    const pendingStudents = await all(
      db,
      `SELECT id, studentId, firstName, lastName, email, program_code, year_level, 
              status, submittedAt, reviewNote
       FROM students
       WHERE status IN ('pending', 'reviewing')
       ORDER BY submittedAt ASC`
    );

    res.json(pendingStudents);
  } catch (error) {
    console.error("Error fetching pending approvals:", error);
    res.status(500).json({ error: "Failed to fetch pending approvals." });
  }
});

// Registrar - Approve Student and Auto-Assign Subjects
app.post("/api/registrar/approve-student", async (req, res) => {
  try {
    const role = getRequestUserRole(req);
    if (role !== "registrar" && role !== "admin") {
      return res.status(403).json({ error: "Registrar role required." });
    }

    const { studentId, reviewNote } = req.body;
    if (!studentId) {
      return res.status(400).json({ error: "Student ID is required." });
    }

    const student = await get(db, "SELECT id, program_code, year_level, semester FROM students WHERE id = ?", [studentId]);
    if (!student) {
      return res.status(404).json({ error: "Student not found." });
    }

    // Update student status to approved
    await run(
      db,
      `UPDATE students SET status = 'approved', reviewedAt = ?, reviewNote = ? WHERE id = ?`,
      [new Date().toISOString(), reviewNote || null, studentId]
    );

    // Auto-assign subjects for this student's program, year level, and semester
    const subjectsToAssign = await all(
      db,
      `SELECT id, semester FROM subjects 
       WHERE program_code = ? AND year_level = ? AND semester = ?`,
      [student.program_code, student.year_level, student.semester]
    );

    const enrollmentPromises = subjectsToAssign.map(subject =>
      run(
        db,
        `INSERT OR IGNORE INTO enrollments (id, student_id, subject_id, semester, school_year, status, enrolledAt)
         VALUES (?, ?, ?, ?, ?, 'enrolled', ?)`,
        [
          generateUUID(),
          studentId,
          subject.id,
          subject.semester,
          `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
          Date.now(),
        ]
      )
    );

    await Promise.all(enrollmentPromises);

    res.json({
      success: true,
      message: `Student ${studentId} approved and enrolled in ${subjectsToAssign.length} subjects.`,
      subjectsAssigned: subjectsToAssign.length,
    });
  } catch (error) {
    console.error("Error approving student:", error);
    res.status(500).json({ error: "Failed to approve student." });
  }
});

// Registrar - Reject Student Application
app.post("/api/registrar/reject-student", async (req, res) => {
  try {
    const role = getRequestUserRole(req);
    if (role !== "registrar" && role !== "admin") {
      return res.status(403).json({ error: "Registrar role required." });
    }

    const { studentId, rejectionNote } = req.body;
    if (!studentId) {
      return res.status(400).json({ error: "Student ID is required." });
    }

    const student = await get(db, "SELECT id, status FROM students WHERE id = ?", [studentId]);
    if (!student) {
      return res.status(404).json({ error: "Student not found." });
    }

    // Update student status to rejected
    await run(
      db,
      `UPDATE students SET status = 'rejected', reviewedAt = ?, reviewNote = ? WHERE id = ?`,
      [new Date().toISOString(), reviewNote || null, studentId]
    );

    res.json({
      success: true,
      message: `Student ${studentId} registration rejected.`,
      status: "rejected",
    });
  } catch (error) {
    console.error("Error rejecting student:", error);
    res.status(500).json({ error: "Failed to reject student." });
  }
});

// Faculty - Get Assigned Subjects with Students (using faculty_id)
app.get("/api/faculty/assigned-subjects", async (req, res) => {
  try {
    const facultyId = getRequestUserId(req);
    if (!facultyId) {
      return res.status(400).json({ error: "Faculty ID is required." });
    }

    // Get all subjects assigned to this faculty via faculty_id field
    const assignedSubjects = await all(
      db,
      `SELECT s.id, s.code, s.title, s.units, s.program_code, s.year_level, s.semester, s.schedule, s.room
       FROM subjects s
       WHERE s.faculty_id = ?
       ORDER BY s.semester, s.code`,
      [facultyId]
    );

    // Get enrollment count for each subject
    const subjectsWithEnrollments = await Promise.all(
      assignedSubjects.map(async (subject) => {
        const enrollment = await get(
          db,
          `SELECT COUNT(*) as count FROM enrollments WHERE subject_id = ? AND status = 'enrolled'`,
          [subject.id]
        );
        return {
          ...subject,
          enrolledStudents: enrollment?.count || 0,
        };
      })
    );

    res.json(subjectsWithEnrollments);
  } catch (error) {
    console.error("Error fetching faculty assigned subjects:", error);
    res.status(500).json({ error: "Failed to fetch assigned subjects." });
  }
});

app.listen(PORT, () => {
  console.log(`BWEST backend listening on http://localhost:${PORT}`);
});
