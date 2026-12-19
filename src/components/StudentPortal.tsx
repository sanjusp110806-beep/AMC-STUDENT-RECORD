import { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  User,
  X,
} from 'lucide-react';
import { BRAND_CREST, apiRequest } from '../lib/api';
import { StudentDashboardDTO, StudentProfile } from '../types/portal';
import { Avatar } from './Avatar';
import { StudentDashboardView } from './student/StudentDashboardView';
import {
  StudentAssignmentsView,
  StudentAttendanceView,
  StudentMarksView,
  StudentPerformanceView,
  StudentProfileView,
  StudentReportsView,
  StudentSemestersView,
} from './student/StudentSecondaryViews';

interface StudentPortalProps {
  token: string;
  initialStudent: StudentProfile;
  onLogout: () => void;
}

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'profile', label: 'My Profile', icon: User },
  { key: 'performance', label: 'Academic Performance', icon: BarChart3 },
  { key: 'marks', label: 'Marks & Results', icon: Award },
  { key: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { key: 'assignments', label: 'Assignments', icon: ClipboardList },
  { key: 'semesters', label: 'Semester Overview', icon: GraduationCap },
  { key: 'reports', label: 'Download Reports', icon: Download },
];

export function StudentPortal({ token, initialStudent, onLogout }: StudentPortalProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dashboard, setDashboard] = useState<StudentDashboardDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<StudentDashboardDTO>('/api/student/dashboard', {}, token)
      .then((res) => {
        if (active) setDashboard(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load student data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, refreshTick]);

  const student = dashboard?.student || initialStudent;
  const activeNav = NAV_ITEMS.find((n) => n.key === activeTab) || NAV_ITEMS[0];

  function handleSelect(key: string) {
    setActiveTab(key);
    setMobileOpen(false);
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className={`flex items-center gap-3 px-4 h-16 border-b border-slate-200/80 ${collapsed ? 'justify-center px-2' : ''}`}>
        <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 p-1 shrink-0">
          <img
            src={BRAND_CREST}
            alt="AMC Crest"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>
        {!collapsed ? (
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-slate-900 truncate">AMC Portal</p>
            <p className="text-[11px] text-slate-500 truncate">Student ERP</p>
          </div>
        ) : null}
      </div>

      {/* 8 primary nav items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelect(item.key)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-blue-50 to-violet-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              } ${collapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-500'}`} />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </button>
          );
        })}
      </nav>

      {/* 9. Logout */}
      <div className="p-3 border-t border-slate-200/80 space-y-1">
        <button
          type="button"
          onClick={onLogout}
          title={collapsed ? 'Logout' : undefined}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors whitespace-nowrap cursor-pointer ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed ? <span>Logout</span> : null}
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="hidden lg:flex w-full items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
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
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-slate-200/90 sticky top-0 h-screen shrink-0 transition-all duration-200 no-print ${
          collapsed ? 'w-[76px]' : 'w-[256px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-[264px] bg-white shadow-xl flex flex-col">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900 cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">Student Portal</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {activeNav.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelect('profile')}
            className="flex items-center gap-3 rounded-lg hover:bg-slate-50 px-2 py-1 transition-colors shrink-0 cursor-pointer"
          >
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-slate-900 leading-tight">{student.fullName}</p>
              <p className="font-mono text-[11px] text-slate-500 leading-tight">{student.usn}</p>
            </div>
            <Avatar src={student.avatarUrl} name={student.fullName} sizeClass="w-9 h-9 text-xs" />
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1380px] w-full mx-auto">
          {error ? (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 mb-4">
              {error}
            </div>
          ) : null}

          {loading && !dashboard ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-sm text-slate-500">
              Loading your AMC Engineering College dashboard…
            </div>
          ) : dashboard ? (
            <>
              {activeTab === 'dashboard' ? (
                <StudentDashboardView data={dashboard} onNavigate={handleSelect} />
              ) : null}
              {activeTab === 'profile' ? <StudentProfileView profile={dashboard.student} /> : null}
              {activeTab === 'performance' ? (
                <StudentPerformanceView dashboard={dashboard} onNavigate={handleSelect} />
              ) : null}
              {activeTab === 'marks' ? (
                <StudentMarksView
                  token={token}
                  studentUsn={dashboard.student.usn}
                  initialSemesterId={dashboard.currentSemester.semesterId}
                />
              ) : null}
              {activeTab === 'attendance' ? (
                <StudentAttendanceView
                  token={token}
                  initialSemesterId={dashboard.currentSemester.semesterId}
                />
              ) : null}
              {activeTab === 'assignments' ? (
                <StudentAssignmentsView
                  token={token}
                  onMutated={() => setRefreshTick((n) => n + 1)}
                />
              ) : null}
              {activeTab === 'semesters' ? <StudentSemestersView token={token} /> : null}
              {activeTab === 'reports' ? <StudentReportsView token={token} /> : null}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
