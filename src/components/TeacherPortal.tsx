import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Database,
  Download,
  FileBarChart2,
  LogOut,
  Menu,
  Plus,
  Printer,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BRAND_CREST,
  apiRequest,
  attendanceTextClass,
  exportCsv,
} from '../lib/api';
import {
  CourseRecord,
  SemesterRecord,
  StudentProfile,
  TeacherOverviewDTO,
  TeacherProfile,
} from '../types/portal';
import { Avatar } from './Avatar';
import {
  TeacherAssignmentsManager,
  TeacherAttendanceManager,
  TeacherMarksManager,
} from './teacher/TeacherModules';

interface TeacherPortalProps {
  token: string;
  initialTeacher: TeacherProfile;
  onLogout: () => void;
}

const NAV_ITEMS = [
  { key: 'overview', label: 'Analytics Overview', icon: BarChart3 },
  { key: 'students', label: 'Student Management', icon: Users },
  { key: 'courses', label: 'Course Management', icon: BookOpen },
  { key: 'marks', label: 'Marks Management', icon: Award },
  { key: 'attendance', label: 'Attendance Management', icon: CalendarCheck },
  { key: 'assignments', label: 'Assignment Management', icon: ClipboardList },
  { key: 'reports', label: 'Academic Reports', icon: FileBarChart2 },
  { key: 'sql', label: 'MySQL Migration Script', icon: Database },
];

type EnrichedStudent = StudentProfile & {
  cgpa: number;
  overallPercentage: number;
  attendancePercentage: number;
  attendanceStatus: string;
};

type EnrichedCourse = CourseRecord & {
  semesterNumber: number;
  semesterLabel: string;
  academicYear: string;
};

export function TeacherPortal({ token, initialTeacher, onLogout }: TeacherPortalProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overview, setOverview] = useState<TeacherOverviewDTO | null>(null);
  const [students, setStudents] = useState<EnrichedStudent[]>([]);
  const [courses, setCourses] = useState<EnrichedCourse[]>([]);
  const [semesters, setSemesters] = useState<SemesterRecord[]>([]);
  const [sqlData, setSqlData] = useState<{ fileName: string; sql: string } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [studentQuery, setStudentQuery] = useState('');
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  // Add student state
  const [newStudent, setNewStudent] = useState({
    usn: '',
    fullName: '',
    email: '',
    dob: '2004-06-15',
    section: 'A',
    phone: '+91 98450 00000',
  });
  // Add course state
  const [newCourse, setNewCourse] = useState({
    courseCode: '',
    courseName: '',
    semesterId: 6,
    credits: 3,
    facultyName: initialTeacher.name,
  });
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<TeacherOverviewDTO>('/api/teacher/overview', {}, token),
      apiRequest<EnrichedStudent[]>('/api/teacher/students', {}, token),
      apiRequest<EnrichedCourse[]>('/api/teacher/courses', {}, token),
      apiRequest<SemesterRecord[]>('/api/teacher/semesters', {}, token),
    ])
      .then(([ov, st, co, se]) => {
        if (!active) return;
        setOverview(ov);
        setStudents(st);
        setCourses(co);
        setSemesters(se);
      })
      .catch(() => {
        // Keep safe state
      });
    return () => {
      active = false;
    };
  }, [token, refreshTick]);

  useEffect(() => {
    if (activeTab === 'sql' && !sqlData) {
      apiRequest<{ fileName: string; sql: string }>('/api/sql-migration', {}, token)
        .then(setSqlData)
        .catch(() => undefined);
    }
  }, [activeTab, sqlData, token]);

  async function handleAddStudent(e: FormEvent) {
    e.preventDefault();
    setModalError(null);
    try {
      await apiRequest('/api/teacher/students', { method: 'POST', body: JSON.stringify(newStudent) }, token);
      setShowAddStudent(false);
      setNewStudent({ usn: '', fullName: '', email: '', dob: '2004-06-15', section: 'A', phone: '+91 98450 00000' });
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to add student.');
    }
  }

  async function handleAddCourse(e: FormEvent) {
    e.preventDefault();
    setModalError(null);
    try {
      await apiRequest('/api/teacher/courses', { method: 'POST', body: JSON.stringify(newCourse) }, token);
      setShowAddCourse(false);
      setNewCourse({ courseCode: '', courseName: '', semesterId: 6, credits: 3, facultyName: initialTeacher.name });
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to add course.');
    }
  }

  function handleExportClassReport() {
    exportCsv(
      'AMC_CSE_Class_Academic_Report.csv',
      ['USN', 'Student Name', 'Section', 'Semester', 'CGPA', 'Overall %', 'Attendance %', 'Attendance Status'],
      students.map((s) => [
        s.usn,
        s.fullName,
        s.section,
        `Sem ${s.currentSemester}`,
        s.cgpa.toFixed(2),
        `${s.overallPercentage.toFixed(1)}%`,
        `${s.attendancePercentage.toFixed(1)}%`,
        s.attendanceStatus,
      ])
    );
  }

  function downloadSqlFile() {
    if (!sqlData) return;
    const blob = new Blob([sqlData.sql], { type: 'application/sql;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sqlData.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const filteredStudents = students.filter((s) => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.usn.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q)
    );
  });

  const teacher = overview?.teacher || initialTeacher;
  const activeNav = NAV_ITEMS.find((n) => n.key === activeTab) || NAV_ITEMS[0];

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className={`flex items-center gap-3 px-4 h-16 border-b border-slate-200/80 ${collapsed ? 'justify-center px-2' : ''}`}>
        <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 p-1 shrink-0">
          <img src={BRAND_CREST} alt="AMC Crest" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
        </div>
        {!collapsed ? (
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-slate-900 truncate">AMC Faculty</p>
            <p className="text-[11px] text-slate-500 truncate">Academic ERP</p>
          </div>
        ) : null}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveTab(item.key);
                setMobileOpen(false);
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-violet-50 to-blue-50 text-violet-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              } ${collapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-violet-700' : 'text-slate-500'}`} />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200/80 space-y-1">
        <button
          type="button"
          onClick={onLogout}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed ? <span>Logout</span> : null}
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="hidden lg:flex w-full items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex">
      <aside className={`hidden lg:flex flex-col bg-white border-r border-slate-200/90 sticky top-0 h-screen shrink-0 transition-all duration-200 no-print ${collapsed ? 'w-[76px]' : 'w-[258px]'}`}>
        {sidebarContent}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-[264px] bg-white shadow-xl flex flex-col">
            <button type="button" onClick={() => setMobileOpen(false)} className="absolute top-4 right-4 text-slate-500 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setMobileOpen(true)} className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer">
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">Faculty Portal</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-display font-semibold text-slate-900 truncate">{activeNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-slate-900 leading-tight">{teacher.name}</p>
              <p className="text-[11px] text-slate-500 leading-tight">{teacher.designation}</p>
            </div>
            <Avatar src={teacher.avatarUrl} name={teacher.name} sizeClass="w-9 h-9 text-xs" />
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1380px] w-full mx-auto">
          {/* OVERVIEW */}
          {activeTab === 'overview' && overview ? (
            <div className="space-y-6 animate-panel">
              <section className="amc-banner-gradient rounded-2xl p-6 sm:p-8 text-white">
                <p className="text-xs text-sky-100 font-medium">
                  {teacher.department} · Academic Year 2025–26
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                  Welcome, {teacher.name}
                </h1>
                <p className="mt-1.5 text-sm text-sky-100 max-w-2xl">
                  Manage student records, marks, attendance, and assignments. Every change saves immediately and updates the corresponding student dashboard.
                </p>
              </section>

              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Enrolled Students', value: String(overview.stats.totalStudents), sub: `${overview.stats.totalCourses} total courses` },
                  { label: 'Cohort Avg CGPA', value: overview.stats.averageCgpa.toFixed(2), sub: `${overview.stats.passRate.toFixed(1)}% pass rate` },
                  { label: 'Avg Attendance', value: `${overview.stats.averageAttendance.toFixed(1)}%`, sub: `${overview.stats.shortageStudentsCount} shortage alert(s)` },
                  { label: 'Pending Evaluations', value: String(overview.stats.pendingEvaluations), sub: `${overview.stats.totalAssignments} active tasks` },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white rounded-xl border border-slate-200/90 p-5">
                    <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                    <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{kpi.value}</p>
                    <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
                  </div>
                ))}
              </section>

              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-7 bg-white rounded-xl border border-slate-200/90 p-6">
                  <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                    Subject-wise Average Performance vs Attendance
                  </h2>
                  <p className="text-xs text-slate-500 mb-5">Current semester cohort averages (%)</p>
                  <div className="h-[270px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.subjectPerformance} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="courseCode" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                        <Bar dataKey="avgPercentage" name="Avg Marks %" fill="#2563eb" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="avgAttendance" name="Avg Attendance %" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="xl:col-span-5 bg-white rounded-xl border border-slate-200/90 p-6">
                  <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                    Grade Distribution
                  </h2>
                  <p className="text-xs text-slate-500 mb-5">Semester 6 course grades across cohort</p>
                  <div className="h-[270px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.gradeDistribution} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="grade" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                        <Bar dataKey="count" name="Students" fill="#6d28d9" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>

              {overview.attendanceShortages.length > 0 ? (
                <section className="bg-white rounded-xl border border-rose-200 overflow-hidden">
                  <div className="px-5 py-4 bg-rose-50 border-b border-rose-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-rose-900">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <h2 className="font-display text-sm font-semibold">Students Below 75% Attendance Threshold</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('attendance')}
                      className="text-xs font-semibold text-rose-800 hover:underline cursor-pointer"
                    >
                      Update Attendance
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-slate-100">
                        {overview.attendanceShortages.slice(0, 8).map((s, idx) => (
                          <tr key={`${s.studentId}-${s.courseCode}-${idx}`}>
                            <td className="py-3 px-5 font-medium text-slate-900">{s.fullName}</td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-500">{s.usn}</td>
                            <td className="py-3 px-4 text-slate-700">{s.courseCode} · {s.courseName}</td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-500 text-right tabular-nums">
                              {s.attendedClasses} / {s.totalClasses}
                            </td>
                            <td className="py-3 px-5 font-mono text-xs font-semibold text-rose-700 text-right tabular-nums">
                              {s.attendancePercentage.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : null}
            </div>
          ) : null}

          {/* STUDENTS */}
          {activeTab === 'students' ? (
            <div className="space-y-5 animate-panel">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">Student Management</h1>
                  <p className="text-sm text-slate-500 mt-1">Directory of enrolled AMC Engineering College students.</p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      placeholder="Search name or USN…"
                      className="h-10 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-xs w-52"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => { setModalError(null); setShowAddStudent(true); }}
                    className="h-10 px-4 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" /> Add Student
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                        <th className="py-3.5 px-5">Student</th>
                        <th className="py-3.5 px-4">USN</th>
                        <th className="py-3.5 px-4">Section</th>
                        <th className="py-3.5 px-4">Email</th>
                        <th className="py-3.5 px-4 text-right">CGPA</th>
                        <th className="py-3.5 px-5 text-right">Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudents.map((s) => (
                        <tr key={s.studentId} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <Avatar src={s.avatarUrl} name={s.fullName} sizeClass="w-8 h-8 text-xs" />
                              <span className="font-medium text-slate-900">{s.fullName}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-700">{s.usn}</td>
                          <td className="py-3.5 px-4 text-xs text-slate-600">Sem {s.currentSemester} · Sec {s.section}</td>
                          <td className="py-3.5 px-4 text-xs text-slate-600">{s.email}</td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-blue-700 tabular-nums">{s.cgpa.toFixed(2)}</td>
                          <td className={`py-3.5 px-5 text-right font-mono text-xs font-semibold tabular-nums ${attendanceTextClass(s.attendancePercentage)}`}>
                            {s.attendancePercentage.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}

          {/* COURSES */}
          {activeTab === 'courses' ? (
            <div className="space-y-5 animate-panel">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">Course Management</h1>
                  <p className="text-sm text-slate-500 mt-1">Manage subjects, credits, faculty assignments, and semester mappings.</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setModalError(null); setShowAddCourse(true); }}
                  className="h-10 px-4 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" /> Add Course
                </button>
              </div>

              <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                        <th className="py-3.5 px-5">Code</th>
                        <th className="py-3.5 px-4">Course Name</th>
                        <th className="py-3.5 px-4">Semester</th>
                        <th className="py-3.5 px-4 text-center">Credits</th>
                        <th className="py-3.5 px-4">Marks Split</th>
                        <th className="py-3.5 px-5">Faculty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {courses.map((c) => (
                        <tr key={c.courseId} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-700">{c.courseCode}</td>
                          <td className="py-3.5 px-4 font-medium text-slate-900">{c.courseName}</td>
                          <td className="py-3.5 px-4 text-xs text-slate-600">{c.semesterLabel} ({c.academicYear})</td>
                          <td className="py-3.5 px-4 text-center font-mono text-xs tabular-nums">{c.credits}</td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-500 tabular-nums">
                            {c.internalMax} Int / {c.assignmentMax} Asg / {c.externalMax} Ext
                          </td>
                          <td className="py-3.5 px-5 text-xs text-slate-700">{c.facultyName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === 'marks' ? (
            <TeacherMarksManager token={token} courses={courses} onSaved={() => setRefreshTick((n) => n + 1)} />
          ) : null}

          {activeTab === 'attendance' ? (
            <TeacherAttendanceManager token={token} courses={courses} onSaved={() => setRefreshTick((n) => n + 1)} />
          ) : null}

          {activeTab === 'assignments' ? (
            <TeacherAssignmentsManager token={token} courses={courses} onSaved={() => setRefreshTick((n) => n + 1)} />
          ) : null}

          {/* REPORTS */}
          {activeTab === 'reports' ? (
            <div className="space-y-5 animate-panel">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">Academic Reports</h1>
                  <p className="text-sm text-slate-500 mt-1">Export consolidated student CGPA and attendance standing.</p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button type="button" onClick={handleExportClassReport} className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-2 cursor-pointer">
                    <Download className="w-4 h-4" /> Export CSV
                  </button>
                  <button type="button" onClick={() => window.print()} className="h-10 px-4 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                    <Printer className="w-4 h-4" /> Print Sheet
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden print-surface">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                        <th className="py-3.5 px-5">USN</th>
                        <th className="py-3.5 px-4">Student Name</th>
                        <th className="py-3.5 px-4">Section</th>
                        <th className="py-3.5 px-4 text-right">CGPA</th>
                        <th className="py-3.5 px-4 text-right">Overall %</th>
                        <th className="py-3.5 px-4 text-right">Attendance %</th>
                        <th className="py-3.5 px-5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students.map((s) => (
                        <tr key={s.studentId}>
                          <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-700">{s.usn}</td>
                          <td className="py-3.5 px-4 font-medium text-slate-900">{s.fullName}</td>
                          <td className="py-3.5 px-4 text-xs text-slate-600">Sec {s.section}</td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-blue-700 tabular-nums">{s.cgpa.toFixed(2)}</td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">{s.overallPercentage.toFixed(1)}%</td>
                          <td className={`py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums ${attendanceTextClass(s.attendancePercentage)}`}>{s.attendancePercentage.toFixed(1)}%</td>
                          <td className={`py-3.5 px-5 text-xs font-semibold ${attendanceTextClass(s.attendancePercentage)}`}>{s.attendanceStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}

          {/* SQL MIGRATION SCRIPT */}
          {activeTab === 'sql' ? (
            <div className="space-y-5 animate-panel">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                    MySQL 8 Migration Script
                  </h1>
                  <p className="text-sm text-slate-500 mt-1">
                    Ready-to-run upgrade script for your existing <span className="font-mono text-slate-700">student_record_db</span> database (preserves all existing tables and student records).
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (sqlData?.sql) {
                        navigator.clipboard.writeText(sqlData.sql);
                        setCopiedSql(true);
                        setTimeout(() => setCopiedSql(false), 2000);
                      }
                    }}
                    className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" /> {copiedSql ? 'Copied' : 'Copy SQL'}
                  </button>
                  <button
                    type="button"
                    onClick={downloadSqlFile}
                    className="h-10 px-4 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Download .sql
                  </button>
                </div>
              </div>

              <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-800 text-xs font-mono text-slate-400">
                  {sqlData?.fileName || 'V2__upgrade_student_portal.sql'}
                </div>
                <pre className="p-5 overflow-x-auto text-xs font-mono text-sky-100 leading-relaxed max-h-[540px]">
                  {sqlData?.sql || 'Loading SQL migration script…'}
                </pre>
              </div>
            </div>
          ) : null}
        </main>
      </div>

      {/* Add Student Modal */}
      {showAddStudent ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">Enroll New Student</h3>
              <button type="button" onClick={() => setShowAddStudent(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {modalError ? <p className="mt-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{modalError}</p> : null}
            <form onSubmit={handleAddStudent} className="mt-4 space-y-3">
              <input required placeholder="USN (e.g. 1AM22CS105)" value={newStudent.usn} onChange={(e) => setNewStudent({ ...newStudent, usn: e.target.value.toUpperCase() })} className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm" />
              <input required placeholder="Full Name" value={newStudent.fullName} onChange={(e) => setNewStudent({ ...newStudent, fullName: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm" />
              <input required type="email" placeholder="Email Address" value={newStudent.email} onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input required type="date" value={newStudent.dob} onChange={(e) => setNewStudent({ ...newStudent, dob: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm" />
                <input required placeholder="Section (A/B)" value={newStudent.section} onChange={(e) => setNewStudent({ ...newStudent, section: e.target.value.toUpperCase() })} className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setShowAddStudent(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-violet-700 text-white text-xs font-semibold cursor-pointer">Save Student</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Add Course Modal */}
      {showAddCourse ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">Add New Course</h3>
              <button type="button" onClick={() => setShowAddCourse(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {modalError ? <p className="mt-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{modalError}</p> : null}
            <form onSubmit={handleAddCourse} className="mt-4 space-y-3">
              <input required placeholder="Course Code (e.g. 21CS67)" value={newCourse.courseCode} onChange={(e) => setNewCourse({ ...newCourse, courseCode: e.target.value.toUpperCase() })} className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm" />
              <input required placeholder="Course Name" value={newCourse.courseName} onChange={(e) => setNewCourse({ ...newCourse, courseName: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <select value={newCourse.semesterId} onChange={(e) => setNewCourse({ ...newCourse, semesterId: Number(e.target.value) })} className="h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white">
                  {semesters.map((s) => (
                    <option key={s.semesterId} value={s.semesterId}>{s.label}</option>
                  ))}
                </select>
                <input required type="number" min={1} max={6} placeholder="Credits" value={newCourse.credits} onChange={(e) => setNewCourse({ ...newCourse, credits: Number(e.target.value) })} className="h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm" />
              </div>
              <input required placeholder="Faculty Name" value={newCourse.facultyName} onChange={(e) => setNewCourse({ ...newCourse, facultyName: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm" />
              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setShowAddCourse(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-violet-700 text-white text-xs font-semibold cursor-pointer">Save Course</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
