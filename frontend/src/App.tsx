import { useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  LayoutGrid,
  Settings,
  Users,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from './components/layout/AppShell';
import type { NavItem } from './components/layout/Sidebar';
import { initialNotices, initialStudents } from './data/mockData';
import { AttendanceView } from './features/AttendanceView';
import { ClassesView } from './features/ClassesView';
import { DashboardView } from './features/DashboardView';
import { NoticesView } from './features/NoticesView';
import { SettingsView } from './features/SettingsView';
import { StudentsView } from './features/StudentsView';
import { TuitionView } from './features/TuitionView';
import { useTheme } from './hooks/useTheme';
import type { NavSection, NoticeItem, Student } from './types/student';

export function App() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [searchValue, setSearchValue] = useState('');
  const [students, setStudents] = useState<Student[]>(initialStudents);
  const [notices, setNotices] = useState<NoticeItem[]>(initialNotices);

  const unreadNoticeCount = notices.filter((n) => !n.read).length;

  const navItems: NavItem<NavSection>[] = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: <LayoutGrid size={18} /> },
    { id: 'students', label: t('nav.students'), icon: <Users size={18} /> },
    { id: 'classes', label: t('nav.classes'), icon: <BookOpen size={18} /> },
    { id: 'tuition', label: t('nav.tuition'), icon: <Wallet size={18} /> },
    { id: 'attendance', label: t('nav.attendance'), icon: <CalendarCheck size={18} /> },
    {
      id: 'notices',
      label: t('nav.notices'),
      icon: <Bell size={18} />,
      badgeCount: unreadNoticeCount,
    },
    { id: 'settings', label: t('nav.settings'), icon: <Settings size={18} /> },
  ];

  const pageTitleMap: Record<NavSection, string> = {
    dashboard: t('nav.dashboard'),
    students: t('nav.students'),
    classes: t('nav.classes'),
    tuition: t('nav.tuition'),
    attendance: t('nav.attendance'),
    notices: t('nav.notices'),
    settings: t('nav.settings'),
  };

  const handleAddStudent = (newStudent: Omit<Student, 'id'>) => {
    setStudents((prev) => [{ ...newStudent, id: String(Date.now()) }, ...prev]);
  };

  const handleToggleNoticeRead = (id: string) => {
    setNotices((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n)),
    );
  };

  const handleMarkAllNoticesRead = () => {
    setNotices((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleAddNotice = (title: string, body: string, defaultTag: string) => {
    setNotices((prev) => [
      {
        id: String(Date.now()),
        title,
        date: '11/12/2026',
        body,
        tags: [defaultTag],
        read: false,
      },
      ...prev,
    ]);
  };

  return (
    <AppShell
      brandName={t('common.brand')}
      navItems={navItems}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
      pageTitle={pageTitleMap[activeNav]}
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      theme={theme}
      onToggleTheme={toggleTheme}
      user={{ name: t('common.adminName'), role: t('common.adminRole') }}
    >
      {activeNav === 'dashboard' && (
        <DashboardView students={students} onNavigate={setActiveNav} />
      )}
      {activeNav === 'students' && (
        <StudentsView
          students={students}
          globalSearch={searchValue}
          onAddStudent={handleAddStudent}
        />
      )}
      {activeNav === 'classes' && <ClassesView />}
      {activeNav === 'tuition' && <TuitionView />}
      {activeNav === 'attendance' && <AttendanceView />}
      {activeNav === 'notices' && (
        <NoticesView
          notices={notices}
          onToggleRead={handleToggleNoticeRead}
          onMarkAllRead={handleMarkAllNoticesRead}
          onAddNotice={handleAddNotice}
        />
      )}
      {activeNav === 'settings' && <SettingsView />}
    </AppShell>
  );
}

export default App;
