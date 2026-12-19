export const UserRole = {
  STUDENT: 'STUDENT',
  TEACHER: 'TEACHER',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const AssignmentStatus = {
  PENDING: 'PENDING',
  SUBMITTED: 'SUBMITTED',
  OVERDUE: 'OVERDUE',
  EVALUATED: 'EVALUATED',
} as const;
export type AssignmentStatus = (typeof AssignmentStatus)[keyof typeof AssignmentStatus];

export const AttendanceStatus = {
  GOOD: 'Good',
  AVERAGE: 'Average',
  SHORTAGE: 'Attendance Shortage',
} as const;
export type AttendanceStatus = (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

export const ResultStatus = {
  PASS: 'PASS',
  FAIL: 'FAIL',
  ABSENT: 'ABSENT',
  PENDING: 'PENDING',
} as const;
export type ResultStatus = (typeof ResultStatus)[keyof typeof ResultStatus];

export interface AuthSession {
  token: string;
  role: UserRole;
  user: StudentProfile | TeacherProfile;
}

export interface TeacherProfile {
  teacherId: number;
  name: string;
  email: string;
  department: string;
  designation: string;
  employeeCode: string;
  avatarUrl: string;
}

export interface StudentProfile {
  studentId: number;
  usn: string;
  fullName: string;
  email: string;
  dob: string;
  admissionNumber: string;
  admissionDate: string;
  academicYear: string;
  department: string;
  section: string;
  currentSemester: number;
  avatarUrl: string;
  phone: string;
  mentorName: string;
}

export interface SemesterRecord {
  semesterId: number;
  semesterNumber: number;
  academicYear: string;
  label: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface CourseRecord {
  courseId: number;
  courseCode: string;
  courseName: string;
  department: string;
  semesterId: number;
  credits: number;
  internalMax: number;
  assignmentMax: number;
  externalMax: number;
  totalMax: number;
  facultyName: string;
}

export interface MarkRow {
  markId: number;
  studentId: number;
  courseId: number;
  courseCode: string;
  courseName: string;
  semesterId: number;
  semesterNumber: number;
  credits: number;
  internalMarks: number;
  internalMax: number;
  assignmentMarks: number;
  assignmentMax: number;
  externalMarks: number;
  externalMax: number;
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  gradePoint: number;
  resultStatus: ResultStatus;
}

export interface AttendanceRow {
  attendanceId: number;
  studentId: number;
  courseId: number;
  courseCode: string;
  courseName: string;
  semesterId: number;
  semesterNumber: number;
  totalClasses: number;
  attendedClasses: number;
  absentClasses: number;
  attendancePercentage: number;
  status: AttendanceStatus;
  classesNeededFor75: number;
  safeSkips: number;
}

export interface AssignmentView {
  assignmentId: number;
  studentAssignmentId: number | null;
  courseId: number;
  courseCode: string;
  courseName: string;
  semesterId: number;
  semesterNumber: number;
  title: string;
  description: string;
  assignedDate: string;
  dueDate: string;
  maximumMarks: number;
  submissionStatus: AssignmentStatus;
  marksObtained: number | null;
  feedback: string | null;
  submittedAt: string | null;
  fileName: string | null;
  fileSize: number | null;
  hasFile: boolean;
}

export interface SemesterOverviewItem {
  semesterId: number;
  semesterNumber: number;
  academicYear: string;
  label: string;
  isCurrent: boolean;
  totalSubjects: number;
  completedSubjects: number;
  totalCredits: number;
  totalMarksObtained: number;
  maxTotalMarks: number;
  averageMarks: number;
  semesterPercentage: number;
  sgpa: number;
  attendancePercentage: number;
  attendanceStatus: AttendanceStatus;
  totalAssignments: number;
  completedAssignments: number;
  assignmentCompletionRate: number;
}

export interface StudentDashboardDTO {
  student: StudentProfile;
  currentSemester: SemesterRecord;
  stats: {
    cgpa: number;
    currentSgpa: number;
    overallPercentage: number;
    attendancePercentage: number;
    attendanceStatus: AttendanceStatus;
    totalSubjects: number;
    completedAssignments: number;
    pendingAssignments: number;
    overdueAssignments: number;
    evaluatedAssignments: number;
    totalAssignments: number;
    totalClassesConducted: number;
    totalClassesAttended: number;
    totalClassesAbsent: number;
    semesterProgressPercentage: number;
    totalMarksObtained: number;
    maxTotalMarks: number;
    creditsEarned: number;
    minimumAttendanceThreshold: number;
    shortageSubjectsCount: number;
  };
  subjectMarks: MarkRow[];
  semesterTrend: Array<{
    semesterLabel: string;
    semesterNumber: number;
    sgpa: number;
    cgpa: number;
    percentage: number;
    attendance: number;
  }>;
  attendanceOverview: AttendanceRow[];
  assignmentBreakdown: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  recentAssignments: AssignmentView[];
}

export interface StudentReportDTO {
  generatedAt: string;
  collegeName: string;
  student: StudentProfile;
  stats: StudentDashboardDTO['stats'];
  semesters: SemesterOverviewItem[];
  marks: MarkRow[];
  attendance: AttendanceRow[];
  assignments: AssignmentView[];
}

export interface TeacherOverviewDTO {
  teacher: TeacherProfile;
  stats: {
    totalStudents: number;
    totalCourses: number;
    totalAssignments: number;
    averageCgpa: number;
    averageAttendance: number;
    shortageStudentsCount: number;
    pendingEvaluations: number;
    passRate: number;
  };
  attendanceShortages: Array<{
    studentId: number;
    usn: string;
    fullName: string;
    section: string;
    courseCode: string;
    courseName: string;
    attendancePercentage: number;
    attendedClasses: number;
    totalClasses: number;
  }>;
  gradeDistribution: Array<{
    grade: string;
    count: number;
  }>;
  subjectPerformance: Array<{
    courseCode: string;
    courseName: string;
    avgPercentage: number;
    avgAttendance: number;
  }>;
  studentSnapshots: Array<{
    studentId: number;
    usn: string;
    fullName: string;
    section: string;
    currentSemester: number;
    cgpa: number;
    overallPercentage: number;
    attendancePercentage: number;
    attendanceStatus: AttendanceStatus;
    pendingAssignments: number;
  }>;
}

export interface TeacherMarkEntry {
  studentId: number;
  usn: string;
  fullName: string;
  section: string;
  avatarUrl: string;
  internalMarks: number;
  assignmentMarks: number;
  externalMarks: number;
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  gradePoint: number;
  resultStatus: ResultStatus;
}

export interface TeacherAttendanceEntry {
  studentId: number;
  usn: string;
  fullName: string;
  section: string;
  avatarUrl: string;
  totalClasses: number;
  attendedClasses: number;
  absentClasses: number;
  attendancePercentage: number;
  status: AttendanceStatus;
}

export interface TeacherAssignmentSummary {
  assignmentId: number;
  courseId: number;
  courseCode: string;
  courseName: string;
  semesterId: number;
  semesterNumber: number;
  title: string;
  description: string;
  assignedDate: string;
  dueDate: string;
  maximumMarks: number;
  totalStudents: number;
  submittedCount: number;
  evaluatedCount: number;
  pendingCount: number;
  overdueCount: number;
}

export interface TeacherSubmissionRow {
  studentAssignmentId: number | null;
  assignmentId: number;
  studentId: number;
  usn: string;
  fullName: string;
  section: string;
  avatarUrl: string;
  submissionStatus: AssignmentStatus;
  marksObtained: number | null;
  maximumMarks: number;
  feedback: string | null;
  submittedAt: string | null;
  fileName: string | null;
  fileSize: number | null;
  hasFile: boolean;
}
