import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, BookOpen, GraduationCap, ShieldCheck } from 'lucide-react';
import { BRAND_CREST, CAMPUS_HERO, apiRequest } from '../lib/api';
import { AuthSession, UserRole } from '../types/portal';

interface LoginViewProps {
  onAuthenticated: (session: AuthSession) => void;
}

interface TeacherStatus {
  needsSetup: boolean;
  primaryEmail: string;
  primaryName: string;
}

const SAMPLE_STUDENTS = [
  { usn: '1AM22CS042', dob: '2004-08-14', name: 'Ananya Deshmukh', note: 'High CGPA · Sem 6' },
  { usn: '1AM22CS078', dob: '2004-03-27', name: 'Rohan Kulkarni', note: 'Attendance Warning' },
  { usn: '1AM22CS091', dob: '2004-11-05', name: 'Karthik Shetty', note: 'Balanced · Sem 6' },
];

export function LoginView({ onAuthenticated }: LoginViewProps) {
  const [roleTab, setRoleTab] = useState<UserRole>(UserRole.STUDENT);
  const [usn, setUsn] = useState('1AM22CS042');
  const [dob, setDob] = useState('2004-08-14');
  const [email, setEmail] = useState('anitha.rao@amceducation.in');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [teacherStatus, setTeacherStatus] = useState<TeacherStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<TeacherStatus>('/api/auth/teacher-status')
      .then((res) => {
        if (!active) return;
        setTeacherStatus(res);
        setEmail(res.primaryEmail);
      })
      .catch(() => {
        if (active) {
          setTeacherStatus({
            needsSetup: false,
            primaryEmail: 'anitha.rao@amceducation.in',
            primaryName: 'Dr. Anitha Rao',
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleStudentSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const session = await apiRequest<AuthSession>('/api/auth/student-login', {
        method: 'POST',
        body: JSON.stringify({ usn: usn.trim().toUpperCase(), dob: dob.trim() }),
      });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTeacherSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (teacherStatus?.needsSetup) {
      if (password.length < 6) {
        setError('Please choose a password of at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const session = await apiRequest<AuthSession>('/api/auth/teacher-setup', {
          method: 'POST',
          body: JSON.stringify({ password }),
        });
        onAuthenticated(session);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to complete faculty setup.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const session = await apiRequest<AuthSession>('/api/auth/teacher-login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen amc-hero-gradient flex flex-col lg:flex-row">
      {/* Left Institutional Showcase */}
      <div className="relative lg:w-[54%] lg:min-h-screen flex flex-col overflow-hidden bg-slate-950">
        {/* Unobstructed real campus photograph */}
        <div className="relative flex-1 min-h-[280px] lg:min-h-[56vh] overflow-hidden bg-sky-100">
          <img
            src={CAMPUS_HERO}
            alt="AMC Engineering College Campus"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-bottom"
          />
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-slate-950/60 via-slate-950/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950 to-transparent" />

          <div className="absolute top-0 inset-x-0 z-10 p-6 sm:p-8 lg:px-10 lg:py-8 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white p-1.5 shadow-sm shrink-0">
              <img
                src={BRAND_CREST}
                alt="AMC Engineering College Crest"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-white leading-tight drop-shadow-sm">
                AMC Engineering College
              </p>
              <p className="text-xs text-sky-100 tracking-wide drop-shadow-sm">
                Bannerghatta Road, Bengaluru · Autonomous ERP
              </p>
            </div>
          </div>
        </div>

        {/* Crisp branding & highlights band below the building */}
        <div className="relative z-10 bg-gradient-to-br from-slate-950 via-[#0f1f4b] to-[#1e1b4b] px-6 py-7 sm:px-8 lg:px-10 lg:py-9">
          <div className="max-w-xl">
            <h1
              className="font-display text-2xl sm:text-3xl lg:text-[36px] font-bold text-white leading-[1.15] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Student Academic Portal &amp; Faculty ERP
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-lg">
              One unified academic record workspace for live CGPA tracking, internal and external marks,
              subject-wise attendance monitoring, assignment submissions, and semester transcripts.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/15 pt-5">
              <div>
                <div className="flex items-center gap-2 text-sky-200 text-xs font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Private Records</span>
                </div>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  Scoped strictly to each student’s USN session.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sky-200 text-xs font-medium">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>Live Sync</span>
                </div>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  Faculty updates reflect immediately on dashboards.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sky-200 text-xs font-medium">
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span>MySQL Ready</span>
                </div>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  Includes V2 migration scripts for student_record_db.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-[440px]">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-7 sm:p-9">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                Sign in to your portal
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Choose Student or Faculty access to continue to AMC academic records.
              </p>
            </div>

            {/* Segmented Role Switch */}
            <div className="mt-6 grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => {
                  setRoleTab(UserRole.STUDENT);
                  setError(null);
                }}
                className={`py-2 px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roleTab === UserRole.STUDENT
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Student Portal
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleTab(UserRole.TEACHER);
                  setError(null);
                }}
                className={`py-2 px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roleTab === UserRole.TEACHER
                    ? 'bg-white text-violet-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Faculty Portal
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                className="mt-5 rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                {error}
              </div>
            ) : null}

            {roleTab === UserRole.STUDENT ? (
              <form onSubmit={handleStudentSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="student-usn" className="block text-xs font-medium text-slate-700 mb-1.5">
                    University Seat Number (USN)
                  </label>
                  <input
                    id="student-usn"
                    type="text"
                    required
                    value={usn}
                    onChange={(e) => setUsn(e.target.value.toUpperCase())}
                    placeholder="e.g. 1AM22CS042"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="student-dob" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Date of Birth
                  </label>
                  <input
                    id="student-dob"
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <span>{submitting ? 'Verifying record…' : 'Open Student Dashboard'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="pt-4 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-500 mb-2.5">
                    Quick-fill sample student accounts
                  </p>
                  <div className="space-y-1.5">
                    {SAMPLE_STUDENTS.map((s) => (
                      <button
                        key={s.usn}
                        type="button"
                        onClick={() => {
                          setUsn(s.usn);
                          setDob(s.dob);
                          setError(null);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          usn === s.usn
                            ? 'border-blue-200 bg-blue-50/70'
                            : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold text-slate-900 truncate">
                            {s.name}
                          </span>
                          <span className="block font-mono text-[11px] text-slate-500">
                            {s.usn} · DOB {s.dob}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0 ml-2">
                          {s.note}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleTeacherSubmit} className="mt-6 space-y-4">
                {teacherStatus?.needsSetup ? (
                  <div className="rounded-lg bg-violet-50 border border-violet-200 px-3.5 py-2.5 text-xs text-violet-900 leading-relaxed">
                    First-time setup: create a faculty password for{' '}
                    <span className="font-semibold">{teacherStatus.primaryName}</span> to unlock the
                    Teacher Portal. It is stored securely as a salted server-side hash.
                  </div>
                ) : null}

                <div>
                  <label htmlFor="teacher-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Faculty Email
                  </label>
                  <input
                    id="teacher-email"
                    type="email"
                    required
                    readOnly={Boolean(teacherStatus?.needsSetup)}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@amceducation.in"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-600 read-only:bg-slate-50"
                  />
                </div>

                <div>
                  <label htmlFor="teacher-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                    {teacherStatus?.needsSetup ? 'Create Faculty Password' : 'Password'}
                  </label>
                  <input
                    id="teacher-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-600"
                  />
                </div>

                {teacherStatus?.needsSetup ? (
                  <div>
                    <label htmlFor="teacher-confirm" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      id="teacher-confirm"
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-600"
                    />
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? 'Please wait…'
                      : teacherStatus?.needsSetup
                        ? 'Save Password & Enter Faculty Portal'
                        : 'Open Faculty Portal'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>

          <p className="mt-5 text-center text-xs text-slate-500">
            Academic Year 2025–26 · AMC Engineering College, Bengaluru
          </p>
        </div>
      </div>
    </div>
  );
}
