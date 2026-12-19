import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  AssignmentStatus,
  AttendanceStatus,
  ResultStatus,
  UserRole,
} from './src/types/portal.ts';
import type {
  AssignmentView,
  AttendanceRow,
  CourseRecord,
  MarkRow,
  SemesterOverviewItem,
  SemesterRecord,
  StudentDashboardDTO,
  StudentProfile,
  StudentReportDTO,
  TeacherAssignmentSummary,
  TeacherAttendanceEntry,
  TeacherMarkEntry,
  TeacherOverviewDTO,
  TeacherProfile,
  TeacherSubmissionRow,
} from './src/types/portal.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const MIN_ATTENDANCE_THRESHOLD = 75;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'amc_portal_db.json');
const SQL_FILE = path.resolve(ROOT_DIR, 'sql', 'V2__upgrade_student_portal.sql');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TEACHER_PASSCODE_ENV = (process.env.TEACHER_PORTAL_PASSCODE || '').trim();

const ALLOWED_UPLOAD_EXTS = new Set(['.pdf', '.doc', '.docx', '.txt', '.png', '.jpg', '.jpeg']);
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

interface StoredTeacher extends TeacherProfile {
  passwordHash: string | null; // scrypt "salt:hash"
}

interface StoredMark {
  markId: number;
  studentId: number;
  courseId: number;
  semesterId: number;
  internalMarks: number;
  assignmentMarks: number;
  externalMarks: number;
  maxMarks: number;
}

interface StoredAttendance {
  attendanceId: number;
  studentId: number;
  courseId: number;
  semesterId: number;
  totalClasses: number;
  attendedClasses: number;
}

interface StoredAssignment {
  assignmentId: number;
  courseId: number;
  semesterId: number;
  title: string;
  description: string;
  assignedDate: string;
  dueDate: string;
  maximumMarks: number;
  createdByTeacherId: number;
}

interface StoredStudentAssignment {
  id: number;
  assignmentId: number;
  studentId: number;
  submissionStatus: AssignmentStatus;
  marksObtained: number | null;
  feedback: string | null;
  submittedAt: string | null;
  fileName: string | null;
  fileSize: number | null;
  storedFileName: string | null;
}

interface PortalDatabase {
  teachers: StoredTeacher[];
  students: StudentProfile[];
  semesters: SemesterRecord[];
  courses: CourseRecord[];
  studentCourses: Array<{ studentId: number; courseId: number; semesterId: number }>;
  marks: StoredMark[];
  attendance: StoredAttendance[];
  assignments: StoredAssignment[];
  studentAssignments: StoredStudentAssignment[];
  counters: {
    studentId: number;
    courseId: number;
    markId: number;
    attendanceId: number;
    assignmentId: number;
    studentAssignmentId: number;
  };
}

interface TokenPayload {
  sub: number;
  role: UserRole;
  iat: number;
  exp: number;
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

// ---------------------------------------------------------------------------
// Seed data — AMC Engineering College (student_record_db mirror)
// ---------------------------------------------------------------------------
const AVATAR_ANANYA = '/src/assets/images/student_avatar_ananya_1797677550546.jpg';
const AVATAR_ROHAN = '/src/assets/images/student_avatar_rohan_1797677550613.jpg';
const AVATAR_KARTHIK = '/src/assets/images/student_avatar_karthik_1797677551181.jpg';
const AVATAR_TEACHER = '/src/assets/images/teacher_avatar_anitha_1797677551080.jpg';

function buildSeedDatabase(): PortalDatabase {
  const teachers: StoredTeacher[] = [
    {
      teacherId: 1,
      name: 'Dr. Anitha Rao',
      email: 'anitha.rao@amceducation.in',
      department: 'Computer Science & Engineering',
      designation: 'Professor & Academic Coordinator',
      employeeCode: 'AMC-CSE-014',
      avatarUrl: AVATAR_TEACHER,
      passwordHash: null,
    },
  ];

  const students: StudentProfile[] = [
    {
      studentId: 1,
      usn: '1AM22CS042',
      fullName: 'Ananya Deshmukh',
      email: 'ananya.deshmukh@amceducation.in',
      dob: '2004-08-14',
      admissionNumber: 'AMC/2022/CSE/042',
      admissionDate: '2022-09-12',
      academicYear: '2025-26',
      department: 'Computer Science & Engineering',
      section: 'A',
      currentSemester: 6,
      avatarUrl: AVATAR_ANANYA,
      phone: '+91 98451 22410',
      mentorName: 'Dr. Anitha Rao',
    },
    {
      studentId: 2,
      usn: '1AM22CS078',
      fullName: 'Rohan Kulkarni',
      email: 'rohan.kulkarni@amceducation.in',
      dob: '2004-03-27',
      admissionNumber: 'AMC/2022/CSE/078',
      admissionDate: '2022-09-12',
      academicYear: '2025-26',
      department: 'Computer Science & Engineering',
      section: 'A',
      currentSemester: 6,
      avatarUrl: AVATAR_ROHAN,
      phone: '+91 99002 64319',
      mentorName: 'Dr. Anitha Rao',
    },
    {
      studentId: 3,
      usn: '1AM22CS091',
      fullName: 'Karthik Shetty',
      email: 'karthik.shetty@amceducation.in',
      dob: '2004-11-05',
      admissionNumber: 'AMC/2022/CSE/091',
      admissionDate: '2022-09-14',
      academicYear: '2025-26',
      department: 'Computer Science & Engineering',
      section: 'B',
      currentSemester: 6,
      avatarUrl: AVATAR_KARTHIK,
      phone: '+91 97418 55902',
      mentorName: 'Prof. Vikram Menon',
    },
  ];

  const semesters: SemesterRecord[] = [
    {
      semesterId: 3,
      semesterNumber: 3,
      academicYear: '2023-24',
      label: 'Semester 3',
      startDate: '2023-10-01',
      endDate: '2024-02-28',
      isCurrent: false,
    },
    {
      semesterId: 4,
      semesterNumber: 4,
      academicYear: '2023-24',
      label: 'Semester 4',
      startDate: '2024-03-15',
      endDate: '2024-08-10',
      isCurrent: false,
    },
    {
      semesterId: 5,
      semesterNumber: 5,
      academicYear: '2024-25',
      label: 'Semester 5',
      startDate: '2024-09-16',
      endDate: '2025-02-15',
      isCurrent: false,
    },
    {
      semesterId: 6,
      semesterNumber: 6,
      academicYear: '2025-26',
      label: 'Semester 6',
      startDate: '2025-08-25',
      endDate: '2026-01-20',
      isCurrent: true,
    },
  ];

  const courses: CourseRecord[] = [
    // Sem 3
    { courseId: 1, courseCode: '21CS32', courseName: 'Data Structures & Applications', department: 'CSE', semesterId: 3, credits: 4, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Prof. Suresh Babu' },
    { courseId: 2, courseCode: '21CS33', courseName: 'Analog & Digital Electronics', department: 'CSE', semesterId: 3, credits: 4, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Dr. Kavitha N' },
    { courseId: 3, courseCode: '21CS34', courseName: 'Computer Organization', department: 'CSE', semesterId: 3, credits: 3, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Prof. Rajeshwari H' },
    // Sem 4
    { courseId: 4, courseCode: '21CS42', courseName: 'Design & Analysis of Algorithms', department: 'CSE', semesterId: 4, credits: 4, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Dr. Anitha Rao' },
    { courseId: 5, courseCode: '21CS43', courseName: 'Microcontroller & Embedded Systems', department: 'CSE', semesterId: 4, credits: 4, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Prof. Vikram Menon' },
    { courseId: 6, courseCode: '21CS44', courseName: 'Operating Systems', department: 'CSE', semesterId: 4, credits: 3, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Prof. Deepa S' },
    // Sem 5
    { courseId: 7, courseCode: '21CS51', courseName: 'Automata Theory & Computability', department: 'CSE', semesterId: 5, credits: 3, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Dr. Prasad K' },
    { courseId: 8, courseCode: '21CS52', courseName: 'Computer Networks', department: 'CSE', semesterId: 5, credits: 4, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Prof. Deepa S' },
    { courseId: 9, courseCode: '21CS53', courseName: 'Database Management Systems', department: 'CSE', semesterId: 5, credits: 4, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Dr. Anitha Rao' },
    // Sem 6 (Current)
    { courseId: 10, courseCode: '21CS61', courseName: 'Software Engineering & Agile', department: 'CSE', semesterId: 6, credits: 3, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Dr. Anitha Rao' },
    { courseId: 11, courseCode: '21CS62', courseName: 'Full-Stack Web Engineering', department: 'CSE', semesterId: 6, credits: 4, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Prof. Vikram Menon' },
    { courseId: 12, courseCode: '21CS63', courseName: 'Computer Graphics & Visualization', department: 'CSE', semesterId: 6, credits: 3, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Prof. Suresh Babu' },
    { courseId: 13, courseCode: '21CS64', courseName: 'Machine Learning Foundations', department: 'CSE', semesterId: 6, credits: 4, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Dr. Kavitha N' },
    { courseId: 14, courseCode: '21CS65', courseName: 'Cloud Computing & Distributed Systems', department: 'CSE', semesterId: 6, credits: 3, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Prof. Rajeshwari H' },
    { courseId: 15, courseCode: '21CS66', courseName: 'Compiler Design', department: 'CSE', semesterId: 6, credits: 3, internalMax: 30, assignmentMax: 20, externalMax: 50, totalMax: 100, facultyName: 'Dr. Prasad K' },
  ];

  const studentCourses: PortalDatabase['studentCourses'] = [];
  for (const s of students) {
    for (const c of courses) {
      studentCourses.push({ studentId: s.studentId, courseId: c.courseId, semesterId: c.semesterId });
    }
  }

  let markId = 1;
  const marks: StoredMark[] = [];
  const addMark = (studentId: number, courseId: number, internalMarks: number, assignmentMarks: number, externalMarks: number) => {
    const course = courses.find((c) => c.courseId === courseId)!;
    marks.push({
      markId: markId++,
      studentId,
      courseId,
      semesterId: course.semesterId,
      internalMarks,
      assignmentMarks,
      externalMarks,
      maxMarks: course.totalMax,
    });
  };

  // Ananya (studentId 1) — High performer (~9.0 CGPA)
  addMark(1, 1, 27, 18, 43); addMark(1, 2, 25, 17, 40); addMark(1, 3, 26, 18, 41);
  addMark(1, 4, 28, 19, 44); addMark(1, 5, 25, 17, 39); addMark(1, 6, 26, 18, 42);
  addMark(1, 7, 27, 18, 41); addMark(1, 8, 28, 19, 43); addMark(1, 9, 29, 19, 45);
  addMark(1, 10, 27, 19, 44); addMark(1, 11, 28, 19, 45); addMark(1, 12, 25, 17, 39);
  addMark(1, 13, 28, 18, 43); addMark(1, 14, 26, 18, 41); addMark(1, 15, 24, 16, 38);

  // Rohan (studentId 2) — Moderate performer + Attendance shortage in Sem 6
  addMark(2, 1, 22, 15, 34); addMark(2, 2, 20, 14, 31); addMark(2, 3, 21, 15, 32);
  addMark(2, 4, 23, 15, 35); addMark(2, 5, 19, 13, 30); addMark(2, 6, 21, 14, 33);
  addMark(2, 7, 20, 14, 31); addMark(2, 8, 22, 15, 34); addMark(2, 9, 23, 16, 35);
  addMark(2, 10, 21, 15, 33); addMark(2, 11, 24, 16, 37); addMark(2, 12, 18, 13, 27);
  addMark(2, 13, 20, 14, 31); addMark(2, 14, 19, 14, 29); addMark(2, 15, 15, 12, 16); // Fail in Compiler Design external

  // Karthik (studentId 3) — Solid performer (~8.0 CGPA)
  addMark(3, 1, 24, 16, 38); addMark(3, 2, 23, 16, 36); addMark(3, 3, 24, 17, 37);
  addMark(3, 4, 25, 17, 39); addMark(3, 5, 24, 16, 38); addMark(3, 6, 23, 16, 37);
  addMark(3, 7, 24, 17, 38); addMark(3, 8, 25, 17, 40); addMark(3, 9, 26, 18, 41);
  addMark(3, 10, 25, 17, 39); addMark(3, 11, 27, 18, 42); addMark(3, 12, 23, 16, 35);
  addMark(3, 13, 24, 17, 38); addMark(3, 14, 25, 17, 39); addMark(3, 15, 22, 15, 34);

  let attendanceId = 1;
  const attendance: StoredAttendance[] = [];
  const addAtt = (studentId: number, courseId: number, totalClasses: number, attendedClasses: number) => {
    const course = courses.find((c) => c.courseId === courseId)!;
    attendance.push({
      attendanceId: attendanceId++,
      studentId,
      courseId,
      semesterId: course.semesterId,
      totalClasses,
      attendedClasses,
    });
  };

  // Previous semesters attendance (healthy)
  for (const c of courses.filter((x) => x.semesterId < 6)) {
    addAtt(1, c.courseId, 48, 44);
    addAtt(2, c.courseId, 48, 38);
    addAtt(3, c.courseId, 48, 42);
  }
  // Sem 6 — Ananya: mostly Good, 1 Average
  addAtt(1, 10, 40, 37); addAtt(1, 11, 42, 40); addAtt(1, 12, 38, 31);
  addAtt(1, 13, 44, 41); addAtt(1, 14, 36, 33); addAtt(1, 15, 38, 34);

  // Sem 6 — Rohan: Attendance Shortage (<75% overall & multiple subjects!)
  addAtt(2, 10, 40, 28); addAtt(2, 11, 42, 32); addAtt(2, 12, 38, 25);
  addAtt(2, 13, 44, 30); addAtt(2, 14, 36, 26); addAtt(2, 15, 38, 24);

  // Sem 6 — Karthik: Average/Good
  addAtt(3, 10, 40, 34); addAtt(3, 11, 42, 38); addAtt(3, 12, 38, 30);
  addAtt(3, 13, 44, 37); addAtt(3, 14, 36, 31); addAtt(3, 15, 38, 32);

  const assignments: StoredAssignment[] = [
    {
      assignmentId: 1,
      courseId: 10,
      semesterId: 6,
      title: 'Agile Sprint Backlog & Velocity Report',
      description: 'Prepare a complete two-sprint Scrum backlog with user stories, story points, acceptance criteria, and burndown chart analysis for a campus library portal.',
      assignedDate: '2026-11-10',
      dueDate: '2026-11-28',
      maximumMarks: 20,
      createdByTeacherId: 1,
    },
    {
      assignmentId: 2,
      courseId: 11,
      semesterId: 6,
      title: 'RESTful API & JWT Authentication Lab',
      description: 'Design and document a secure multi-role REST API with parameterized SQL queries, Bearer token middleware, and role-based route protection.',
      assignedDate: '2026-11-18',
      dueDate: '2026-12-08',
      maximumMarks: 20,
      createdByTeacherId: 1,
    },
    {
      assignmentId: 3,
      courseId: 13,
      semesterId: 6,
      title: 'Comparative Classification Notebook',
      description: 'Evaluate Logistic Regression, Random Forest, and SVM on the student retention dataset. Submit confusion matrices, ROC-AUC curves, and feature insights.',
      assignedDate: '2026-12-01',
      dueDate: '2026-12-26',
      maximumMarks: 20,
      createdByTeacherId: 1,
    },
    {
      assignmentId: 4,
      courseId: 14,
      semesterId: 6,
      title: 'Container Orchestration Architecture Brief',
      description: 'Draft a deployment architecture comparing managed Kubernetes vs serverless containers for a university ERP under exam-day peak traffic.',
      assignedDate: '2026-12-05',
      dueDate: '2026-12-30',
      maximumMarks: 20,
      createdByTeacherId: 1,
    },
    {
      assignmentId: 5,
      courseId: 12,
      semesterId: 6,
      title: '3D Affine Transformations Implementation',
      description: 'Implement translation, scaling, and quaternion rotation pipelines with clear matrix derivation steps and rendered output snapshots.',
      assignedDate: '2026-11-02',
      dueDate: '2026-11-20',
      maximumMarks: 20,
      createdByTeacherId: 1,
    },
    {
      assignmentId: 6,
      courseId: 15,
      semesterId: 6,
      title: 'LL(1) Parsing Table Construction',
      description: 'Compute FIRST and FOLLOW sets, eliminate left recursion, and construct the predictive parsing table for the provided expression grammar.',
      assignedDate: '2026-11-24',
      dueDate: '2026-12-12',
      maximumMarks: 20,
      createdByTeacherId: 1,
    },
  ];

  let saId = 1;
  const studentAssignments: StoredStudentAssignment[] = [];
  const addSA = (
    assignmentId: number,
    studentId: number,
    submissionStatus: AssignmentStatus,
    marksObtained: number | null,
    feedback: string | null,
    submittedAt: string | null,
    fileName: string | null = null,
    fileSize: number | null = null
  ) => {
    studentAssignments.push({
      id: saId++,
      assignmentId,
      studentId,
      submissionStatus,
      marksObtained,
      feedback,
      submittedAt,
      fileName,
      fileSize,
      storedFileName: null,
    });
  };

  // Ananya (studentId 1)
  addSA(1, 1, AssignmentStatus.EVALUATED, 19, 'Thorough sprint planning and realistic velocity estimation.', '2026-11-26T14:22:00Z', 'Ananya_Agile_Sprint_Report.pdf', 482304);
  addSA(2, 1, AssignmentStatus.EVALUATED, 19, 'Clean middleware design and clear API contract documentation.', '2026-12-06T17:10:00Z', 'Ananya_REST_JWT_Lab.pdf', 612480);
  addSA(3, 1, AssignmentStatus.PENDING, null, null, null);
  addSA(4, 1, AssignmentStatus.PENDING, null, null, null);
  addSA(5, 1, AssignmentStatus.EVALUATED, 18, 'Accurate quaternion math; minor formatting note on section 3.', '2026-11-18T11:45:00Z', 'Ananya_3D_Transforms.pdf', 754100);
  addSA(6, 1, AssignmentStatus.SUBMITTED, null, 'Received. Evaluation in progress.', '2026-12-11T19:05:00Z', 'Ananya_LL1_Parser.pdf', 310200);

  // Rohan (studentId 2)
  addSA(1, 2, AssignmentStatus.EVALUATED, 14, 'Good backlog structure; add clearer acceptance criteria next time.', '2026-11-27T21:15:00Z', 'Rohan_Sprint_Report.pdf', 380210);
  addSA(2, 2, AssignmentStatus.SUBMITTED, null, null, '2026-12-08T10:00:00Z', 'Rohan_API_Lab.pdf', 415800);
  addSA(3, 2, AssignmentStatus.PENDING, null, null, null);
  addSA(4, 2, AssignmentStatus.PENDING, null, null, null);
  addSA(5, 2, AssignmentStatus.OVERDUE, null, 'Please submit with late-submission approval from faculty.', null);
  addSA(6, 2, AssignmentStatus.OVERDUE, null, null, null);

  // Karthik (studentId 3)
  addSA(1, 3, AssignmentStatus.EVALUATED, 17, 'Well-organized user stories and clear prioritization.', '2026-11-25T16:30:00Z', 'Karthik_Agile_Report.pdf', 428910);
  addSA(2, 3, AssignmentStatus.EVALUATED, 18, 'Strong error-handling design and thorough test cases.', '2026-12-07T15:40:00Z', 'Karthik_API_Lab.pdf', 524100);
  addSA(3, 3, AssignmentStatus.SUBMITTED, null, null, '2026-12-18T12:10:00Z', 'Karthik_ML_Notebook.pdf', 892300);
  addSA(4, 3, AssignmentStatus.PENDING, null, null, null);
  addSA(5, 3, AssignmentStatus.EVALUATED, 16, 'Good visuals; include inverse matrix derivation.', '2026-11-19T09:50:00Z', 'Karthik_Graphics_Lab.pdf', 640200);
  addSA(6, 3, AssignmentStatus.EVALUATED, 17, 'Correct FIRST/FOLLOW sets and table construction.', '2026-12-10T18:20:00Z', 'Karthik_LL1_Table.pdf', 298400);

  return {
    teachers,
    students,
    semesters,
    courses,
    studentCourses,
    marks,
    attendance,
    assignments,
    studentAssignments,
    counters: {
      studentId: 4,
      courseId: 16,
      markId,
      attendanceId,
      assignmentId: 7,
      studentAssignmentId: saId,
    },
  };
}

function ensureStorage(): void {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function loadDatabase(): PortalDatabase {
  ensureStorage();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      return JSON.parse(raw) as PortalDatabase;
    } catch {
      // Rebuild safely if corrupt
    }
  }
  const seed = buildSeedDatabase();
  saveDatabase(seed);
  return seed;
}

function saveDatabase(data: PortalDatabase): void {
  ensureStorage();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

const db = loadDatabase();

// ---------------------------------------------------------------------------
// Security & Auth helpers
// ---------------------------------------------------------------------------
function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(plain, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(payload: Omit<TokenPayload, 'iat' | 'exp'>): string {
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + 60 * 60 * 12; // 12 hours
  const full: TokenPayload = { ...payload, iat, exp };
  const body = Buffer.from(JSON.stringify(full), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  if (!safeEqualStrings(sig, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as TokenPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!payload.role || typeof payload.sub !== 'number') return null;
    return payload;
  } catch {
    return null;
  }
}

function requireAuth(expectedRole?: UserRole) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const payload = verifyToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (expectedRole && payload.role !== expectedRole) {
      res.status(403).json({ error: 'Access denied for this portal role.' });
      return;
    }
    req.auth = payload;
    next();
  };
}

function sanitizeTeacher(teacher: StoredTeacher): TeacherProfile {
  const { passwordHash: _omit, ...profile } = teacher;
  return profile;
}

// ---------------------------------------------------------------------------
// Academic Calculation Engine (matches AMC / VTU credit-weighted grading)
// ---------------------------------------------------------------------------
function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function computeGradeInfo(
  internalMarks: number,
  assignmentMarks: number,
  externalMarks: number,
  maxMarks: number,
  externalMax: number
): { totalMarks: number; percentage: number; grade: string; gradePoint: number; resultStatus: ResultStatus } {
  const totalMarks = round2(internalMarks + assignmentMarks + externalMarks);
  const percentage = maxMarks > 0 ? round2((totalMarks / maxMarks) * 100) : 0;
  const externalPassMin = externalMax * 0.35; // 17.5 / 50 minimum external

  if (percentage < 40 || externalMarks < externalPassMin) {
    return { totalMarks, percentage, grade: 'F', gradePoint: 0, resultStatus: ResultStatus.FAIL };
  }
  if (percentage >= 90) return { totalMarks, percentage, grade: 'O', gradePoint: 10, resultStatus: ResultStatus.PASS };
  if (percentage >= 80) return { totalMarks, percentage, grade: 'A+', gradePoint: 9, resultStatus: ResultStatus.PASS };
  if (percentage >= 70) return { totalMarks, percentage, grade: 'A', gradePoint: 8, resultStatus: ResultStatus.PASS };
  if (percentage >= 60) return { totalMarks, percentage, grade: 'B+', gradePoint: 7, resultStatus: ResultStatus.PASS };
  if (percentage >= 55) return { totalMarks, percentage, grade: 'B', gradePoint: 6, resultStatus: ResultStatus.PASS };
  if (percentage >= 50) return { totalMarks, percentage, grade: 'C', gradePoint: 5, resultStatus: ResultStatus.PASS };
  return { totalMarks, percentage, grade: 'P', gradePoint: 4, resultStatus: ResultStatus.PASS };
}

function computeAttendanceStatus(pct: number): AttendanceStatus {
  if (pct >= 85) return AttendanceStatus.GOOD;
  if (pct >= MIN_ATTENDANCE_THRESHOLD) return AttendanceStatus.AVERAGE;
  return AttendanceStatus.SHORTAGE;
}

function classesNeededFor75(attended: number, total: number): number {
  if (total === 0) return 0;
  if ((attended / total) * 100 >= MIN_ATTENDANCE_THRESHOLD) return 0;
  // Solve (attended + x) / (total + x) >= 0.75 => x >= 3*total - 4*attended
  return Math.max(0, Math.ceil((0.75 * total - attended) / 0.25));
}

function safeClassesCanSkip(attended: number, total: number): number {
  if (total === 0) return 0;
  if ((attended / total) * 100 < MIN_ATTENDANCE_THRESHOLD) return 0;
  // Solve attended / (total + x) >= 0.75 => x <= attended/0.75 - total
  return Math.max(0, Math.floor(attended / 0.75 - total));
}

function getStudentMarksRows(studentId: number, semesterId?: number): MarkRow[] {
  return db.marks
    .filter((m) => m.studentId === studentId && (!semesterId || m.semesterId === semesterId))
    .map((m) => {
      const course = db.courses.find((c) => c.courseId === m.courseId);
      const sem = db.semesters.find((s) => s.semesterId === m.semesterId);
      if (!course || !sem) return null;
      const g = computeGradeInfo(
        m.internalMarks,
        m.assignmentMarks,
        m.externalMarks,
        course.totalMax,
        course.externalMax
      );
      return {
        markId: m.markId,
        studentId: m.studentId,
        courseId: course.courseId,
        courseCode: course.courseCode,
        courseName: course.courseName,
        semesterId: sem.semesterId,
        semesterNumber: sem.semesterNumber,
        credits: course.credits,
        internalMarks: m.internalMarks,
        internalMax: course.internalMax,
        assignmentMarks: m.assignmentMarks,
        assignmentMax: course.assignmentMax,
        externalMarks: m.externalMarks,
        externalMax: course.externalMax,
        totalMarks: g.totalMarks,
        maxMarks: course.totalMax,
        percentage: g.percentage,
        grade: g.grade,
        gradePoint: g.gradePoint,
        resultStatus: g.resultStatus,
      } satisfies MarkRow;
    })
    .filter((x): x is MarkRow => x !== null)
    .sort((a, b) => a.semesterNumber - b.semesterNumber || a.courseCode.localeCompare(b.courseCode));
}

function getStudentAttendanceRows(studentId: number, semesterId?: number): AttendanceRow[] {
  return db.attendance
    .filter((a) => a.studentId === studentId && (!semesterId || a.semesterId === semesterId))
    .map((a) => {
      const course = db.courses.find((c) => c.courseId === a.courseId);
      const sem = db.semesters.find((s) => s.semesterId === a.semesterId);
      if (!course || !sem) return null;
      const pct = a.totalClasses > 0 ? round2((a.attendedClasses / a.totalClasses) * 100) : 0;
      return {
        attendanceId: a.attendanceId,
        studentId: a.studentId,
        courseId: course.courseId,
        courseCode: course.courseCode,
        courseName: course.courseName,
        semesterId: sem.semesterId,
        semesterNumber: sem.semesterNumber,
        totalClasses: a.totalClasses,
        attendedClasses: a.attendedClasses,
        absentClasses: Math.max(0, a.totalClasses - a.attendedClasses),
        attendancePercentage: pct,
        status: computeAttendanceStatus(pct),
        classesNeededFor75: classesNeededFor75(a.attendedClasses, a.totalClasses),
        safeSkips: safeClassesCanSkip(a.attendedClasses, a.totalClasses),
      } satisfies AttendanceRow;
    })
    .filter((x): x is AttendanceRow => x !== null)
    .sort((a, b) => a.semesterNumber - b.semesterNumber || a.courseCode.localeCompare(b.courseCode));
}

function getEffectiveAssignmentStatus(
  dueDate: string,
  sa: StoredStudentAssignment | undefined
): AssignmentStatus {
  if (sa) {
    if (sa.submissionStatus === AssignmentStatus.EVALUATED) return AssignmentStatus.EVALUATED;
    if (sa.submissionStatus === AssignmentStatus.SUBMITTED) return AssignmentStatus.SUBMITTED;
    if (sa.submissionStatus === AssignmentStatus.OVERDUE) return AssignmentStatus.OVERDUE;
  }
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate < today) return AssignmentStatus.OVERDUE;
  return AssignmentStatus.PENDING;
}

function getStudentAssignmentViews(studentId: number, semesterId?: number): AssignmentView[] {
  return db.assignments
    .filter((a) => !semesterId || a.semesterId === semesterId)
    .map((a) => {
      const course = db.courses.find((c) => c.courseId === a.courseId);
      const sem = db.semesters.find((s) => s.semesterId === a.semesterId);
      if (!course || !sem) return null;
      const sa = db.studentAssignments.find(
        (x) => x.assignmentId === a.assignmentId && x.studentId === studentId
      );
      return {
        assignmentId: a.assignmentId,
        studentAssignmentId: sa ? sa.id : null,
        courseId: course.courseId,
        courseCode: course.courseCode,
        courseName: course.courseName,
        semesterId: sem.semesterId,
        semesterNumber: sem.semesterNumber,
        title: a.title,
        description: a.description,
        assignedDate: a.assignedDate,
        dueDate: a.dueDate,
        maximumMarks: a.maximumMarks,
        submissionStatus: getEffectiveAssignmentStatus(a.dueDate, sa),
        marksObtained: sa?.marksObtained ?? null,
        feedback: sa?.feedback ?? null,
        submittedAt: sa?.submittedAt ?? null,
        fileName: sa?.fileName ?? null,
        fileSize: sa?.fileSize ?? null,
        hasFile: Boolean(sa?.storedFileName),
      } satisfies AssignmentView;
    })
    .filter((x): x is AssignmentView => x !== null)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));
}

function computeGpaFromMarks(markRows: MarkRow[]): number {
  const totalCredits = markRows.reduce((sum, r) => sum + r.credits, 0);
  if (totalCredits === 0) return 0;
  const weighted = markRows.reduce((sum, r) => sum + r.gradePoint * r.credits, 0);
  return round2(weighted / totalCredits);
}

function buildSemesterOverviews(studentId: number): SemesterOverviewItem[] {
  return db.semesters
    .slice()
    .sort((a, b) => a.semesterNumber - b.semesterNumber)
    .map((sem) => {
      const mRows = getStudentMarksRows(studentId, sem.semesterId);
      const aRows = getStudentAttendanceRows(studentId, sem.semesterId);
      const asgRows = getStudentAssignmentViews(studentId, sem.semesterId);

      const totalMarksObtained = round2(mRows.reduce((s, r) => s + r.totalMarks, 0));
      const maxTotalMarks = round2(mRows.reduce((s, r) => s + r.maxMarks, 0));
      const semesterPercentage = maxTotalMarks > 0 ? round2((totalMarksObtained / maxTotalMarks) * 100) : 0;
      const averageMarks = mRows.length > 0 ? round2(totalMarksObtained / mRows.length) : 0;
      const totalCredits = mRows.reduce((s, r) => s + r.credits, 0);
      const sgpa = computeGpaFromMarks(mRows);

      const totalClasses = aRows.reduce((s, r) => s + r.totalClasses, 0);
      const attendedClasses = aRows.reduce((s, r) => s + r.attendedClasses, 0);
      const attendancePercentage = totalClasses > 0 ? round2((attendedClasses / totalClasses) * 100) : 0;

      const totalAssignments = asgRows.length;
      const completedAssignments = asgRows.filter(
        (x) => x.submissionStatus === AssignmentStatus.SUBMITTED || x.submissionStatus === AssignmentStatus.EVALUATED
      ).length;
      const assignmentCompletionRate = totalAssignments > 0 ? round2((completedAssignments / totalAssignments) * 100) : 100;

      return {
        semesterId: sem.semesterId,
        semesterNumber: sem.semesterNumber,
        academicYear: sem.academicYear,
        label: sem.label,
        isCurrent: sem.isCurrent,
        totalSubjects: mRows.length,
        completedSubjects: mRows.filter((r) => r.resultStatus === ResultStatus.PASS).length,
        totalCredits,
        totalMarksObtained,
        maxTotalMarks,
        averageMarks,
        semesterPercentage,
        sgpa,
        attendancePercentage,
        attendanceStatus: computeAttendanceStatus(attendancePercentage),
        totalAssignments,
        completedAssignments,
        assignmentCompletionRate,
      };
    });
}

function buildStudentDashboard(student: StudentProfile): StudentDashboardDTO {
  const currentSem = db.semesters.find((s) => s.semesterNumber === student.currentSemester)
    || db.semesters.find((s) => s.isCurrent)
    || db.semesters[db.semesters.length - 1];

  const allMarks = getStudentMarksRows(student.studentId);
  const currentMarks = allMarks.filter((m) => m.semesterId === currentSem.semesterId);
  const currentAttendance = getStudentAttendanceRows(student.studentId, currentSem.semesterId);
  const currentAssignments = getStudentAssignmentViews(student.studentId, currentSem.semesterId);

  const cgpa = computeGpaFromMarks(allMarks);
  const currentSgpa = computeGpaFromMarks(currentMarks);

  const totalMarksObtained = round2(currentMarks.reduce((s, r) => s + r.totalMarks, 0));
  const maxTotalMarks = round2(currentMarks.reduce((s, r) => s + r.maxMarks, 0));
  const overallPercentage = maxTotalMarks > 0 ? round2((totalMarksObtained / maxTotalMarks) * 100) : 0;

  const totalClassesConducted = currentAttendance.reduce((s, r) => s + r.totalClasses, 0);
  const totalClassesAttended = currentAttendance.reduce((s, r) => s + r.attendedClasses, 0);
  const totalClassesAbsent = Math.max(0, totalClassesConducted - totalClassesAttended);
  const attendancePercentage = totalClassesConducted > 0
    ? round2((totalClassesAttended / totalClassesConducted) * 100)
    : 0;
  const shortageSubjectsCount = currentAttendance.filter((r) => r.attendancePercentage < MIN_ATTENDANCE_THRESHOLD).length;

  const evaluatedAssignments = currentAssignments.filter((a) => a.submissionStatus === AssignmentStatus.EVALUATED).length;
  const submittedCount = currentAssignments.filter((a) => a.submissionStatus === AssignmentStatus.SUBMITTED).length;
  const completedAssignments = evaluatedAssignments + submittedCount;
  const pendingAssignments = currentAssignments.filter((a) => a.submissionStatus === AssignmentStatus.PENDING).length;
  const overdueAssignments = currentAssignments.filter((a) => a.submissionStatus === AssignmentStatus.OVERDUE).length;

  // Dynamic semester progress: weighted blend of syllabus/marks coverage, assignment completion, and attendance health
  const totalAsg = currentAssignments.length;
  const asgRatio = totalAsg > 0 ? completedAssignments / totalAsg : 1;
  const marksRatio = currentMarks.length > 0 ? currentMarks.filter((m) => m.totalMarks > 0).length / currentMarks.length : 0;
  const semesterProgressPercentage = Math.min(100, Math.round(marksRatio * 45 + asgRatio * 35 + Math.min(1, attendancePercentage / 85) * 20));

  const creditsEarned = allMarks
    .filter((m) => m.resultStatus === ResultStatus.PASS)
    .reduce((s, m) => s + m.credits, 0);

  // Build cumulative semester trend
  const overviews = buildSemesterOverviews(student.studentId);
  const cumulativeMarks: MarkRow[] = [];
  const semesterTrend = overviews.map((ov) => {
    const semMarks = allMarks.filter((m) => m.semesterId === ov.semesterId);
    cumulativeMarks.push(...semMarks);
    return {
      semesterLabel: `Sem ${ov.semesterNumber}`,
      semesterNumber: ov.semesterNumber,
      sgpa: ov.sgpa,
      cgpa: computeGpaFromMarks(cumulativeMarks),
      percentage: ov.semesterPercentage,
      attendance: ov.attendancePercentage,
    };
  });

  const assignmentBreakdown = [
    { name: 'Evaluated', value: evaluatedAssignments, color: '#2563eb' },
    { name: 'Submitted', value: submittedCount, color: '#7c3aed' },
    { name: 'Pending', value: pendingAssignments, color: '#d97706' },
    { name: 'Overdue', value: overdueAssignments, color: '#dc2626' },
  ].filter((item) => item.value > 0);

  return {
    student,
    currentSemester: currentSem,
    stats: {
      cgpa,
      currentSgpa,
      overallPercentage,
      attendancePercentage,
      attendanceStatus: computeAttendanceStatus(attendancePercentage),
      totalSubjects: currentMarks.length,
      completedAssignments,
      pendingAssignments,
      overdueAssignments,
      evaluatedAssignments,
      totalAssignments: totalAsg,
      totalClassesConducted,
      totalClassesAttended,
      totalClassesAbsent,
      semesterProgressPercentage,
      totalMarksObtained,
      maxTotalMarks,
      creditsEarned,
      minimumAttendanceThreshold: MIN_ATTENDANCE_THRESHOLD,
      shortageSubjectsCount,
    },
    subjectMarks: currentMarks,
    semesterTrend,
    attendanceOverview: currentAttendance,
    assignmentBreakdown,
    recentAssignments: currentAssignments.slice(0, 5),
  };
}

// ---------------------------------------------------------------------------
// Express App Setup
// ---------------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '7mb' }));

// Security headers for iframe compatibility
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---------------------------------------------------------------------------
// Auth Routes
// ---------------------------------------------------------------------------
app.get('/api/auth/teacher-status', (_req: Request, res: Response) => {
  const primary = db.teachers[0];
  const needsSetup = !TEACHER_PASSCODE_ENV && (!primary || !primary.passwordHash);
  res.json({
    needsSetup,
    primaryEmail: primary?.email || 'anitha.rao@amceducation.in',
    primaryName: primary?.name || 'Dr. Anitha Rao',
  });
});

app.post('/api/auth/teacher-setup', (req: Request, res: Response) => {
  const primary = db.teachers[0];
  if (!primary) {
    res.status(404).json({ error: 'Faculty account not found.' });
    return;
  }
  if (TEACHER_PASSCODE_ENV || primary.passwordHash) {
    res.status(409).json({ error: 'Faculty password is already configured. Please sign in.' });
    return;
  }
  const password = String(req.body?.password || '');
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }
  primary.passwordHash = hashPassword(password);
  saveDatabase(db);

  const token = signToken({ sub: primary.teacherId, role: UserRole.TEACHER });
  res.json({ token, role: UserRole.TEACHER, user: sanitizeTeacher(primary) });
});

app.post('/api/auth/teacher-login', (req: Request, res: Response) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const teacher = db.teachers.find((t) => t.email.toLowerCase() === email);

  if (!teacher || !password) {
    res.status(401).json({ error: 'Invalid faculty email or password.' });
    return;
  }

  const matchesEnv =
    TEACHER_PASSCODE_ENV.length > 0 &&
    teacher.teacherId === 1 &&
    safeEqualStrings(password, TEACHER_PASSCODE_ENV);
  const matchesStored = teacher.passwordHash ? verifyPassword(password, teacher.passwordHash) : false;

  if (!matchesEnv && !matchesStored) {
    res.status(401).json({ error: 'Invalid faculty email or password.' });
    return;
  }

  const token = signToken({ sub: teacher.teacherId, role: UserRole.TEACHER });
  res.json({ token, role: UserRole.TEACHER, user: sanitizeTeacher(teacher) });
});

app.post('/api/auth/student-login', (req: Request, res: Response) => {
  const usn = String(req.body?.usn || '').trim().toUpperCase();
  const dob = String(req.body?.dob || '').trim();

  if (!usn || !dob) {
    res.status(400).json({ error: 'Please enter both your USN and Date of Birth.' });
    return;
  }

  const student = db.students.find((s) => s.usn.toUpperCase() === usn);
  if (!student || !safeEqualStrings(student.dob, dob)) {
    res.status(401).json({ error: 'USN or Date of Birth does not match AMC records.' });
    return;
  }

  const token = signToken({ sub: student.studentId, role: UserRole.STUDENT });
  res.json({ token, role: UserRole.STUDENT, user: student });
});

// ---------------------------------------------------------------------------
// Student Protected Routes (strictly scoped to req.auth.sub)
// ---------------------------------------------------------------------------
function getAuthedStudent(req: AuthedRequest, res: Response): StudentProfile | null {
  const student = db.students.find((s) => s.studentId === req.auth?.sub);
  if (!student) {
    res.status(404).json({ error: 'Student profile not found.' });
    return null;
  }
  return student;
}

app.get('/api/student/dashboard', requireAuth(UserRole.STUDENT), (req: AuthedRequest, res: Response) => {
  const student = getAuthedStudent(req, res);
  if (!student) return;
  res.json(buildStudentDashboard(student));
});

app.get('/api/student/profile', requireAuth(UserRole.STUDENT), (req: AuthedRequest, res: Response) => {
  const student = getAuthedStudent(req, res);
  if (!student) return;
  res.json(student);
});

app.get('/api/student/marks', requireAuth(UserRole.STUDENT), (req: AuthedRequest, res: Response) => {
  const student = getAuthedStudent(req, res);
  if (!student) return;
  const semesterId = req.query.semesterId ? Number(req.query.semesterId) : undefined;
  const rows = getStudentMarksRows(student.studentId, semesterId);
  const allRows = getStudentMarksRows(student.studentId);
  const totalMarksObtained = round2(rows.reduce((s, r) => s + r.totalMarks, 0));
  const maxTotalMarks = round2(rows.reduce((s, r) => s + r.maxMarks, 0));
  res.json({
    semesters: db.semesters,
    rows,
    summary: {
      totalMarksObtained,
      maxTotalMarks,
      overallPercentage: maxTotalMarks > 0 ? round2((totalMarksObtained / maxTotalMarks) * 100) : 0,
      sgpa: computeGpaFromMarks(rows),
      cgpa: computeGpaFromMarks(allRows),
    },
  });
});

app.get('/api/student/attendance', requireAuth(UserRole.STUDENT), (req: AuthedRequest, res: Response) => {
  const student = getAuthedStudent(req, res);
  if (!student) return;
  const currentSem = db.semesters.find((s) => s.semesterNumber === student.currentSemester) || db.semesters[db.semesters.length - 1];
  const semesterId = req.query.semesterId ? Number(req.query.semesterId) : currentSem.semesterId;
  const rows = getStudentAttendanceRows(student.studentId, semesterId);
  const totalClasses = rows.reduce((s, r) => s + r.totalClasses, 0);
  const attendedClasses = rows.reduce((s, r) => s + r.attendedClasses, 0);
  const overallPercentage = totalClasses > 0 ? round2((attendedClasses / totalClasses) * 100) : 0;
  res.json({
    semesters: db.semesters,
    selectedSemesterId: semesterId,
    rows,
    summary: {
      totalClasses,
      attendedClasses,
      absentClasses: Math.max(0, totalClasses - attendedClasses),
      overallPercentage,
      status: computeAttendanceStatus(overallPercentage),
      minimumThreshold: MIN_ATTENDANCE_THRESHOLD,
      classesNeededFor75: classesNeededFor75(attendedClasses, totalClasses),
      shortageCount: rows.filter((r) => r.attendancePercentage < MIN_ATTENDANCE_THRESHOLD).length,
    },
  });
});

app.get('/api/student/assignments', requireAuth(UserRole.STUDENT), (req: AuthedRequest, res: Response) => {
  const student = getAuthedStudent(req, res);
  if (!student) return;
  const semesterId = req.query.semesterId ? Number(req.query.semesterId) : undefined;
  const statusFilter = String(req.query.status || '').toUpperCase();
  let rows = getStudentAssignmentViews(student.studentId, semesterId);
  if (statusFilter && Object.values(AssignmentStatus).includes(statusFilter as AssignmentStatus)) {
    rows = rows.filter((r) => r.submissionStatus === statusFilter);
  }
  res.json({ semesters: db.semesters, rows });
});

app.post('/api/student/assignments/:assignmentId/submit', requireAuth(UserRole.STUDENT), (req: AuthedRequest, res: Response) => {
  const student = getAuthedStudent(req, res);
  if (!student) return;

  const assignmentId = Number(req.params.assignmentId);
  const assignment = db.assignments.find((a) => a.assignmentId === assignmentId);
  if (!assignment) {
    res.status(404).json({ error: 'Assignment not found.' });
    return;
  }

  let fileName: string | null = null;
  let fileSize: number | null = null;
  let storedFileName: string | null = null;

  if (req.body?.fileBase64 && req.body?.fileName) {
    const rawName = String(req.body.fileName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
    const ext = path.extname(rawName).toLowerCase();
    if (!ALLOWED_UPLOAD_EXTS.has(ext)) {
      res.status(400).json({ error: 'Unsupported file type. Allowed: PDF, DOC, DOCX, TXT, PNG, JPG.' });
      return;
    }

    const base64Str = String(req.body.fileBase64);
    const cleanBase64 = base64Str.includes(',') ? base64Str.split(',')[1] : base64Str;
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Uploaded file must be under 4 MB.' });
      return;
    }

    storedFileName = `${crypto.randomUUID()}${ext}`;
    const resolved = path.resolve(UPLOAD_DIR, storedFileName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid file path.' });
      return;
    }
    fs.writeFileSync(resolved, buffer);
    fileName = rawName;
    fileSize = buffer.length;
  }

  let sa = db.studentAssignments.find(
    (x) => x.assignmentId === assignmentId && x.studentId === student.studentId
  );
  const nowIso = new Date().toISOString();
  if (!sa) {
    sa = {
      id: db.counters.studentAssignmentId++,
      assignmentId,
      studentId: student.studentId,
      submissionStatus: AssignmentStatus.SUBMITTED,
      marksObtained: null,
      feedback: String(req.body?.note || '').trim() || null,
      submittedAt: nowIso,
      fileName,
      fileSize,
      storedFileName,
    };
    db.studentAssignments.push(sa);
  } else {
    sa.submissionStatus = sa.submissionStatus === AssignmentStatus.EVALUATED ? AssignmentStatus.EVALUATED : AssignmentStatus.SUBMITTED;
    sa.submittedAt = nowIso;
    if (fileName && storedFileName) {
      sa.fileName = fileName;
      sa.fileSize = fileSize;
      sa.storedFileName = storedFileName;
    }
  }

  saveDatabase(db);
  res.json({ ok: true, submission: sa });
});

app.get('/api/student/semesters', requireAuth(UserRole.STUDENT), (req: AuthedRequest, res: Response) => {
  const student = getAuthedStudent(req, res);
  if (!student) return;
  res.json({ semesters: buildSemesterOverviews(student.studentId) });
});

app.get('/api/student/report', requireAuth(UserRole.STUDENT), (req: AuthedRequest, res: Response) => {
  const student = getAuthedStudent(req, res);
  if (!student) return;
  const dash = buildStudentDashboard(student);
  const report: StudentReportDTO = {
    generatedAt: new Date().toISOString(),
    collegeName: 'AMC Engineering College',
    student,
    stats: dash.stats,
    semesters: buildSemesterOverviews(student.studentId),
    marks: getStudentMarksRows(student.studentId),
    attendance: getStudentAttendanceRows(student.studentId),
    assignments: getStudentAssignmentViews(student.studentId),
  };
  res.json(report);
});

// Protected file download route (owner student OR authenticated teacher)
app.get('/api/files/:submissionId', requireAuth(), (req: AuthedRequest, res: Response) => {
  const submissionId = Number(req.params.submissionId);
  const sa = db.studentAssignments.find((x) => x.id === submissionId);
  if (!sa || !sa.storedFileName) {
    res.status(404).json({ error: 'Uploaded file not found.' });
    return;
  }
  if (req.auth?.role === UserRole.STUDENT && sa.studentId !== req.auth.sub) {
    res.status(403).json({ error: 'You cannot access another student’s submission.' });
    return;
  }
  const resolved = path.resolve(UPLOAD_DIR, sa.storedFileName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File is unavailable.' });
    return;
  }
  res.download(resolved, sa.fileName || 'submission');
});

// ---------------------------------------------------------------------------
// Teacher Protected Routes
// ---------------------------------------------------------------------------
app.get('/api/teacher/overview', requireAuth(UserRole.TEACHER), (req: AuthedRequest, res: Response) => {
  const teacher = db.teachers.find((t) => t.teacherId === req.auth?.sub) || db.teachers[0];
  const currentSem = db.semesters.find((s) => s.isCurrent) || db.semesters[db.semesters.length - 1];

  const snapshots = db.students.map((s) => {
    const dash = buildStudentDashboard(s);
    return {
      studentId: s.studentId,
      usn: s.usn,
      fullName: s.fullName,
      section: s.section,
      currentSemester: s.currentSemester,
      cgpa: dash.stats.cgpa,
      overallPercentage: dash.stats.overallPercentage,
      attendancePercentage: dash.stats.attendancePercentage,
      attendanceStatus: dash.stats.attendanceStatus,
      pendingAssignments: dash.stats.pendingAssignments + dash.stats.overdueAssignments,
    };
  });

  const allCurrentMarks = db.students.flatMap((s) => getStudentMarksRows(s.studentId, currentSem.semesterId));
  const gradeCounts = new Map<string, number>();
  for (const g of ['O', 'A+', 'A', 'B+', 'B', 'C', 'P', 'F']) gradeCounts.set(g, 0);
  for (const m of allCurrentMarks) {
    gradeCounts.set(m.grade, (gradeCounts.get(m.grade) || 0) + 1);
  }

  const attendanceShortages = db.attendance
    .filter((a) => a.semesterId === currentSem.semesterId)
    .map((a) => {
      const pct = a.totalClasses > 0 ? round2((a.attendedClasses / a.totalClasses) * 100) : 0;
      if (pct >= MIN_ATTENDANCE_THRESHOLD) return null;
      const st = db.students.find((s) => s.studentId === a.studentId);
      const co = db.courses.find((c) => c.courseId === a.courseId);
      if (!st || !co) return null;
      return {
        studentId: st.studentId,
        usn: st.usn,
        fullName: st.fullName,
        section: st.section,
        courseCode: co.courseCode,
        courseName: co.courseName,
        attendancePercentage: pct,
        attendedClasses: a.attendedClasses,
        totalClasses: a.totalClasses,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.attendancePercentage - b.attendancePercentage);

  const currentCourses = db.courses.filter((c) => c.semesterId === currentSem.semesterId);
  const subjectPerformance = currentCourses.map((c) => {
    const mRows = allCurrentMarks.filter((m) => m.courseId === c.courseId);
    const aRows = db.attendance.filter((a) => a.courseId === c.courseId);
    const avgPercentage = mRows.length > 0 ? round2(mRows.reduce((s, r) => s + r.percentage, 0) / mRows.length) : 0;
    const totalCls = aRows.reduce((s, r) => s + r.totalClasses, 0);
    const attCls = aRows.reduce((s, r) => s + r.attendedClasses, 0);
    return {
      courseCode: c.courseCode,
      courseName: c.courseName,
      avgPercentage,
      avgAttendance: totalCls > 0 ? round2((attCls / totalCls) * 100) : 0,
    };
  });

  const pendingEvaluations = db.studentAssignments.filter(
    (sa) => sa.submissionStatus === AssignmentStatus.SUBMITTED
  ).length;
  const passCount = allCurrentMarks.filter((m) => m.resultStatus === ResultStatus.PASS).length;

  const dto: TeacherOverviewDTO = {
    teacher: sanitizeTeacher(teacher),
    stats: {
      totalStudents: db.students.length,
      totalCourses: db.courses.length,
      totalAssignments: db.assignments.length,
      averageCgpa: snapshots.length > 0 ? round2(snapshots.reduce((s, x) => s + x.cgpa, 0) / snapshots.length) : 0,
      averageAttendance: snapshots.length > 0 ? round2(snapshots.reduce((s, x) => s + x.attendancePercentage, 0) / snapshots.length) : 0,
      shortageStudentsCount: snapshots.filter((x) => x.attendancePercentage < MIN_ATTENDANCE_THRESHOLD).length,
      pendingEvaluations,
      passRate: allCurrentMarks.length > 0 ? round2((passCount / allCurrentMarks.length) * 100) : 100,
    },
    attendanceShortages,
    gradeDistribution: Array.from(gradeCounts.entries()).map(([grade, count]) => ({ grade, count })),
    subjectPerformance,
    studentSnapshots: snapshots,
  };

  res.json(dto);
});

app.get('/api/teacher/semesters', requireAuth(UserRole.TEACHER), (_req, res) => {
  res.json(db.semesters);
});

app.get('/api/teacher/students', requireAuth(UserRole.TEACHER), (_req, res) => {
  const enriched = db.students.map((s) => {
    const dash = buildStudentDashboard(s);
    return {
      ...s,
      cgpa: dash.stats.cgpa,
      overallPercentage: dash.stats.overallPercentage,
      attendancePercentage: dash.stats.attendancePercentage,
      attendanceStatus: dash.stats.attendanceStatus,
    };
  });
  res.json(enriched);
});

app.post('/api/teacher/students', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const usn = String(req.body?.usn || '').trim().toUpperCase();
  const fullName = String(req.body?.fullName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const dob = String(req.body?.dob || '').trim();
  const section = String(req.body?.section || 'A').trim().toUpperCase().slice(0, 4);
  const currentSemester = Number(req.body?.currentSemester || 6);

  if (!usn || !fullName || !dob || !email) {
    res.status(400).json({ error: 'USN, full name, email, and date of birth are required.' });
    return;
  }
  if (db.students.some((s) => s.usn.toUpperCase() === usn)) {
    res.status(409).json({ error: `A student with USN ${usn} already exists.` });
    return;
  }

  const newStudent: StudentProfile = {
    studentId: db.counters.studentId++,
    usn,
    fullName,
    email,
    dob,
    admissionNumber: String(req.body?.admissionNumber || `AMC/2025/CSE/${usn.slice(-3)}`),
    admissionDate: String(req.body?.admissionDate || new Date().toISOString().slice(0, 10)),
    academicYear: String(req.body?.academicYear || '2025-26'),
    department: String(req.body?.department || 'Computer Science & Engineering'),
    section,
    currentSemester: Number.isFinite(currentSemester) ? Math.min(8, Math.max(1, currentSemester)) : 6,
    avatarUrl: AVATAR_KARTHIK,
    phone: String(req.body?.phone || '+91 98000 00000'),
    mentorName: 'Dr. Anitha Rao',
  };
  db.students.push(newStudent);

  // Enroll into current semester courses with default rows
  const targetSem = db.semesters.find((s) => s.semesterNumber === newStudent.currentSemester)
    || db.semesters.find((s) => s.isCurrent)
    || db.semesters[db.semesters.length - 1];
  for (const c of db.courses.filter((x) => x.semesterId === targetSem.semesterId)) {
    db.studentCourses.push({ studentId: newStudent.studentId, courseId: c.courseId, semesterId: c.semesterId });
    db.marks.push({
      markId: db.counters.markId++,
      studentId: newStudent.studentId,
      courseId: c.courseId,
      semesterId: c.semesterId,
      internalMarks: 0,
      assignmentMarks: 0,
      externalMarks: 0,
      maxMarks: c.totalMax,
    });
    db.attendance.push({
      attendanceId: db.counters.attendanceId++,
      studentId: newStudent.studentId,
      courseId: c.courseId,
      semesterId: c.semesterId,
      totalClasses: 0,
      attendedClasses: 0,
    });
  }

  saveDatabase(db);
  res.status(201).json(newStudent);
});

app.put('/api/teacher/students/:id', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const st = db.students.find((s) => s.studentId === id);
  if (!st) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  if (req.body?.fullName) st.fullName = String(req.body.fullName).trim();
  if (req.body?.email) st.email = String(req.body.email).trim().toLowerCase();
  if (req.body?.section) st.section = String(req.body.section).trim().toUpperCase().slice(0, 4);
  if (req.body?.phone) st.phone = String(req.body.phone).trim();
  if (req.body?.department) st.department = String(req.body.department).trim();
  if (req.body?.dob) st.dob = String(req.body.dob).trim();
  saveDatabase(db);
  res.json(st);
});

app.get('/api/teacher/courses', requireAuth(UserRole.TEACHER), (_req, res) => {
  const enriched = db.courses.map((c) => {
    const sem = db.semesters.find((s) => s.semesterId === c.semesterId);
    return {
      ...c,
      semesterNumber: sem?.semesterNumber ?? 6,
      semesterLabel: sem?.label ?? 'Semester 6',
      academicYear: sem?.academicYear ?? '2025-26',
    };
  });
  res.json(enriched);
});

app.post('/api/teacher/courses', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const courseCode = String(req.body?.courseCode || '').trim().toUpperCase();
  const courseName = String(req.body?.courseName || '').trim();
  const semesterId = Number(req.body?.semesterId || 6);
  const credits = Math.max(1, Math.min(6, Number(req.body?.credits || 3)));
  const facultyName = String(req.body?.facultyName || 'Dr. Anitha Rao').trim();

  if (!courseCode || !courseName) {
    res.status(400).json({ error: 'Course code and name are required.' });
    return;
  }
  if (db.courses.some((c) => c.courseCode.toUpperCase() === courseCode)) {
    res.status(409).json({ error: `Course code ${courseCode} already exists.` });
    return;
  }

  const course: CourseRecord = {
    courseId: db.counters.courseId++,
    courseCode,
    courseName,
    department: String(req.body?.department || 'CSE').trim(),
    semesterId,
    credits,
    internalMax: 30,
    assignmentMax: 20,
    externalMax: 50,
    totalMax: 100,
    facultyName,
  };
  db.courses.push(course);

  for (const s of db.students) {
    db.studentCourses.push({ studentId: s.studentId, courseId: course.courseId, semesterId });
    db.marks.push({
      markId: db.counters.markId++,
      studentId: s.studentId,
      courseId: course.courseId,
      semesterId,
      internalMarks: 0,
      assignmentMarks: 0,
      externalMarks: 0,
      maxMarks: 100,
    });
    db.attendance.push({
      attendanceId: db.counters.attendanceId++,
      studentId: s.studentId,
      courseId: course.courseId,
      semesterId,
      totalClasses: 0,
      attendedClasses: 0,
    });
  }

  saveDatabase(db);
  res.status(201).json(course);
});

app.get('/api/teacher/marks', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const courseId = Number(req.query.courseId);
  const course = db.courses.find((c) => c.courseId === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const entries: TeacherMarkEntry[] = db.students.map((st) => {
    const existing = db.marks.find((m) => m.studentId === st.studentId && m.courseId === course.courseId);
    const iM = existing?.internalMarks ?? 0;
    const aM = existing?.assignmentMarks ?? 0;
    const eM = existing?.externalMarks ?? 0;
    const g = computeGradeInfo(iM, aM, eM, course.totalMax, course.externalMax);
    return {
      studentId: st.studentId,
      usn: st.usn,
      fullName: st.fullName,
      section: st.section,
      avatarUrl: st.avatarUrl,
      internalMarks: iM,
      assignmentMarks: aM,
      externalMarks: eM,
      totalMarks: g.totalMarks,
      maxMarks: course.totalMax,
      percentage: g.percentage,
      grade: g.grade,
      gradePoint: g.gradePoint,
      resultStatus: g.resultStatus,
    };
  });

  res.json({ course, entries });
});

app.put('/api/teacher/marks', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const courseId = Number(req.body?.courseId);
  const updates = Array.isArray(req.body?.entries) ? req.body.entries : [];
  const course = db.courses.find((c) => c.courseId === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  for (const item of updates) {
    const studentId = Number(item.studentId);
    if (!db.students.some((s) => s.studentId === studentId)) continue;
    const internalMarks = Math.max(0, Math.min(course.internalMax, Number(item.internalMarks) || 0));
    const assignmentMarks = Math.max(0, Math.min(course.assignmentMax, Number(item.assignmentMarks) || 0));
    const externalMarks = Math.max(0, Math.min(course.externalMax, Number(item.externalMarks) || 0));

    let row = db.marks.find((m) => m.studentId === studentId && m.courseId === course.courseId);
    if (!row) {
      row = {
        markId: db.counters.markId++,
        studentId,
        courseId: course.courseId,
        semesterId: course.semesterId,
        internalMarks,
        assignmentMarks,
        externalMarks,
        maxMarks: course.totalMax,
      };
      db.marks.push(row);
    } else {
      row.internalMarks = internalMarks;
      row.assignmentMarks = assignmentMarks;
      row.externalMarks = externalMarks;
      row.maxMarks = course.totalMax;
    }
  }

  saveDatabase(db);
  res.json({ ok: true, updated: updates.length });
});

app.get('/api/teacher/attendance', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const courseId = Number(req.query.courseId);
  const course = db.courses.find((c) => c.courseId === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const entries: TeacherAttendanceEntry[] = db.students.map((st) => {
    const row = db.attendance.find((a) => a.studentId === st.studentId && a.courseId === course.courseId);
    const totalClasses = row?.totalClasses ?? 0;
    const attendedClasses = row?.attendedClasses ?? 0;
    const pct = totalClasses > 0 ? round2((attendedClasses / totalClasses) * 100) : 0;
    return {
      studentId: st.studentId,
      usn: st.usn,
      fullName: st.fullName,
      section: st.section,
      avatarUrl: st.avatarUrl,
      totalClasses,
      attendedClasses,
      absentClasses: Math.max(0, totalClasses - attendedClasses),
      attendancePercentage: pct,
      status: computeAttendanceStatus(pct),
    };
  });

  res.json({ course, entries });
});

app.put('/api/teacher/attendance', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const courseId = Number(req.body?.courseId);
  const updates = Array.isArray(req.body?.entries) ? req.body.entries : [];
  const course = db.courses.find((c) => c.courseId === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  for (const item of updates) {
    const studentId = Number(item.studentId);
    if (!db.students.some((s) => s.studentId === studentId)) continue;
    const totalClasses = Math.max(0, Math.round(Number(item.totalClasses) || 0));
    const attendedClasses = Math.max(0, Math.min(totalClasses, Math.round(Number(item.attendedClasses) || 0)));

    let row = db.attendance.find((a) => a.studentId === studentId && a.courseId === course.courseId);
    if (!row) {
      row = {
        attendanceId: db.counters.attendanceId++,
        studentId,
        courseId: course.courseId,
        semesterId: course.semesterId,
        totalClasses,
        attendedClasses,
      };
      db.attendance.push(row);
    } else {
      row.totalClasses = totalClasses;
      row.attendedClasses = attendedClasses;
    }
  }

  saveDatabase(db);
  res.json({ ok: true, updated: updates.length });
});

app.get('/api/teacher/assignments', requireAuth(UserRole.TEACHER), (_req, res) => {
  const rows: TeacherAssignmentSummary[] = db.assignments
    .map((a) => {
      const course = db.courses.find((c) => c.courseId === a.courseId);
      const sem = db.semesters.find((s) => s.semesterId === a.semesterId);
      if (!course || !sem) return null;
      let submittedCount = 0;
      let evaluatedCount = 0;
      let pendingCount = 0;
      let overdueCount = 0;
      for (const st of db.students) {
        const sa = db.studentAssignments.find((x) => x.assignmentId === a.assignmentId && x.studentId === st.studentId);
        const eff = getEffectiveAssignmentStatus(a.dueDate, sa);
        if (eff === AssignmentStatus.EVALUATED) evaluatedCount++;
        else if (eff === AssignmentStatus.SUBMITTED) submittedCount++;
        else if (eff === AssignmentStatus.OVERDUE) overdueCount++;
        else pendingCount++;
      }
      return {
        assignmentId: a.assignmentId,
        courseId: course.courseId,
        courseCode: course.courseCode,
        courseName: course.courseName,
        semesterId: sem.semesterId,
        semesterNumber: sem.semesterNumber,
        title: a.title,
        description: a.description,
        assignedDate: a.assignedDate,
        dueDate: a.dueDate,
        maximumMarks: a.maximumMarks,
        totalStudents: db.students.length,
        submittedCount,
        evaluatedCount,
        pendingCount,
        overdueCount,
      } satisfies TeacherAssignmentSummary;
    })
    .filter((x): x is TeacherAssignmentSummary => x !== null)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));

  res.json(rows);
});

app.post('/api/teacher/assignments', requireAuth(UserRole.TEACHER), (req: AuthedRequest, res: Response) => {
  const courseId = Number(req.body?.courseId);
  const title = String(req.body?.title || '').trim();
  const description = String(req.body?.description || '').trim();
  const dueDate = String(req.body?.dueDate || '').trim();
  const assignedDate = String(req.body?.assignedDate || new Date().toISOString().slice(0, 10)).trim();
  const maximumMarks = Math.max(1, Math.min(100, Number(req.body?.maximumMarks || 20)));

  const course = db.courses.find((c) => c.courseId === courseId);
  if (!course || !title || !description || !dueDate) {
    res.status(400).json({ error: 'Course, title, description, and due date are required.' });
    return;
  }

  const assignment: StoredAssignment = {
    assignmentId: db.counters.assignmentId++,
    courseId: course.courseId,
    semesterId: course.semesterId,
    title,
    description,
    assignedDate,
    dueDate,
    maximumMarks,
    createdByTeacherId: req.auth?.sub || 1,
  };
  db.assignments.push(assignment);

  for (const st of db.students) {
    db.studentAssignments.push({
      id: db.counters.studentAssignmentId++,
      assignmentId: assignment.assignmentId,
      studentId: st.studentId,
      submissionStatus: AssignmentStatus.PENDING,
      marksObtained: null,
      feedback: null,
      submittedAt: null,
      fileName: null,
      fileSize: null,
      storedFileName: null,
    });
  }

  saveDatabase(db);
  res.status(201).json(assignment);
});

app.delete('/api/teacher/assignments/:id', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const idx = db.assignments.findIndex((a) => a.assignmentId === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Assignment not found.' });
    return;
  }
  db.assignments.splice(idx, 1);
  db.studentAssignments = db.studentAssignments.filter((sa) => sa.assignmentId !== id);
  saveDatabase(db);
  res.json({ ok: true });
});

app.get('/api/teacher/assignments/:id/submissions', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const assignmentId = Number(req.params.id);
  const assignment = db.assignments.find((a) => a.assignmentId === assignmentId);
  if (!assignment) {
    res.status(404).json({ error: 'Assignment not found.' });
    return;
  }
  const rows: TeacherSubmissionRow[] = db.students.map((st) => {
    const sa = db.studentAssignments.find((x) => x.assignmentId === assignmentId && x.studentId === st.studentId);
    return {
      studentAssignmentId: sa?.id ?? null,
      assignmentId,
      studentId: st.studentId,
      usn: st.usn,
      fullName: st.fullName,
      section: st.section,
      avatarUrl: st.avatarUrl,
      submissionStatus: getEffectiveAssignmentStatus(assignment.dueDate, sa),
      marksObtained: sa?.marksObtained ?? null,
      maximumMarks: assignment.maximumMarks,
      feedback: sa?.feedback ?? null,
      submittedAt: sa?.submittedAt ?? null,
      fileName: sa?.fileName ?? null,
      fileSize: sa?.fileSize ?? null,
      hasFile: Boolean(sa?.storedFileName),
    };
  });
  res.json({ assignment, rows });
});

app.put('/api/teacher/submissions', requireAuth(UserRole.TEACHER), (req: Request, res: Response) => {
  const assignmentId = Number(req.body?.assignmentId);
  const studentId = Number(req.body?.studentId);
  const assignment = db.assignments.find((a) => a.assignmentId === assignmentId);
  if (!assignment || !db.students.some((s) => s.studentId === studentId)) {
    res.status(404).json({ error: 'Assignment or student not found.' });
    return;
  }

  const rawStatus = String(req.body?.submissionStatus || AssignmentStatus.EVALUATED).toUpperCase();
  const status = Object.values(AssignmentStatus).includes(rawStatus as AssignmentStatus)
    ? (rawStatus as AssignmentStatus)
    : AssignmentStatus.EVALUATED;
  const marksRaw = req.body?.marksObtained;
  const marksObtained =
    marksRaw === null || marksRaw === '' || marksRaw === undefined
      ? null
      : Math.max(0, Math.min(assignment.maximumMarks, Number(marksRaw)));
  const feedback = String(req.body?.feedback || '').trim() || null;

  let sa = db.studentAssignments.find((x) => x.assignmentId === assignmentId && x.studentId === studentId);
  if (!sa) {
    sa = {
      id: db.counters.studentAssignmentId++,
      assignmentId,
      studentId,
      submissionStatus: status,
      marksObtained,
      feedback,
      submittedAt: status === AssignmentStatus.SUBMITTED || status === AssignmentStatus.EVALUATED ? new Date().toISOString() : null,
      fileName: null,
      fileSize: null,
      storedFileName: null,
    };
    db.studentAssignments.push(sa);
  } else {
    sa.submissionStatus = status;
    sa.marksObtained = marksObtained;
    sa.feedback = feedback;
    if ((status === AssignmentStatus.SUBMITTED || status === AssignmentStatus.EVALUATED) && !sa.submittedAt) {
      sa.submittedAt = new Date().toISOString();
    }
  }

  saveDatabase(db);
  res.json({ ok: true, submission: sa });
});

app.get('/api/teacher/reports', requireAuth(UserRole.TEACHER), (_req, res) => {
  const rows = db.students.map((st) => {
    const dash = buildStudentDashboard(st);
    return {
      studentId: st.studentId,
      usn: st.usn,
      fullName: st.fullName,
      department: st.department,
      section: st.section,
      currentSemester: st.currentSemester,
      cgpa: dash.stats.cgpa,
      currentSgpa: dash.stats.currentSgpa,
      overallPercentage: dash.stats.overallPercentage,
      totalMarksObtained: dash.stats.totalMarksObtained,
      maxTotalMarks: dash.stats.maxTotalMarks,
      attendancePercentage: dash.stats.attendancePercentage,
      attendanceStatus: dash.stats.attendanceStatus,
      completedAssignments: dash.stats.completedAssignments,
      totalAssignments: dash.stats.totalAssignments,
    };
  });
  res.json({ generatedAt: new Date().toISOString(), rows });
});

// SQL migration script viewer/download
app.get('/api/sql-migration', requireAuth(UserRole.TEACHER), (_req, res) => {
  if (!fs.existsSync(SQL_FILE)) {
    res.status(404).json({ error: 'Migration script not found.' });
    return;
  }
  const sql = fs.readFileSync(SQL_FILE, 'utf-8');
  res.json({ fileName: 'V2__upgrade_student_portal.sql', sql });
});

// ---------------------------------------------------------------------------
// Start Server + Vite Middleware
// ---------------------------------------------------------------------------
async function start(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AMC Engineering College Portal listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
