import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  FileText,
  Mail,
  Phone,
  Printer,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BRAND_CREST,
  apiRequest,
  attendanceBarClass,
  attendanceColorHex,
  attendanceTextClass,
  downloadAuthenticatedFile,
  exportCsv,
  formatFileSize,
  formatShortDate,
} from '../../lib/api';
import {
  AssignmentStatus,
  AssignmentView,
  AttendanceRow,
  AttendanceStatus,
  MarkRow,
  ResultStatus,
  SemesterOverviewItem,
  SemesterRecord,
  StudentDashboardDTO,
  StudentProfile,
  StudentReportDTO,
} from '../../types/portal';
import { Avatar } from '../Avatar';
import { CircularProgress } from '../CircularProgress';

// ---------------------------------------------------------------------------
// 1. STUDENT PROFILE
// ---------------------------------------------------------------------------
export function StudentProfileView({ profile }: { profile: StudentProfile }) {
  const fields = [
    { label: 'Full Name', value: profile.fullName },
    { label: 'University Seat Number (USN)', value: profile.usn, mono: true },
    { label: 'Email Address', value: profile.email },
    { label: 'Date of Birth', value: formatShortDate(profile.dob), mono: true },
    { label: 'Admission Number', value: profile.admissionNumber, mono: true },
    { label: 'Admission Date', value: formatShortDate(profile.admissionDate), mono: true },
    { label: 'Academic Year', value: profile.academicYear, mono: true },
    { label: 'Department', value: profile.department },
    { label: 'Section', value: `Section ${profile.section}` },
    { label: 'Current Semester', value: `Semester ${profile.currentSemester}` },
    { label: 'Contact Phone', value: profile.phone, mono: true },
    { label: 'Faculty Mentor', value: profile.mentorName },
  ];

  return (
    <div className="space-y-6 animate-panel">
      <div className="amc-banner-gradient rounded-2xl p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center gap-6">
        <Avatar
          src={profile.avatarUrl}
          name={profile.fullName}
          sizeClass="w-24 h-24 text-2xl"
          ringClass="ring-2 ring-white/50"
        />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-sky-100">
            AMC Engineering College · Student Identity Record
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            {profile.fullName}
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-sky-100">
            <span className="font-mono">{profile.usn}</span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> {profile.email}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" /> {profile.phone}
            </span>
          </div>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <p className="text-xs text-sky-100">Current Enrollment</p>
          <p className="font-display text-lg font-semibold mt-0.5">
            Sem {profile.currentSemester} · Sec {profile.section}
          </p>
        </div>
      </div>

      <section className="bg-white rounded-xl border border-slate-200/90 p-6 sm:p-8">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <UserCheck className="w-5 h-5 text-blue-600" />
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Official Academic Details
          </h2>
        </div>

        <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
          {fields.map((f) => (
            <div key={f.label} className="pb-4 border-b border-slate-100">
              <dt className="text-xs font-medium text-slate-500">{f.label}</dt>
              <dd className={`mt-1.5 text-sm font-semibold text-slate-900 ${f.mono ? 'font-mono tabular-nums' : ''}`}>
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. ACADEMIC PERFORMANCE (Analytics + Semester Chart)
// ---------------------------------------------------------------------------
export function StudentPerformanceView({
  dashboard,
  onNavigate,
}: {
  dashboard: StudentDashboardDTO;
  onNavigate: (tab: string) => void;
}) {
  const { subjectMarks, semesterTrend, stats } = dashboard;
  const highest = subjectMarks.reduce<MarkRow | null>((best, r) => (!best || r.percentage > best.percentage ? r : best), null);
  const lowest = subjectMarks.reduce<MarkRow | null>((low, r) => (!low || r.percentage < low.percentage ? r : low), null);
  const passed = subjectMarks.filter((r) => r.resultStatus === ResultStatus.PASS).length;

  return (
    <div className="space-y-6 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Academic Performance
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Comprehensive analytics across internal assessments, assignments, and university examinations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('marks')}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open Marks Sheet
        </button>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Cumulative CGPA', value: stats.cgpa.toFixed(2), meta: `${stats.creditsEarned} credits earned` },
          { label: 'Semester Percentage', value: `${stats.overallPercentage.toFixed(1)}%`, meta: `${stats.totalMarksObtained} / ${stats.maxTotalMarks} marks` },
          { label: 'Strongest Subject', value: highest ? `${highest.percentage.toFixed(0)}%` : '—', meta: highest ? `${highest.courseCode} · ${highest.courseName}` : 'No marks yet' },
          { label: 'Subjects Passed', value: `${passed} / ${subjectMarks.length}`, meta: lowest ? `Focus area: ${lowest.courseCode}` : 'All clear' },
        ].map((item) => (
          <div key={item.label} className="bg-white rounded-xl border border-slate-200/90 p-5">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{item.value}</p>
            <p className="mt-1 text-xs text-slate-500 truncate">{item.meta}</p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200/90 p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            Semester Performance Progression
          </h2>
          <p className="text-xs text-slate-500 mb-5">Overall percentage and attendance rate across semesters</p>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={semesterTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="semesterLabel" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Line type="monotone" dataKey="percentage" name="Percentage %" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="attendance" name="Attendance %" stroke="#7c3aed" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            Current Semester Percentage by Subject
          </h2>
          <p className="text-xs text-slate-500 mb-5">Total percentage achieved per course out of 100%</p>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectMarks} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="courseCode" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="percentage" name="Percentage %" fill="#6d28d9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. MARKS & RESULTS
// ---------------------------------------------------------------------------
interface MarksResponse {
  semesters: SemesterRecord[];
  rows: MarkRow[];
  summary: {
    totalMarksObtained: number;
    maxTotalMarks: number;
    overallPercentage: number;
    sgpa: number;
    cgpa: number;
  };
}

export function StudentMarksView({ token, studentUsn, initialSemesterId }: { token: string; studentUsn: string; initialSemesterId: number }) {
  const [semesterId, setSemesterId] = useState<number>(initialSemesterId);
  const [payload, setPayload] = useState<MarksResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<MarksResponse>(`/api/student/marks?semesterId=${semesterId}`, {}, token)
      .then((res) => {
        if (active) setPayload(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load marks.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [semesterId, token]);

  function handleExportCsv() {
    if (!payload) return;
    exportCsv(
      `AMC_Marks_${studentUsn}_Sem${semesterId}.csv`,
      ['Subject Code', 'Subject Name', 'Internal (30)', 'Assignment (20)', 'External (50)', 'Total', 'Maximum', 'Percentage', 'Grade', 'Result'],
      payload.rows.map((r) => [
        r.courseCode,
        r.courseName,
        r.internalMarks,
        r.assignmentMarks,
        r.externalMarks,
        r.totalMarks,
        r.maxMarks,
        `${r.percentage.toFixed(1)}%`,
        r.grade,
        r.resultStatus,
      ])
    );
  }

  return (
    <div className="space-y-6 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Marks &amp; Results
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Detailed internal assessment, assignment, external marks, grades, and SGPA calculations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={semesterId}
            onChange={(e) => setSemesterId(Number(e.target.value))}
            aria-label="Select semester"
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            {(payload?.semesters || []).map((s) => (
              <option key={s.semesterId} value={s.semesterId}>
                {s.label} ({s.academicYear})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print Report
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">{error}</div>
      ) : null}

      {payload ? (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print-surface">
            <div className="bg-white rounded-xl border border-slate-200/90 p-5">
              <p className="text-xs font-medium text-slate-500">Total Marks Obtained</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {payload.summary.totalMarksObtained}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/90 p-5">
              <p className="text-xs font-medium text-slate-500">Maximum Total Marks</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {payload.summary.maxTotalMarks}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/90 p-5">
              <p className="text-xs font-medium text-slate-500">Overall Percentage</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
                {payload.summary.overallPercentage.toFixed(2)}%
              </p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/90 p-5">
              <p className="text-xs font-medium text-slate-500">SGPA / Cumulative CGPA</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-violet-700 tabular-nums">
                {payload.summary.sgpa.toFixed(2)} / {payload.summary.cgpa.toFixed(2)}
              </p>
            </div>
          </section>

          <section className="bg-white rounded-xl border border-slate-200/90 overflow-hidden print-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-5">Subject Code</th>
                    <th className="py-3.5 px-4">Subject Name</th>
                    <th className="py-3.5 px-3 text-right">Internal</th>
                    <th className="py-3.5 px-3 text-right">Assignment</th>
                    <th className="py-3.5 px-3 text-right">External</th>
                    <th className="py-3.5 px-3 text-right">Total</th>
                    <th className="py-3.5 px-3 text-right">Max</th>
                    <th className="py-3.5 px-3 text-right">Percentage</th>
                    <th className="py-3.5 px-3 text-center">Grade</th>
                    <th className="py-3.5 px-5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payload.rows.map((r) => (
                    <tr key={r.markId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {r.courseCode}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900 min-w-[200px]">
                        {r.courseName}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {r.internalMarks} / {r.internalMax}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {r.assignmentMarks} / {r.assignmentMax}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {r.externalMarks} / {r.externalMax}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {r.totalMarks}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {r.maxMarks}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-blue-700 tabular-nums">
                        {r.percentage.toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono text-xs font-bold text-violet-700">
                        {r.grade}
                      </td>
                      <td
                        className={`py-3.5 px-5 text-center text-xs font-semibold ${
                          r.resultStatus === ResultStatus.PASS ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {r.resultStatus === ResultStatus.PASS ? 'Pass' : 'Fail'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading marks sheet…
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. ATTENDANCE
// ---------------------------------------------------------------------------
interface AttendanceResponse {
  semesters: SemesterRecord[];
  selectedSemesterId: number;
  rows: AttendanceRow[];
  summary: {
    totalClasses: number;
    attendedClasses: number;
    absentClasses: number;
    overallPercentage: number;
    status: AttendanceStatus;
    minimumThreshold: number;
    classesNeededFor75: number;
    shortageCount: number;
  };
}

export function StudentAttendanceView({ token, initialSemesterId }: { token: string; initialSemesterId: number }) {
  const [semesterId, setSemesterId] = useState(initialSemesterId);
  const [payload, setPayload] = useState<AttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<AttendanceResponse>(`/api/student/attendance?semesterId=${semesterId}`, {}, token)
      .then((res) => {
        if (active) setPayload(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [semesterId, token]);

  return (
    <div className="space-y-6 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Attendance
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            85%+ Good · 75%–84% Average · Below 75% Attendance Shortage warning.
          </p>
        </div>

        <select
          value={semesterId}
          onChange={(e) => setSemesterId(Number(e.target.value))}
          aria-label="Select semester"
          className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        >
          {(payload?.semesters || []).map((s) => (
            <option key={s.semesterId} value={s.semesterId}>
              {s.label} ({s.academicYear})
            </option>
          ))}
        </select>
      </div>

      {payload ? (
        <>
          {payload.summary.overallPercentage < payload.summary.minimumThreshold || payload.summary.shortageCount > 0 ? (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-5 py-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-sm text-rose-900">
                <p className="font-display font-semibold">Attendance Shortage Notice</p>
                <p className="text-xs sm:text-sm text-rose-800 mt-0.5 tabular-nums">
                  {payload.summary.classesNeededFor75 > 0
                    ? `Attend the next ${payload.summary.classesNeededFor75} consecutive classes across subjects to bring your overall attendance back to 75%.`
                    : `${payload.summary.shortageCount} subject(s) are currently below the 75% minimum requirement.`}
                </p>
              </div>
            </div>
          ) : null}

          <section className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-4 bg-white rounded-xl border border-slate-200/90 p-6 flex items-center gap-5">
              <CircularProgress
                value={payload.summary.overallPercentage}
                size={104}
                strokeWidth={9}
                color={attendanceColorHex(payload.summary.overallPercentage)}
                label={`${payload.summary.overallPercentage.toFixed(1)}%`}
                sublabel="Overall"
              />
              <div>
                <p className="text-xs text-slate-500">Attendance Status</p>
                <p className={`font-display text-lg font-bold mt-1 ${attendanceTextClass(payload.summary.overallPercentage)}`}>
                  {payload.summary.status}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Minimum required: {payload.summary.minimumThreshold}%
                </p>
              </div>
            </div>

            <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col justify-center">
                <p className="text-xs font-medium text-slate-500">Total Classes Conducted</p>
                <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                  {payload.summary.totalClasses}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col justify-center">
                <p className="text-xs font-medium text-slate-500">Classes Attended</p>
                <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
                  {payload.summary.attendedClasses}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col justify-center">
                <p className="text-xs font-medium text-slate-500">Classes Absent</p>
                <p className="mt-2 font-mono text-3xl font-semibold text-rose-700 tabular-nums">
                  {payload.summary.absentClasses}
                </p>
              </div>
            </div>
          </section>

          {/* Subject-wise Circular Indicators */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {payload.rows.map((row) => (
              <div key={row.attendanceId} className="bg-white rounded-xl border border-slate-200/90 p-5 flex items-center gap-4">
                <CircularProgress
                  value={row.attendancePercentage}
                  size={74}
                  strokeWidth={6}
                  color={attendanceColorHex(row.attendancePercentage)}
                  label={`${row.attendancePercentage.toFixed(0)}%`}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs text-slate-500">{row.courseCode}</p>
                  <p className="text-sm font-semibold text-slate-900 truncate">{row.courseName}</p>
                  <p className={`text-xs font-semibold mt-1 ${attendanceTextClass(row.attendancePercentage)}`}>
                    {row.status}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {row.attendedClasses} attended · {row.absentClasses} absent
                    {row.classesNeededFor75 > 0 ? ` · Need +${row.classesNeededFor75}` : ''}
                  </p>
                </div>
              </div>
            ))}
          </section>

          {/* Exact Attendance Table */}
          <section className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-5">Subject Code</th>
                    <th className="py-3.5 px-4">Subject Name</th>
                    <th className="py-3.5 px-4 text-right">Total Classes</th>
                    <th className="py-3.5 px-4 text-right">Attended</th>
                    <th className="py-3.5 px-4 text-right">Absent</th>
                    <th className="py-3.5 px-5 w-[210px]">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payload.rows.map((r) => (
                    <tr key={r.attendanceId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-700">{r.courseCode}</td>
                      <td className="py-3.5 px-4 font-medium text-slate-900">{r.courseName}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">{r.totalClasses}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-emerald-700 tabular-nums">{r.attendedClasses}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-rose-700 tabular-nums">{r.absentClasses}</td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${attendanceBarClass(r.attendancePercentage)}`}
                              style={{ width: `${Math.min(100, r.attendancePercentage)}%` }}
                            />
                          </div>
                          <span className={`font-mono text-xs font-semibold w-12 text-right tabular-nums ${attendanceTextClass(r.attendancePercentage)}`}>
                            {r.attendancePercentage.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading attendance records…
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. ASSIGNMENTS (with Secure Document Upload)
// ---------------------------------------------------------------------------
export function StudentAssignmentsView({
  token,
  onMutated,
}: {
  token: string;
  onMutated: () => void;
}) {
  const [rows, setRows] = useState<AssignmentView[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [activeSubmit, setActiveSubmit] = useState<AssignmentView | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function loadAssignments() {
    setLoading(true);
    const qs = statusFilter === 'ALL' ? '' : `?status=${statusFilter}`;
    apiRequest<{ rows: AssignmentView[] }>(`/api/student/assignments${qs}`, {}, token)
      .then((res) => setRows(res.rows))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load assignments.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadAssignments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, token]);

  async function handleSubmitAssignment(e: FormEvent) {
    e.preventDefault();
    if (!activeSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      let fileBase64: string | undefined;
      let fileName: string | undefined;
      if (selectedFile) {
        if (selectedFile.size > 4 * 1024 * 1024) {
          throw new Error('File must be smaller than 4 MB.');
        }
        fileName = selectedFile.name;
        fileBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Could not read file.'));
          reader.readAsDataURL(selectedFile);
        });
      }

      await apiRequest(
        `/api/student/assignments/${activeSubmit.assignmentId}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ fileName, fileBase64, note }),
        },
        token
      );
      setActiveSubmit(null);
      setSelectedFile(null);
      setNote('');
      setFeedbackBanner(`Submitted "${activeSubmit.title}" successfully.`);
      loadAssignments();
      onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const tabs = [
    { key: 'ALL', label: 'All' },
    { key: AssignmentStatus.PENDING, label: 'Pending' },
    { key: AssignmentStatus.SUBMITTED, label: 'Submitted' },
    { key: AssignmentStatus.EVALUATED, label: 'Evaluated' },
    { key: AssignmentStatus.OVERDUE, label: 'Overdue' },
  ];

  const statusColor: Record<AssignmentStatus, string> = {
    [AssignmentStatus.EVALUATED]: 'text-blue-700',
    [AssignmentStatus.SUBMITTED]: 'text-violet-700',
    [AssignmentStatus.PENDING]: 'text-amber-700',
    [AssignmentStatus.OVERDUE]: 'text-rose-700',
  };

  return (
    <div className="space-y-6 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Assignments
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track deadlines, upload documents securely, and review faculty grades and feedback.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 overflow-x-auto max-w-full">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === t.key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feedbackBanner ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{feedbackBanner}</span>
          <button type="button" onClick={() => setFeedbackBanner(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading assignments…
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No assignments match the selected filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {rows.map((asg) => (
            <article
              key={asg.assignmentId}
              className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-blue-200 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">{asg.courseCode}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{asg.courseName}</span>
                    </p>
                    <h2 className="font-display text-base font-semibold text-slate-900 mt-1">
                      {asg.title}
                    </h2>
                  </div>
                  <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusColor[asg.submissionStatus]}`}>
                    {asg.submissionStatus.charAt(0) + asg.submissionStatus.slice(1).toLowerCase()}
                  </span>
                </div>

                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{asg.description}</p>

                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Assigned {formatShortDate(asg.assignedDate)}
                  </span>
                  <span>Due {formatShortDate(asg.dueDate)}</span>
                  <span className="font-mono font-semibold text-slate-900">
                    Marks: {asg.marksObtained !== null ? `${asg.marksObtained} / ${asg.maximumMarks}` : `— / ${asg.maximumMarks}`}
                  </span>
                </div>

                {asg.feedback ? (
                  <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">Faculty Feedback: </span>
                    {asg.feedback}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {asg.fileName ? (
                  <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
                    <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="truncate font-medium">{asg.fileName}</span>
                    <span className="text-slate-400 shrink-0">{formatFileSize(asg.fileSize)}</span>
                    {asg.hasFile && asg.studentAssignmentId ? (
                      <button
                        type="button"
                        onClick={() => downloadAuthenticatedFile(asg.studentAssignmentId!, asg.fileName!, token)}
                        className="text-blue-700 hover:underline font-medium shrink-0 cursor-pointer"
                      >
                        Download
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">No document uploaded</span>
                )}

                {asg.submissionStatus !== AssignmentStatus.EVALUATED ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSubmit(asg);
                      setSelectedFile(null);
                      setNote('');
                      setError(null);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {asg.submissionStatus === AssignmentStatus.SUBMITTED ? 'Resubmit File' : 'Submit Work'}
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Submission Modal */}
      {activeSubmit ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Submit Assignment
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{activeSubmit.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubmit(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAssignment} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Upload Document (PDF, DOC, DOCX, TXT, PNG, JPG · max 4 MB)
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold hover:file:bg-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Submission Note (optional)
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add any comment for your faculty mentor..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveSubmit(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Submitting…' : 'Confirm Submission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. SEMESTER OVERVIEW
// ---------------------------------------------------------------------------
export function StudentSemestersView({ token }: { token: string }) {
  const [semesters, setSemesters] = useState<SemesterOverviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<{ semesters: SemesterOverviewItem[] }>('/api/student/semesters', {}, token)
      .then((res) => {
        if (active) setSemesters(res.semesters);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="space-y-6 animate-panel">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Semester Overview
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Historical and active semester progression across marks, SGPA, attendance, and assignments.
        </p>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading semester records…
        </div>
      ) : (
        <>
          <section className="bg-white rounded-xl border border-slate-200/90 p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
              Semester-wise Academic Performance Graph
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Compare semester percentage, attendance rate, and assignment completion side by side
            </p>
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={semesters} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="semesterPercentage" name="Semester %" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="attendancePercentage" name="Attendance %" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="assignmentCompletionRate" name="Assignments %" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {semesters.slice().reverse().map((s) => (
              <div key={s.semesterId} className="bg-white rounded-xl border border-slate-200/90 p-6">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {s.label}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Academic Year {s.academicYear} · {s.isCurrent ? 'Current Semester' : 'Completed Record'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">SGPA</p>
                    <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums">{s.sgpa.toFixed(2)}</p>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <dt className="text-slate-500">Subjects</dt>
                    <dd className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {s.completedSubjects} / {s.totalSubjects} passed
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Average Marks</dt>
                    <dd className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {s.averageMarks.toFixed(1)} / 100
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Semester %</dt>
                    <dd className="font-mono text-sm font-semibold text-blue-700 mt-0.5 tabular-nums">
                      {s.semesterPercentage.toFixed(1)}%
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Attendance</dt>
                    <dd className={`font-mono text-sm font-semibold mt-0.5 tabular-nums ${attendanceTextClass(s.attendancePercentage)}`}>
                      {s.attendancePercentage.toFixed(1)}%
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Assignments</dt>
                    <dd className="font-mono text-sm font-semibold text-violet-700 mt-0.5 tabular-nums">
                      {s.assignmentCompletionRate.toFixed(0)}%
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Total Credits</dt>
                    <dd className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {s.totalCredits}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. DOWNLOAD & PRINT REPORTS
// ---------------------------------------------------------------------------
export function StudentReportsView({ token }: { token: string }) {
  const [report, setReport] = useState<StudentReportDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<StudentReportDTO>('/api/student/report', {}, token)
      .then((res) => {
        if (active) setReport(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  function handleFullCsv() {
    if (!report) return;
    exportCsv(
      `AMC_Academic_Transcript_${report.student.usn}.csv`,
      ['Semester', 'Course Code', 'Course Name', 'Internal', 'Assignment', 'External', 'Total', 'Max', 'Percentage', 'Grade', 'Result'],
      report.marks.map((m) => [
        `Sem ${m.semesterNumber}`,
        m.courseCode,
        m.courseName,
        m.internalMarks,
        m.assignmentMarks,
        m.externalMarks,
        m.totalMarks,
        m.maxMarks,
        `${m.percentage.toFixed(1)}%`,
        m.grade,
        m.resultStatus,
      ])
    );
  }

  return (
    <div className="space-y-6 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Download Reports
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Official AMC Engineering College printable academic transcript and exportable CSV records.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleFullCsv}
            disabled={!report}
            className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> Export Full CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!report}
            className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4" /> Print / Save as PDF
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Generating academic transcript…
        </div>
      ) : report ? (
        <section className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-10 print-surface">
          {/* Official Header */}
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div className="flex items-center gap-4">
              <img
                src={BRAND_CREST}
                alt="AMC Engineering College Crest"
                referrerPolicy="no-referrer"
                className="w-14 h-14 object-contain"
              />
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  AMC Engineering College
                </h2>
                <p className="text-xs text-slate-500">
                  Official Provisional Academic Performance Report · Bannerghatta Road, Bengaluru
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-500 hidden sm:block">
              <p>Generated on</p>
              <p className="font-mono text-slate-800 font-medium mt-0.5">
                {formatShortDate(report.generatedAt)}
              </p>
            </div>
          </div>

          {/* Student Summary Block */}
          <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-slate-100 text-xs">
            <div>
              <dt className="text-slate-500">Student Name</dt>
              <dd className="text-sm font-semibold text-slate-900 mt-1">{report.student.fullName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">USN</dt>
              <dd className="font-mono text-sm font-semibold text-slate-900 mt-1">{report.student.usn}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Department / Section</dt>
              <dd className="text-sm font-semibold text-slate-900 mt-1">
                CSE · Sec {report.student.section}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Cumulative CGPA</dt>
              <dd className="font-mono text-sm font-bold text-blue-700 mt-1 tabular-nums">
                {report.stats.cgpa.toFixed(2)} / 10.00
              </dd>
            </div>
          </dl>

          {/* All Semesters Marks Table */}
          <div className="mt-6 overflow-x-auto">
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Consolidated Course-wise Marks
            </h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left font-semibold text-slate-600">
                  <th className="py-2.5 px-3">Sem</th>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Course Title</th>
                  <th className="py-2.5 px-3 text-right">Int</th>
                  <th className="py-2.5 px-3 text-right">Asg</th>
                  <th className="py-2.5 px-3 text-right">Ext</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-3 text-center">Grade</th>
                  <th className="py-2.5 px-3 text-center">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.marks.map((m) => (
                  <tr key={m.markId}>
                    <td className="py-2.5 px-3 font-mono text-slate-500">S{m.semesterNumber}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">{m.courseCode}</td>
                    <td className="py-2.5 px-3 text-slate-900">{m.courseName}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{m.internalMarks}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{m.assignmentMarks}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{m.externalMarks}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">{m.totalMarks}</td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-violet-700">{m.grade}</td>
                    <td className={`py-2.5 px-3 text-center font-semibold ${m.resultStatus === ResultStatus.PASS ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {m.resultStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
            <p>
              Attendance (Current Semester): <span className="font-mono font-semibold text-slate-800">{report.stats.attendancePercentage.toFixed(1)}%</span> · Credits Earned: <span className="font-mono font-semibold text-slate-800">{report.stats.creditsEarned}</span>
            </p>
            <p>Controller of Examinations · AMC Engineering College</p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
