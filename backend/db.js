import sqlite3 from "sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "bwest.db");

export function openDb() {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) reject(err);
      else resolve(db);
    });
  });
}

export function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

export function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

export function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

async function columnExists(db, table, column) {
  const rows = await all(db, `PRAGMA table_info(${table})`);
  return rows.some((row) => row.name === column);
}

async function addColumnIfMissing(db, table, column, type) {
  if (!(await columnExists(db, table, column))) {
    await run(db, `ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
}

export async function initDb(db) {
  await run(db, `PRAGMA foreign_keys = ON`);

  // Check if subjects table has old schema and needs migration
  const subjectsTableExists = await new Promise((resolve) => {
    db.all(`SELECT name FROM sqlite_master WHERE type='table' AND name='subjects'`, (err, rows) => {
      resolve(rows && rows.length > 0);
    });
  });

  if (subjectsTableExists) {
    const hasOldSchema = await columnExists(db, "subjects", "program");
    if (hasOldSchema) {
      // Drop old tables with old schema
      await run(db, `DROP TABLE IF EXISTS enrollments`);
      await run(db, `DROP TABLE IF EXISTS grades`);
      await run(db, `DROP TABLE IF EXISTS attendance`);
      await run(db, `DROP TABLE IF EXISTS faculty_assignments`);
      await run(db, `DROP TABLE IF EXISTS subjects`);
      
      // Also drop students table if it has old schema
      const studentsHasOldSchema = await columnExists(db, "students", "program");
      if (studentsHasOldSchema) {
        await run(db, `DROP TABLE IF EXISTS students`);
      }
    }
  }

  // Create programs table
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS programs (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    )`,
  );

  await run(
    db,
    `INSERT OR IGNORE INTO programs (code, name, createdAt) VALUES
      ('BSAIS', 'BSAIS', ?),
      ('BSTM', 'BSTM', ?),
      ('BSPA', 'BSPA', ?),
      ('BSENT', 'BS Entrepreneurship', ?),
      ('BSTLE', 'BSTLE', ?)`,
    [Date.now(), Date.now(), Date.now(), Date.now(), Date.now()],
  );

  // Create subjects table with proper curriculum structure
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      units INTEGER NOT NULL DEFAULT 3,
      program_code TEXT NOT NULL,
      year_level TEXT NOT NULL,
      semester TEXT NOT NULL,
      academicYear TEXT,
      schedule TEXT DEFAULT 'TBA',
      room TEXT DEFAULT 'TBA',
      instructor TEXT DEFAULT 'Faculty',
      faculty_id TEXT,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (program_code) REFERENCES programs(code),
      FOREIGN KEY (faculty_id) REFERENCES users(id)
    )`,
  );

  await addColumnIfMissing(db, "subjects", "academicYear", "TEXT");
  await addColumnIfMissing(db, "subjects", "faculty_id", "TEXT");

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      studentId TEXT UNIQUE NOT NULL,
      firstName TEXT NOT NULL,
      lastName TEXT NOT NULL,
      middleName TEXT,
      suffix TEXT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      gender TEXT,
      dob TEXT,
      age INTEGER,
      civilStatus TEXT,
      nationality TEXT,
      religion TEXT,
      educationLevel TEXT NOT NULL,
      program_code TEXT,
      year_level TEXT,
      semester TEXT,
      gradeLevel TEXT,
      strand TEXT,
      studentType TEXT,
      academicYear TEXT,
      section TEXT,
      previousSchool TEXT,
      lastGrade TEXT,
      contactNumber TEXT,
      city TEXT,
      province TEXT,
      zip TEXT,
      fatherName TEXT,
      fatherOccupation TEXT,
      fatherContact TEXT,
      motherName TEXT,
      motherOccupation TEXT,
      motherContact TEXT,
      guardianName TEXT,
      guardianOccupation TEXT,
      guardianContact TEXT,
      guardianRelation TEXT,
      parentName TEXT,
      parentContact TEXT,
      parentAddress TEXT,
      emergencyName TEXT,
      emergencyContact TEXT,
      emergencyAddress TEXT,
      emergencyRelation TEXT,
      address TEXT,
      status TEXT NOT NULL,
      submittedAt TEXT NOT NULL,
      reviewedAt TEXT,
      reviewNote TEXT,
      FOREIGN KEY (program_code) REFERENCES programs(code)
    )`,
  );
  await addColumnIfMissing(db, "students", "fatherName", "TEXT");
  await addColumnIfMissing(db, "students", "fatherOccupation", "TEXT");
  await addColumnIfMissing(db, "students", "fatherContact", "TEXT");
  await addColumnIfMissing(db, "students", "motherName", "TEXT");
  await addColumnIfMissing(db, "students", "motherOccupation", "TEXT");
  await addColumnIfMissing(db, "students", "motherContact", "TEXT");
  await addColumnIfMissing(db, "students", "guardianName", "TEXT");
  await addColumnIfMissing(db, "students", "guardianOccupation", "TEXT");
  await addColumnIfMissing(db, "students", "guardianContact", "TEXT");
  await addColumnIfMissing(db, "students", "guardianRelation", "TEXT");
  await addColumnIfMissing(db, "students", "emergencyAddress", "TEXT");
  await addColumnIfMissing(db, "students", "address", "TEXT");
  await addColumnIfMissing(db, "students", "program_code", "TEXT");
  await addColumnIfMissing(db, "students", "year_level", "TEXT");
  await addColumnIfMissing(db, "students", "educationLevel", "TEXT NOT NULL DEFAULT 'College'");
  await addColumnIfMissing(db, "students", "semester", "TEXT");
  
  // Add columns for student account creation
  await addColumnIfMissing(db, "students", "username", "TEXT");
  await addColumnIfMissing(db, "students", "password_hash", "TEXT");
  await addColumnIfMissing(db, "students", "first_login_required", "INTEGER DEFAULT 0");
  
  // Create unique index for username (can handle NULL values)
  await run(
    db,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_students_username ON students(username) WHERE username IS NOT NULL`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      username TEXT UNIQUE,
      password TEXT NOT NULL,
      password_hash TEXT,
      role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      department TEXT,
      createdAt TEXT NOT NULL
    )`,
  );
  await addColumnIfMissing(db, "users", "password_hash", "TEXT");
  
  // Temporarily disable foreign keys to delete dummy users that might be referenced
  await run(db, `PRAGMA foreign_keys = OFF`);
  await run(
    db,
    `DELETE FROM users WHERE id IN ('USR-ADMIN-001', 'USR-FAC-001', 'USR-FAC-002', 'USR-FIN-001', 'USR-REG-001')`,
  );
  await run(db, `PRAGMA foreign_keys = ON`);

  // Seed a default admin account if none exists
  const existingAdmin = await get(db, "SELECT id FROM users WHERE LOWER(role) = 'admin' LIMIT 1");
  if (!existingAdmin) {
    const crypto = await import("crypto");
    const adminEmail = process.env.BWEST_ADMIN_EMAIL ?? "admin@bwest.local";
    const adminUsername = process.env.BWEST_ADMIN_USERNAME ?? "admin";
    const adminPassword = process.env.BWEST_ADMIN_PASSWORD ?? "Admin123!";

    await run(
      db,
      `INSERT INTO users (id, name, email, username, password, role, status, department, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), "Administrator", adminEmail, adminUsername, adminPassword, "admin", "active", null, new Date().toISOString()],
    );
  }

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS grades (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      faculty_id TEXT,
      grade REAL NOT NULL DEFAULT 0,
      activity_average REAL DEFAULT 0,
      quiz_average REAL DEFAULT 0,
      exam_average REAL DEFAULT 0,
      final_grade REAL NOT NULL DEFAULT 0,
      remarks TEXT,
      submittedAt INTEGER NOT NULL,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id),
      FOREIGN KEY (faculty_id) REFERENCES users(id)
    )`,
  );
  await addColumnIfMissing(db, "grades", "faculty_id", "TEXT");
  await addColumnIfMissing(db, "grades", "activity_average", "REAL DEFAULT 0");
  await addColumnIfMissing(db, "grades", "quiz_average", "REAL DEFAULT 0");
  await addColumnIfMissing(db, "grades", "exam_average", "REAL DEFAULT 0");
  await addColumnIfMissing(db, "grades", "final_grade", "REAL DEFAULT 0");

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      faculty_id TEXT,
      label TEXT NOT NULL,
      score REAL NOT NULL,
      recorded_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id),
      FOREIGN KEY (faculty_id) REFERENCES users(id),
      UNIQUE(student_id, subject_id, label)
    )`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS quizzes (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      faculty_id TEXT,
      label TEXT NOT NULL,
      score REAL NOT NULL,
      recorded_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id),
      FOREIGN KEY (faculty_id) REFERENCES users(id),
      UNIQUE(student_id, subject_id, label)
    )`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS exams (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      faculty_id TEXT,
      label TEXT NOT NULL,
      score REAL NOT NULL,
      recorded_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id),
      FOREIGN KEY (faculty_id) REFERENCES users(id),
      UNIQUE(student_id, subject_id, label)
    )`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL,
      updatedAt INTEGER NOT NULL,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id),
      UNIQUE(student_id, subject_id, date)
    )`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      program TEXT,
      year_level TEXT,
      semester TEXT,
      academicYear TEXT,
      assessed INTEGER NOT NULL,
      paid INTEGER NOT NULL,
      balance INTEGER NOT NULL
    )`,
  );

  const accountColumns = await all(db, "PRAGMA table_info(accounts)");
  const existingAccountColumns = accountColumns.map((column) => column.name);
  if (!existingAccountColumns.includes("year_level")) {
    await run(db, "ALTER TABLE accounts ADD COLUMN year_level TEXT");
  }
  if (!existingAccountColumns.includes("semester")) {
    await run(db, "ALTER TABLE accounts ADD COLUMN semester TEXT");
  }
  if (!existingAccountColumns.includes("academicYear")) {
    await run(db, "ALTER TABLE accounts ADD COLUMN academicYear TEXT");
  }

  await run(
    db,
    `DELETE FROM accounts WHERE id IN ('2021-00145', '2020-00892', '2022-00334', '2021-00567', '2023-00112', '2023-00245')
      AND name IN ('Juan Dela Cruz', 'Maria Garcia', 'Pedro Reyes', 'Ana Santos', 'Rico Mendoza', 'Lara Tan')`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS enrollments (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      semester TEXT NOT NULL,
      school_year TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'enrolled',
      enrolledAt INTEGER NOT NULL,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id),
      UNIQUE(student_id, subject_id, semester, school_year)
    )`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS faculty_assignments (
      id TEXT PRIMARY KEY,
      faculty_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      section_id TEXT,
      assigned_by TEXT NOT NULL,
      assigned_date TEXT NOT NULL,
      FOREIGN KEY (faculty_id) REFERENCES users(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id)
    )`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS clearances (
      id TEXT PRIMARY KEY,
      studentId TEXT NOT NULL,
      studentName TEXT NOT NULL,
      program TEXT,
      amountCleared INTEGER NOT NULL,
      referenceNumber TEXT NOT NULL,
      issuedAt TEXT NOT NULL,
      issuedBy TEXT NOT NULL,
      semester TEXT NOT NULL,
      status TEXT NOT NULL,
      createdAt TEXT NOT NULL
    )`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      studentId TEXT NOT NULL,
      amount REAL NOT NULL,
      checkoutUrl TEXT NOT NULL,
      referenceNumber TEXT NOT NULL,
      status TEXT NOT NULL,
      description TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0,
      createdAt INTEGER NOT NULL,
      relatedId TEXT
    )`,
  );

  await run(
    db,
    `CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL,
      audience TEXT NOT NULL DEFAULT 'all',
      pinned INTEGER NOT NULL DEFAULT 0,
      authorName TEXT NOT NULL,
      authorRole TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    )`,
  );

  // Insert BWEST College programs
  const existingPrograms = await all(db, "SELECT code FROM programs LIMIT 1");
  if (existingPrograms.length === 0) {
    const programs = [
      { code: "BSAIS", name: "BS in Accounting Information System" },
      { code: "BSTM", name: "BS in Tourism Management" },
      { code: "BSPA", name: "BS in Public Administration" },
      { code: "BSENT", name: "BS in Entrepreneurship" },
      { code: "BSTLE", name: "BS in Technology and Livelihood Education" },
    ];
    
    for (const program of programs) {
      await run(
        db,
        `INSERT OR IGNORE INTO programs (code, name, createdAt) VALUES (?, ?, ?)`,
        [program.code, program.name, Date.now()],
      );
    }
  }

  // Insert curriculum data
  const existingSubjects = await all(db, "SELECT id FROM subjects LIMIT 1");
  if (existingSubjects.length === 0) {
    const crypto = await import("crypto");
    const curriculumData = [
      // BSAIS - First Year - First Semester
      { code: "GEC101", title: "Purposive Communication", units: 3, program_code: "BSAIS", year_level: "1", semester: "1st Semester" },
      { code: "GEC102", title: "Understanding the Self", units: 3, program_code: "BSAIS", year_level: "1", semester: "1st Semester" },
      { code: "GEC103", title: "Mathematics in the Modern World", units: 3, program_code: "BSAIS", year_level: "1", semester: "1st Semester" },
      { code: "AC101", title: "Financial Accounting and Reporting", units: 3, program_code: "BSAIS", year_level: "1", semester: "1st Semester" },
      { code: "IS101", title: "Fundamentals of Information Systems", units: 3, program_code: "BSAIS", year_level: "1", semester: "1st Semester" },
      { code: "PE101", title: "PE 1", units: 2, program_code: "BSAIS", year_level: "1", semester: "1st Semester" },
      { code: "NSTP101", title: "NSTP 1", units: 3, program_code: "BSAIS", year_level: "1", semester: "1st Semester" },
      
      // BSAIS - First Year - Second Semester
      { code: "GEC201", title: "Readings in Philippine History", units: 3, program_code: "BSAIS", year_level: "1", semester: "2nd Semester" },
      { code: "GEC202", title: "Ethics", units: 3, program_code: "BSAIS", year_level: "1", semester: "2nd Semester" },
      { code: "ECON101", title: "Managerial Economics", units: 3, program_code: "BSAIS", year_level: "1", semester: "2nd Semester" },
      { code: "AC102", title: "Accounting Information Systems 1", units: 3, program_code: "BSAIS", year_level: "1", semester: "2nd Semester" },
      { code: "MATH101", title: "Business Mathematics", units: 3, program_code: "BSAIS", year_level: "1", semester: "2nd Semester" },
      { code: "PE102", title: "PE 2", units: 2, program_code: "BSAIS", year_level: "1", semester: "2nd Semester" },
      { code: "NSTP102", title: "NSTP 2", units: 3, program_code: "BSAIS", year_level: "1", semester: "2nd Semester" },
      
      // BSAIS - Second Year - First Semester
      { code: "AC201", title: "Intermediate Accounting 1", units: 3, program_code: "BSAIS", year_level: "2", semester: "1st Semester" },
      { code: "IS201", title: "Database Management Systems", units: 3, program_code: "BSAIS", year_level: "2", semester: "1st Semester" },
      { code: "LAW101", title: "Business Law", units: 3, program_code: "BSAIS", year_level: "2", semester: "1st Semester" },
      { code: "AC202", title: "Cost Accounting", units: 3, program_code: "BSAIS", year_level: "2", semester: "1st Semester" },
      { code: "PE201", title: "PE 3", units: 2, program_code: "BSAIS", year_level: "2", semester: "1st Semester" },
      
      // BSAIS - Second Year - Second Semester
      { code: "AC203", title: "Intermediate Accounting 2", units: 3, program_code: "BSAIS", year_level: "2", semester: "2nd Semester" },
      { code: "IS202", title: "Systems Analysis and Design", units: 3, program_code: "BSAIS", year_level: "2", semester: "2nd Semester" },
      { code: "TAX101", title: "Taxation", units: 3, program_code: "BSAIS", year_level: "2", semester: "2nd Semester" },
      { code: "AC204", title: "Auditing Principles", units: 3, program_code: "BSAIS", year_level: "2", semester: "2nd Semester" },
      { code: "PE202", title: "PE 4", units: 2, program_code: "BSAIS", year_level: "2", semester: "2nd Semester" },
      
      // BSTM - First Year - First Semester
      { code: "GEC101", title: "Purposive Communication", units: 3, program_code: "BSTM", year_level: "1", semester: "1st Semester" },
      { code: "GEC102", title: "Understanding the Self", units: 3, program_code: "BSTM", year_level: "1", semester: "1st Semester" },
      { code: "TM101", title: "Introduction to Tourism", units: 3, program_code: "BSTM", year_level: "1", semester: "1st Semester" },
      { code: "GEO101", title: "Tourism Geography", units: 3, program_code: "BSTM", year_level: "1", semester: "1st Semester" },
      { code: "PE101", title: "PE 1", units: 2, program_code: "BSTM", year_level: "1", semester: "1st Semester" },
      { code: "NSTP101", title: "NSTP 1", units: 3, program_code: "BSTM", year_level: "1", semester: "1st Semester" },
      
      // BSTM - First Year - Second Semester
      { code: "GEC201", title: "Readings in Philippine History", units: 3, program_code: "BSTM", year_level: "1", semester: "2nd Semester" },
      { code: "GEC202", title: "Ethics", units: 3, program_code: "BSTM", year_level: "1", semester: "2nd Semester" },
      { code: "TM102", title: "Tourism Planning and Development", units: 3, program_code: "BSTM", year_level: "1", semester: "2nd Semester" },
      { code: "TM103", title: "Philippine Culture and Tourism", units: 3, program_code: "BSTM", year_level: "1", semester: "2nd Semester" },
      { code: "PE102", title: "PE 2", units: 2, program_code: "BSTM", year_level: "1", semester: "2nd Semester" },
      { code: "NSTP102", title: "NSTP 2", units: 3, program_code: "BSTM", year_level: "1", semester: "2nd Semester" },
      
      // BSTM - Second Year - First Semester
      { code: "TM201", title: "Tour and Travel Management", units: 3, program_code: "BSTM", year_level: "2", semester: "1st Semester" },
      { code: "MKTG101", title: "Tourism Marketing", units: 3, program_code: "BSTM", year_level: "2", semester: "1st Semester" },
      { code: "TM202", title: "Event Management", units: 3, program_code: "BSTM", year_level: "2", semester: "1st Semester" },
      { code: "PE201", title: "PE 3", units: 2, program_code: "BSTM", year_level: "2", semester: "1st Semester" },
      
      // BSTM - Second Year - Second Semester
      { code: "TM203", title: "Sustainable Tourism", units: 3, program_code: "BSTM", year_level: "2", semester: "2nd Semester" },
      { code: "TM204", title: "Hospitality Management", units: 3, program_code: "BSTM", year_level: "2", semester: "2nd Semester" },
      { code: "TM205", title: "Tourism Operations", units: 3, program_code: "BSTM", year_level: "2", semester: "2nd Semester" },
      { code: "PE202", title: "PE 4", units: 2, program_code: "BSTM", year_level: "2", semester: "2nd Semester" },
      
      // BSPA - First Year - First Semester
      { code: "GEC102", title: "Understanding the Self", units: 3, program_code: "BSPA", year_level: "1", semester: "1st Semester" },
      { code: "GEC101", title: "Purposive Communication", units: 3, program_code: "BSPA", year_level: "1", semester: "1st Semester" },
      { code: "PA101", title: "Introduction to Public Administration", units: 3, program_code: "BSPA", year_level: "1", semester: "1st Semester" },
      { code: "POL101", title: "Philippine Government and Constitution", units: 3, program_code: "BSPA", year_level: "1", semester: "1st Semester" },
      { code: "PE101", title: "PE 1", units: 2, program_code: "BSPA", year_level: "1", semester: "1st Semester" },
      { code: "NSTP101", title: "NSTP 1", units: 3, program_code: "BSPA", year_level: "1", semester: "1st Semester" },
      
      // BSPA - First Year - Second Semester
      { code: "GEC202", title: "Ethics", units: 3, program_code: "BSPA", year_level: "1", semester: "2nd Semester" },
      { code: "GEC201", title: "Readings in Philippine History", units: 3, program_code: "BSPA", year_level: "1", semester: "2nd Semester" },
      { code: "PA102", title: "Public Policy", units: 3, program_code: "BSPA", year_level: "1", semester: "2nd Semester" },
      { code: "PA103", title: "Administrative Organization", units: 3, program_code: "BSPA", year_level: "1", semester: "2nd Semester" },
      { code: "PE102", title: "PE 2", units: 2, program_code: "BSPA", year_level: "1", semester: "2nd Semester" },
      { code: "NSTP102", title: "NSTP 2", units: 3, program_code: "BSPA", year_level: "1", semester: "2nd Semester" },
      
      // BSPA - Second Year - First Semester
      { code: "HR101", title: "Human Resource Management", units: 3, program_code: "BSPA", year_level: "2", semester: "1st Semester" },
      { code: "PA201", title: "Public Budgeting", units: 3, program_code: "BSPA", year_level: "2", semester: "1st Semester" },
      { code: "PA202", title: "Local Governance", units: 3, program_code: "BSPA", year_level: "2", semester: "1st Semester" },
      { code: "PE201", title: "PE 3", units: 2, program_code: "BSPA", year_level: "2", semester: "1st Semester" },
      
      // BSPA - Second Year - Second Semester
      { code: "PA203", title: "Public Finance", units: 3, program_code: "BSPA", year_level: "2", semester: "2nd Semester" },
      { code: "PA204", title: "Public Personnel Administration", units: 3, program_code: "BSPA", year_level: "2", semester: "2nd Semester" },
      { code: "LAW101", title: "Administrative Law", units: 3, program_code: "BSPA", year_level: "2", semester: "2nd Semester" },
      { code: "PE202", title: "PE 4", units: 2, program_code: "BSPA", year_level: "2", semester: "2nd Semester" },
      
      // BSENT - First Year - First Semester
      { code: "GEC102", title: "Understanding the Self", units: 3, program_code: "BSENT", year_level: "1", semester: "1st Semester" },
      { code: "GEC101", title: "Purposive Communication", units: 3, program_code: "BSENT", year_level: "1", semester: "1st Semester" },
      { code: "ENT101", title: "Introduction to Entrepreneurship", units: 3, program_code: "BSENT", year_level: "1", semester: "1st Semester" },
      { code: "MATH101", title: "Business Mathematics", units: 3, program_code: "BSENT", year_level: "1", semester: "1st Semester" },
      { code: "MGMT101", title: "Principles of Management", units: 3, program_code: "BSENT", year_level: "1", semester: "1st Semester" },
      { code: "PE101", title: "PE 1", units: 2, program_code: "BSENT", year_level: "1", semester: "1st Semester" },
      { code: "NSTP101", title: "NSTP 1", units: 3, program_code: "BSENT", year_level: "1", semester: "1st Semester" },
      
      // BSENT - First Year - Second Semester
      { code: "GEC202", title: "Ethics", units: 3, program_code: "BSENT", year_level: "1", semester: "2nd Semester" },
      { code: "GEC201", title: "Readings in Philippine History", units: 3, program_code: "BSENT", year_level: "1", semester: "2nd Semester" },
      { code: "MKTG101", title: "Marketing Management", units: 3, program_code: "BSENT", year_level: "1", semester: "2nd Semester" },
      { code: "FIN101", title: "Business Finance", units: 3, program_code: "BSENT", year_level: "1", semester: "2nd Semester" },
      { code: "PE102", title: "PE 2", units: 2, program_code: "BSENT", year_level: "1", semester: "2nd Semester" },
      { code: "NSTP102", title: "NSTP 2", units: 3, program_code: "BSENT", year_level: "1", semester: "2nd Semester" },
      
      // BSENT - Second Year - First Semester
      { code: "MKTG102", title: "Entrepreneurial Marketing", units: 3, program_code: "BSENT", year_level: "2", semester: "1st Semester" },
      { code: "OPS101", title: "Operations Management", units: 3, program_code: "BSENT", year_level: "2", semester: "1st Semester" },
      { code: "RES101", title: "Business Research", units: 3, program_code: "BSENT", year_level: "2", semester: "1st Semester" },
      { code: "PE201", title: "PE 3", units: 2, program_code: "BSENT", year_level: "2", semester: "1st Semester" },
      
      // BSENT - Second Year - Second Semester
      { code: "ENT201", title: "Innovation Management", units: 3, program_code: "BSENT", year_level: "2", semester: "2nd Semester" },
      { code: "ENT202", title: "E-Commerce", units: 3, program_code: "BSENT", year_level: "2", semester: "2nd Semester" },
      { code: "ENT203", title: "Small Business Management", units: 3, program_code: "BSENT", year_level: "2", semester: "2nd Semester" },
      { code: "PE202", title: "PE 4", units: 2, program_code: "BSENT", year_level: "2", semester: "2nd Semester" },
      
      // BSTLE - First Year - First Semester
      { code: "GEC102", title: "Understanding the Self", units: 3, program_code: "BSTLE", year_level: "1", semester: "1st Semester" },
      { code: "GEC101", title: "Purposive Communication", units: 3, program_code: "BSTLE", year_level: "1", semester: "1st Semester" },
      { code: "ED101", title: "Foundations of Education", units: 3, program_code: "BSTLE", year_level: "1", semester: "1st Semester" },
      { code: "TLE101", title: "Technology and Livelihood Education 1", units: 3, program_code: "BSTLE", year_level: "1", semester: "1st Semester" },
      { code: "PE101", title: "PE 1", units: 2, program_code: "BSTLE", year_level: "1", semester: "1st Semester" },
      { code: "NSTP101", title: "NSTP 1", units: 3, program_code: "BSTLE", year_level: "1", semester: "1st Semester" },
      
      // BSTLE - First Year - Second Semester
      { code: "GEC202", title: "Ethics", units: 3, program_code: "BSTLE", year_level: "1", semester: "2nd Semester" },
      { code: "GEC201", title: "Readings in Philippine History", units: 3, program_code: "BSTLE", year_level: "1", semester: "2nd Semester" },
      { code: "ED102", title: "Child and Adolescent Development", units: 3, program_code: "BSTLE", year_level: "1", semester: "2nd Semester" },
      { code: "TLE102", title: "Technology and Livelihood Education 2", units: 3, program_code: "BSTLE", year_level: "1", semester: "2nd Semester" },
      { code: "PE102", title: "PE 2", units: 2, program_code: "BSTLE", year_level: "1", semester: "2nd Semester" },
      { code: "NSTP102", title: "NSTP 2", units: 3, program_code: "BSTLE", year_level: "1", semester: "2nd Semester" },
      
      // BSTLE - Second Year - First Semester
      { code: "ED201", title: "Curriculum Development", units: 3, program_code: "BSTLE", year_level: "2", semester: "1st Semester" },
      { code: "ED202", title: "Educational Technology", units: 3, program_code: "BSTLE", year_level: "2", semester: "1st Semester" },
      { code: "ED203", title: "Teaching Strategies", units: 3, program_code: "BSTLE", year_level: "2", semester: "1st Semester" },
      { code: "PE201", title: "PE 3", units: 2, program_code: "BSTLE", year_level: "2", semester: "1st Semester" },
      
      // BSTLE - Second Year - Second Semester
      { code: "ED204", title: "Assessment of Learning", units: 3, program_code: "BSTLE", year_level: "2", semester: "2nd Semester" },
      { code: "ED205", title: "Classroom Management", units: 3, program_code: "BSTLE", year_level: "2", semester: "2nd Semester" },
      { code: "TLE201", title: "TLE Laboratory Management", units: 3, program_code: "BSTLE", year_level: "2", semester: "2nd Semester" },
      { code: "PE202", title: "PE 4", units: 2, program_code: "BSTLE", year_level: "2", semester: "2nd Semester" },
    ];
    
    for (const subject of curriculumData) {
      const id = crypto.randomUUID();
      await run(
        db,
        `INSERT OR IGNORE INTO subjects (id, code, title, units, program_code, year_level, semester, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, subject.code, subject.title, subject.units, subject.program_code, subject.year_level, subject.semester, Date.now()],
      );
    }
  }

}
