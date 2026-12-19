import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  apiRequest,
  attendanceBarClass,
  attendanceTextClass,
  downloadAuthenticatedFile,
  formatFileSize,
  formatShortDate,
} from '../../lib/api';
import {
  AssignmentStatus,
  CourseRecord,
  ResultStatus,
  TeacherAssignmentSummary,
  TeacherAttendanceEntry,
  TeacherMarkEntry,
  TeacherSubmissionRow,
} from '../../types/portal';
import { Avatar } from '../Avatar';

// Client-side preview calculation matching server logic
function previewGrade(internal: number, assignment: number, external: number) {
  const total = internal + assignment + external;
  const pct = total;
  if (pct < 40 || external < 17.5) return { total, pct, grade: 'F', status: ResultStatus.FAIL };
  if (pct >= 90) return { total, pct, grade: 'O', status: ResultStatus.PASS };
  if (pct >= 80) return { total, pct, grade: 'A+', status: ResultStatus.PASS };
  if (pct >= 70) return { total, pct, grade: 'A', status: ResultStatus.PASS };
  if (pct >= 60) return { total, pct, grade: 'B+', status: ResultStatus.PASS };
  if (pct >= 55) return { total, pct, grade: 'B', status: ResultStatus.PASS };
  if (pct >= 50) return { total, pct, grade: 'C', status: ResultStatus.PASS };
  return { total, pct, grade: 'P', status: ResultStatus.PASS };
}

// ---------------------------------------------------------------------------
// MARKS MANAGEMENT
// ---------------------------------------------------------------------------
export function TeacherMarksManager({
  token,
  courses,
  onSaved,
}: {
  token: string;
  courses: Array<CourseRecord & { semesterNumber: number }>;
  onSaved: () => void;
}) {
  const defaultCourse = courses.find((c) => c.semesterId === 6) || courses[0];
  const [courseId, setCourseId] = useState<number>(defaultCourse?.courseId || 10);
  const [entries, setEntries] = useState<TeacherMarkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    setLoading(true);
    setNotice(null);
    apiRequest<{ entries: TeacherMarkEntry[] }>(`/api/teacher/marks?courseId=${courseId}`, {}, token)
      .then((res) => {
        if (active) setEntries(res.entries);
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
  }, [courseId, token]);

  function updateField(studentId: number, field: 'internalMarks' | 'assignmentMarks' | 'externalMarks', rawVal: string) {
    const max = field === 'internalMarks' ? 30 : field === 'assignmentMarks' ? 20 : 50;
    const val = Math.max(0, Math.min(max, Number(rawVal) || 0));
    setEntries((prev) =>
      prev.map((row) => {
        if (row.studentId !== studentId) return row;
        const next = { ...row, [field]: val };
        const g = previewGrade(next.internalMarks, next.assignmentMarks, next.externalMarks);
        return {
          ...next,
          totalMarks: g.total,
          percentage: g.pct,
          grade: g.grade,
          resultStatus: g.status,
        };
      })
    );
  }

  async function handleSave() {
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await apiRequest(
        '/api/teacher/marks',
        {
          method: 'PUT',
          body: JSON.stringify({
            courseId,
            entries: entries.map((e) => ({
              studentId: e.studentId,
              internalMarks: e.internalMarks,
              assignmentMarks: e.assignmentMarks,
              externalMarks: e.externalMarks,
            })),
          }),
        },
        token
      );
      setNotice('Marks saved. Student dashboards and CGPA calculations now reflect these scores.');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save marks.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Marks Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Enter Internal (30), Assignment (20), and External (50) marks. Grades and CGPA recalculate automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={courseId}
            onChange={(e) => setCourseId(Number(e.target.value))}
            aria-label="Select course"
            className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 max-w-[280px]"
          >
            {courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>
                Sem {c.semesterNumber} · {c.courseCode} — {c.courseName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="h-10 px-4 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Saving…' : 'Save Marks'}
          </button>
        </div>
      </div>

      {notice ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-5">Student</th>
                <th className="py-3.5 px-3 text-center">Internal (/30)</th>
                <th className="py-3.5 px-3 text-center">Assignment (/20)</th>
                <th className="py-3.5 px-3 text-center">External (/50)</th>
                <th className="py-3.5 px-3 text-right">Total</th>
                <th className="py-3.5 px-3 text-right">%</th>
                <th className="py-3.5 px-3 text-center">Grade</th>
                <th className="py-3.5 px-5 text-center">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    Loading marks register…
                  </td>
                </tr>
              ) : (
                entries.map((row) => (
                  <tr key={row.studentId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <Avatar src={row.avatarUrl} name={row.fullName} sizeClass="w-8 h-8 text-xs" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{row.fullName}</p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {row.usn} · Sec {row.section}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={row.internalMarks}
                        onChange={(e) => updateField(row.studentId, 'internalMarks', e.target.value)}
                        className="w-20 h-9 px-2 text-center rounded-lg border border-slate-300 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                      />
                    </td>
                    <td className="py-3 px-3 text-center">
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={row.assignmentMarks}
                        onChange={(e) => updateField(row.studentId, 'assignmentMarks', e.target.value)}
                        className="w-20 h-9 px-2 text-center rounded-lg border border-slate-300 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                      />
                    </td>
                    <td className="py-3 px-3 text-center">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={row.externalMarks}
                        onChange={(e) => updateField(row.studentId, 'externalMarks', e.target.value)}
                        className="w-20 h-9 px-2 text-center rounded-lg border border-slate-300 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                      />
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {row.totalMarks} / 100
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-blue-700 tabular-nums">
                      {row.percentage.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-xs font-bold text-violet-700">
                      {row.grade}
                    </td>
                    <td className={`py-3 px-5 text-center text-xs font-semibold ${row.resultStatus === ResultStatus.PASS ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {row.resultStatus === ResultStatus.PASS ? 'Pass' : 'Fail'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ATTENDANCE MANAGEMENT
// ---------------------------------------------------------------------------
export function TeacherAttendanceManager({
  token,
  courses,
  onSaved,
}: {
  token: string;
  courses: Array<CourseRecord & { semesterNumber: number }>;
  onSaved: () => void;
}) {
  const defaultCourse = courses.find((c) => c.semesterId === 6) || courses[0];
  const [courseId, setCourseId] = useState<number>(defaultCourse?.courseId || 10);
  const [entries, setEntries] = useState<TeacherAttendanceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    setLoading(true);
    setNotice(null);
    apiRequest<{ entries: TeacherAttendanceEntry[] }>(`/api/teacher/attendance?courseId=${courseId}`, {}, token)
      .then((res) => {
        if (active) setEntries(res.entries);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load attendance.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseId, token]);

  function recalc(row: TeacherAttendanceEntry, total: number, attended: number): TeacherAttendanceEntry {
    const safeTotal = Math.max(0, total);
    const safeAtt = Math.max(0, Math.min(safeTotal, attended));
    const pct = safeTotal > 0 ? Math.round((safeAtt / safeTotal) * 1000) / 10 : 0;
    return {
      ...row,
      totalClasses: safeTotal,
      attendedClasses: safeAtt,
      absentClasses: safeTotal - safeAtt,
      attendancePercentage: pct,
      status: pct >= 85 ? 'Good' : pct >= 75 ? 'Average' : 'Attendance Shortage',
    } as TeacherAttendanceEntry;
  }

  function updateCounts(studentId: number, total: number, attended: number) {
    setEntries((prev) => prev.map((r) => (r.studentId === studentId ? recalc(r, total, attended) : r)));
  }

  async function handleSave() {
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await apiRequest(
        '/api/teacher/attendance',
        {
          method: 'PUT',
          body: JSON.stringify({
            courseId,
            entries: entries.map((e) => ({
              studentId: e.studentId,
              totalClasses: e.totalClasses,
              attendedClasses: e.attendedClasses,
            })),
          }),
        },
        token
      );
      setNotice('Attendance saved. Student attendance percentages and shortage warnings are updated immediately.');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save attendance.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Attendance Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Mark individual classes or edit total/attended counts. Status alerts trigger below 75%.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={courseId}
            onChange={(e) => setCourseId(Number(e.target.value))}
            aria-label="Select course"
            className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 max-w-[280px]"
          >
            {courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>
                Sem {c.semesterNumber} · {c.courseCode} — {c.courseName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="h-10 px-4 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Saving…' : 'Save Attendance'}
          </button>
        </div>
      </div>

      {notice ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-5">Student</th>
                <th className="py-3.5 px-3 text-center">Total Classes</th>
                <th className="py-3.5 px-3 text-center">Attended</th>
                <th className="py-3.5 px-3 text-center">Quick Mark</th>
                <th className="py-3.5 px-3 w-[190px]">Attendance %</th>
                <th className="py-3.5 px-5 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    Loading attendance register…
                  </td>
                </tr>
              ) : (
                entries.map((row) => (
                  <tr key={row.studentId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <Avatar src={row.avatarUrl} name={row.fullName} sizeClass="w-8 h-8 text-xs" />
                        <div>
                          <p className="text-sm font-medium text-slate-900">{row.fullName}</p>
                          <p className="font-mono text-[11px] text-slate-500">{row.usn}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <input
                        type="number"
                        min={0}
                        value={row.totalClasses}
                        onChange={(e) => updateCounts(row.studentId, Number(e.target.value) || 0, row.attendedClasses)}
                        className="w-20 h-9 px-2 text-center rounded-lg border border-slate-300 font-mono text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-3 px-3 text-center">
                      <input
                        type="number"
                        min={0}
                        max={row.totalClasses}
                        value={row.attendedClasses}
                        onChange={(e) => updateCounts(row.studentId, row.totalClasses, Number(e.target.value) || 0)}
                        className="w-20 h-9 px-2 text-center rounded-lg border border-slate-300 font-mono text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCounts(row.studentId, row.totalClasses + 1, row.attendedClasses + 1)}
                          className="px-2.5 py-1.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          +1 Present
                        </button>
                        <button
                          type="button"
                          onClick={() => updateCounts(row.studentId, row.totalClasses + 1, row.attendedClasses)}
                          className="px-2.5 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          +1 Absent
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${attendanceBarClass(row.attendancePercentage)}`}
                            style={{ width: `${Math.min(100, row.attendancePercentage)}%` }}
                          />
                        </div>
                        <span className={`font-mono text-xs font-semibold w-11 text-right tabular-nums ${attendanceTextClass(row.attendancePercentage)}`}>
                          {row.attendancePercentage.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className={`py-3 px-5 text-xs font-semibold whitespace-nowrap ${attendanceTextClass(row.attendancePercentage)}`}>
                      {row.status}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ASSIGNMENTS MANAGEMENT
// ---------------------------------------------------------------------------
export function TeacherAssignmentsManager({
  token,
  courses,
  onSaved,
}: {
  token: string;
  courses: Array<CourseRecord & { semesterNumber: number }>;
  onSaved: () => void;
}) {
  const [assignments, setAssignments] = useState<TeacherAssignmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<TeacherAssignmentSummary | null>(null);
  const [submissions, setSubmissions] = useState<TeacherSubmissionRow[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Create form state
  const [courseId, setCourseId] = useState(courses.find((c) => c.semesterId === 6)?.courseId || courses[0]?.courseId || 10);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('2026-12-31');
  const [maximumMarks, setMaximumMarks] = useState(20);

  function loadList() {
    setLoading(true);
    apiRequest<TeacherAssignmentSummary[]>('/api/teacher/assignments', {}, token)
      .then((res) => setAssignments(res))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    await apiRequest(
      '/api/teacher/assignments',
      {
        method: 'POST',
        body: JSON.stringify({ courseId, title, description, dueDate, maximumMarks }),
      },
      token
    );
    setTitle('');
    setDescription('');
    setShowCreate(false);
    setNotice('Assignment created and assigned to all enrolled students.');
    loadList();
    onSaved();
  }

  async function handleDelete(id: number) {
    await apiRequest(`/api/teacher/assignments/${id}`, { method: 'DELETE' }, token);
    if (selectedAssignment?.assignmentId === id) {
      setSelectedAssignment(null);
      setSubmissions([]);
    }
    loadList();
    onSaved();
  }

  function openSubmissions(asg: TeacherAssignmentSummary) {
    setSelectedAssignment(asg);
    setLoadingSubs(true);
    apiRequest<{ rows: TeacherSubmissionRow[] }>(`/api/teacher/assignments/${asg.assignmentId}/submissions`, {}, token)
      .then((res) => setSubmissions(res.rows))
      .finally(() => setLoadingSubs(false));
  }

  function updateSubField(studentId: number, patch: Partial<TeacherSubmissionRow>) {
    setSubmissions((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, ...patch } : r)));
  }

  async function saveSubmission(row: TeacherSubmissionRow) {
    await apiRequest(
      '/api/teacher/submissions',
      {
        method: 'PUT',
        body: JSON.stringify({
          assignmentId: row.assignmentId,
          studentId: row.studentId,
          submissionStatus: row.submissionStatus,
          marksObtained: row.marksObtained,
          feedback: row.feedback || '',
        }),
      },
      token
    );
    setNotice(`Saved grade & status for ${row.fullName}.`);
    loadList();
    onSaved();
  }

  return (
    <div className="space-y-5 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Assignment Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Publish coursework, review uploaded files, assign marks, and post feedback to students.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="h-10 px-4 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" /> Create Assignment
        </button>
      </div>

      {notice ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 space-y-3">
          {loading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Loading assignments…
            </div>
          ) : (
            assignments.map((asg) => {
              const active = selectedAssignment?.assignmentId === asg.assignmentId;
              return (
                <div
                  key={asg.assignmentId}
                  className={`bg-white rounded-xl border p-5 transition-colors cursor-pointer ${
                    active ? 'border-violet-400 ring-1 ring-violet-200' : 'border-slate-200/90 hover:border-slate-300'
                  }`}
                  onClick={() => openSubmissions(asg)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-700">{asg.courseCode}</span>
                        <span aria-hidden="true"> · </span>
                        <span>Due {formatShortDate(asg.dueDate)}</span>
                      </p>
                      <h2 className="font-display text-sm font-semibold text-slate-900 mt-1">
                        {asg.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(asg.assignmentId);
                      }}
                      title="Delete assignment"
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-500 line-clamp-2">{asg.description}</p>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium tabular-nums">
                    <span className="text-blue-700">{asg.evaluatedCount} Evaluated</span>
                    <span className="text-violet-700">{asg.submittedCount} Submitted</span>
                    <span className="text-amber-700">{asg.pendingCount} Pending</span>
                    <span className="text-rose-700">{asg.overdueCount} Overdue</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Grading / Submission Panel */}
        <div className="xl:col-span-7">
          {!selectedAssignment ? (
            <div className="bg-white rounded-xl border border-slate-200/90 p-10 text-center text-sm text-slate-500">
              Select an assignment on the left to review student submissions, download files, and record marks.
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-5">
              <div className="pb-4 border-b border-slate-100">
                <p className="text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-700">{selectedAssignment.courseCode}</span> · Max {selectedAssignment.maximumMarks} marks
                </p>
                <h2 className="font-display text-lg font-bold text-slate-900 mt-1">
                  {selectedAssignment.title}
                </h2>
              </div>

              {loadingSubs ? (
                <p className="text-sm text-slate-500">Loading student submissions…</p>
              ) : (
                <div className="space-y-4">
                  {submissions.map((sub) => (
                    <div key={sub.studentId} className="rounded-xl border border-slate-200 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Avatar src={sub.avatarUrl} name={sub.fullName} sizeClass="w-9 h-9 text-xs" />
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{sub.fullName}</p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {sub.usn}
                              {sub.submittedAt ? ` · Submitted ${formatShortDate(sub.submittedAt)}` : ''}
                            </p>
                          </div>
                        </div>

                        {sub.hasFile && sub.studentAssignmentId && sub.fileName ? (
                          <button
                            type="button"
                            onClick={() => downloadAuthenticatedFile(sub.studentAssignmentId!, sub.fileName!, token)}
                            className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{sub.fileName} ({formatFileSize(sub.fileSize)})</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {sub.fileName ? sub.fileName : 'No file uploaded'}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <select
                          value={sub.submissionStatus}
                          onChange={(e) => updateSubField(sub.studentId, { submissionStatus: e.target.value as AssignmentStatus })}
                          className="sm:col-span-3 h-9 px-2.5 rounded-lg border border-slate-300 text-xs bg-white"
                        >
                          <option value={AssignmentStatus.PENDING}>Pending</option>
                          <option value={AssignmentStatus.SUBMITTED}>Submitted</option>
                          <option value={AssignmentStatus.OVERDUE}>Overdue</option>
                          <option value={AssignmentStatus.EVALUATED}>Evaluated</option>
                        </select>

                        <input
                          type="number"
                          min={0}
                          max={sub.maximumMarks}
                          placeholder={`Marks / ${sub.maximumMarks}`}
                          value={sub.marksObtained ?? ''}
                          onChange={(e) =>
                            updateSubField(sub.studentId, {
                              marksObtained: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          className="sm:col-span-2 h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-xs tabular-nums"
                        />

                        <input
                          type="text"
                          placeholder="Faculty feedback…"
                          value={sub.feedback ?? ''}
                          onChange={(e) => updateSubField(sub.studentId, { feedback: e.target.value })}
                          className="sm:col-span-5 h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
                        />

                        <button
                          type="button"
                          onClick={() => saveSubmission(sub)}
                          className="sm:col-span-2 h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create Assignment Modal */}
      {showCreate ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">Create Assignment</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {courses.map((c) => (
                    <option key={c.courseId} value={c.courseId}>
                      Sem {c.semesterNumber} · {c.courseCode} — {c.courseName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                  placeholder="e.g. Microservices Fault-Tolerance Case Study"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  placeholder="Deliverables, rubric expectations, and submission format…"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Maximum Marks</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={maximumMarks}
                    onChange={(e) => setMaximumMarks(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Publish Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
