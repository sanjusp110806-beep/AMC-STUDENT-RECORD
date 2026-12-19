import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Clock,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  attendanceBarClass,
  attendanceTextClass,
  formatShortDate,
} from '../../lib/api';
import {
  AssignmentStatus,
  AttendanceStatus,
  StudentDashboardDTO,
} from '../../types/portal';
import { Avatar } from '../Avatar';

interface StudentDashboardViewProps {
  data: StudentDashboardDTO;
  onNavigate: (tab: string) => void;
}

const STATUS_TEXT: Record<AssignmentStatus, { label: string; className: string }> = {
  [AssignmentStatus.EVALUATED]: { label: 'Evaluated', className: 'text-blue-700' },
  [AssignmentStatus.SUBMITTED]: { label: 'Submitted', className: 'text-violet-700' },
  [AssignmentStatus.PENDING]: { label: 'Pending', className: 'text-amber-700' },
  [AssignmentStatus.OVERDUE]: { label: 'Overdue', className: 'text-rose-700' },
};

export function StudentDashboardView({ data, onNavigate }: StudentDashboardViewProps) {
  const { student, currentSemester, stats, subjectMarks, semesterTrend, attendanceOverview, assignmentBreakdown, recentAssignments } = data;
  const hasShortage = stats.attendancePercentage < stats.minimumAttendanceThreshold || stats.shortageSubjectsCount > 0;

  return (
    <div className="space-y-6 animate-panel">
      {/* Welcome Banner */}
      <section className="amc-banner-gradient rounded-2xl p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <Avatar
              src={student.avatarUrl}
              name={student.fullName}
              sizeClass="w-16 h-16 sm:w-20 sm:h-20 text-xl"
              ringClass="ring-2 ring-white/40"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-sky-100 font-medium">
                Academic Year {student.academicYear} · {currentSemester.label} · Section {student.section}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
                Welcome back, {student.fullName}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-sky-100 font-mono tabular-nums">
                USN: {student.usn} · {student.department}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="px-4 py-2.5 rounded-lg bg-white text-blue-800 hover:bg-sky-50 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Download Academic Report
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assignments')}
              className="px-4 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Assignments
            </button>
          </div>
        </div>

        {/* Semester Progress Bar */}
        <div className="mt-7 pt-5 border-t border-white/15">
          <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
            <span className="font-medium text-sky-100">Overall Semester Progress</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {stats.semesterProgressPercentage}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-200 via-white to-violet-200"
              style={{
                width: `${stats.semesterProgressPercentage}%`,
                transition: 'width 600ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
          </div>
          <p className="mt-2 text-xs text-sky-100/90 tabular-nums">
            {stats.creditsEarned} total credits earned · {stats.totalMarksObtained} / {stats.maxTotalMarks} marks scored this semester
          </p>
        </div>
      </section>

      {/* Shortage Warning Banner (shown dynamically when below 75%) */}
      {hasShortage ? (
        <section
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-sm font-semibold text-rose-900">
                Attendance Shortage Warning
              </h2>
              <p className="text-xs sm:text-sm text-rose-800 mt-0.5 tabular-nums">
                {stats.attendancePercentage < stats.minimumAttendanceThreshold
                  ? `Your overall attendance is ${stats.attendancePercentage.toFixed(1)}%, below the mandatory ${stats.minimumAttendanceThreshold}% minimum.`
                  : `${stats.shortageSubjectsCount} subject(s) are below the ${stats.minimumAttendanceThreshold}% minimum attendance threshold.`}{' '}
                Review subject-wise requirements to maintain exam eligibility.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="text-xs font-semibold text-rose-800 hover:text-rose-950 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Attendance</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      ) : null}

      {/* 6 Dynamic KPI Statistics Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          {
            label: 'Current CGPA',
            value: stats.cgpa.toFixed(2),
            sub: `Sem SGPA ${stats.currentSgpa.toFixed(2)}`,
            icon: Award,
            tone: 'bg-blue-50 text-blue-700',
            target: 'semesters',
          },
          {
            label: 'Overall Percentage',
            value: `${stats.overallPercentage.toFixed(1)}%`,
            sub: `${stats.totalMarksObtained} / ${stats.maxTotalMarks}`,
            icon: TrendingUp,
            tone: 'bg-violet-50 text-violet-700',
            target: 'marks',
          },
          {
            label: 'Attendance Rate',
            value: `${stats.attendancePercentage.toFixed(1)}%`,
            sub: stats.attendanceStatus,
            icon: CalendarCheck,
            tone:
              stats.attendanceStatus === AttendanceStatus.SHORTAGE
                ? 'bg-rose-50 text-rose-700'
                : stats.attendanceStatus === AttendanceStatus.GOOD
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-sky-50 text-sky-700',
            target: 'attendance',
          },
          {
            label: 'Total Subjects',
            value: String(stats.totalSubjects),
            sub: `${currentSemester.label}`,
            icon: BookOpen,
            tone: 'bg-indigo-50 text-indigo-700',
            target: 'marks',
          },
          {
            label: 'Completed Tasks',
            value: String(stats.completedAssignments),
            sub: `of ${stats.totalAssignments} assigned`,
            icon: CheckCircle2,
            tone: 'bg-emerald-50 text-emerald-700',
            target: 'assignments',
          },
          {
            label: 'Pending Tasks',
            value: String(stats.pendingAssignments + stats.overdueAssignments),
            sub: stats.overdueAssignments > 0 ? `${stats.overdueAssignments} overdue` : 'On schedule',
            icon: Clock,
            tone: stats.overdueAssignments > 0 ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700',
            target: 'assignments',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="text-left bg-white rounded-xl border border-slate-200/90 p-4 hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 leading-tight">{card.label}</span>
                <span className={`w-8 h-8 rounded-lg ${card.tone} flex items-center justify-center shrink-0`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500 truncate">{card.sub}</p>
            </button>
          );
        })}
      </section>

      {/* Primary Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Subject-wise Marks Bar Chart */}
        <div className="xl:col-span-7 bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Subject-wise Marks Breakdown
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Internal assessment, assignment, and external marks for {currentSemester.label}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" /> Internal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-violet-500" /> Assignment
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-700" /> External
              </span>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectMarks} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="courseCode" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(37, 99, 235, 0.05)' }}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="internalMarks" stackId="a" name="Internal (30)" fill="#0ea5e9" radius={[0, 0, 0, 0]} />
                <Bar dataKey="assignmentMarks" stackId="a" name="Assignment (20)" fill="#7c3aed" />
                <Bar dataKey="externalMarks" stackId="a" name="External (50)" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Semester-wise CGPA Chart */}
        <div className="xl:col-span-5 bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Semester-wise CGPA Trend
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                SGPA progression vs cumulative CGPA (10-point scale)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('semesters')}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View all
            </button>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={semesterTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="cgpaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6d28d9" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#6d28d9" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="sgpaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="semesterLabel" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="sgpa" name="SGPA" stroke="#2563eb" strokeWidth={2.5} fill="url(#sgpaGrad)" />
                <Area type="monotone" dataKey="cgpa" name="CGPA" stroke="#6d28d9" strokeWidth={2.5} fill="url(#cgpaGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Secondary Row: Attendance Overview + Assignment Statistics */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Attendance Overview Bars */}
        <div className="xl:col-span-7 bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Attendance Overview
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {stats.totalClassesAttended} attended · {stats.totalClassesAbsent} absent · {stats.totalClassesConducted} conducted
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Details
            </button>
          </div>

          <div className="space-y-4">
            {attendanceOverview.map((row) => (
              <div key={row.courseId}>
                <div className="flex items-center justify-between gap-3 text-sm mb-1.5">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-semibold text-slate-700 mr-2">
                      {row.courseCode}
                    </span>
                    <span className="text-slate-700 truncate">{row.courseName}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="text-xs text-slate-500">
                      {row.attendedClasses}/{row.totalClasses}
                    </span>
                    <span className={`font-mono text-xs font-semibold ${attendanceTextClass(row.attendancePercentage)}`}>
                      {row.attendancePercentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${attendanceBarClass(row.attendancePercentage)}`}
                    style={{
                      width: `${Math.min(100, row.attendancePercentage)}%`,
                      transition: 'width 500ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Assignment Completion Donut */}
        <div className="xl:col-span-5 bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Assignment Completion
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Current semester task distribution
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('assignments')}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
            <div className="w-[180px] h-[180px] shrink-0">
              {assignmentBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={assignmentBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {assignmentBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: 10,
                        border: '1px solid #e2e8f0',
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-full h-full rounded-full border-8 border-slate-100 flex items-center justify-center text-xs text-slate-400">
                  No tasks
                </div>
              )}
            </div>

            <div className="flex-1 w-full space-y-3">
              {assignmentBreakdown.map((item) => (
                <div key={item.name} className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-2 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span>{item.name}</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {item.value}
                  </span>
                </div>
              ))}
              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Completion Rate</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {stats.totalAssignments > 0
                    ? `${Math.round((stats.completedAssignments / stats.totalAssignments) * 100)}%`
                    : '100%'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Assignments List */}
      <section className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Assignments &amp; Deadlines
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest coursework assigned by your faculty
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('assignments')}
            className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all assignments
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-5">Assignment</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Marks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentAssignments.map((asg) => {
                const statusInfo = STATUS_TEXT[asg.submissionStatus];
                return (
                  <tr key={asg.assignmentId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-slate-900">{asg.title}</td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      <span className="font-mono text-xs text-slate-500 mr-1.5">{asg.courseCode}</span>
                      {asg.courseName}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatShortDate(asg.dueDate)}
                    </td>
                    <td className={`py-3.5 px-4 text-xs font-semibold whitespace-nowrap ${statusInfo.className}`}>
                      {statusInfo.label}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {asg.marksObtained !== null ? `${asg.marksObtained} / ${asg.maximumMarks}` : `— / ${asg.maximumMarks}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
