/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState } from 'react';
import { LoginView } from './components/LoginView';
import { StudentPortal } from './components/StudentPortal';
import { TeacherPortal } from './components/TeacherPortal';
import {
  AuthSession,
  StudentProfile,
  TeacherProfile,
  UserRole,
} from './types/portal';

export default function App() {
  // Keep authentication Bearer token strictly in memory (never in localStorage/sessionStorage)
  const [session, setSession] = useState<AuthSession | null>(null);

  if (!session) {
    return <LoginView onAuthenticated={setSession} />;
  }

  if (session.role === UserRole.STUDENT) {
    return (
      <StudentPortal
        token={session.token}
        initialStudent={session.user as StudentProfile}
        onLogout={() => setSession(null)}
      />
    );
  }

  return (
    <TeacherPortal
      token={session.token}
      initialTeacher={session.user as TeacherProfile}
      onLogout={() => setSession(null)}
    />
  );
}
