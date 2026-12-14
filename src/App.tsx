/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { LogIn, LogOut, ShieldCheck, UserCog, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HandHygieneView } from './components/HandHygieneView';
import { InfectionCaseView } from './components/InfectionCaseView';
import { KpiEntryView } from './components/KpiEntryView';
import { RealtimeDashboard } from './components/RealtimeDashboard';
import { RoleManagementView } from './components/RoleManagementView';
import { VideoLibraryView } from './components/VideoLibraryView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { IpcDataProvider } from './context/IpcDataContext';
import { AccessRole, ROLE_LABELS, THAI_MONTHS, TrainingVideo } from './types/ipc';

type ActiveTab = 'dashboard' | 'kpi' | 'infections' | 'hand_hygiene' | 'videos' | 'roles';

function MainAppShell() {
  const {
    user,
    profile,
    actualRole,
    effectiveRole,
    previewRole,
    setPreviewRole,
    authError,
    signInWithGoogle,
    signOut,
  } = useAuth();

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [playingVideo, setPlayingVideo] = useState<TrainingVideo | null>(null);

  const canWrite = effectiveRole === 'icwn' || effectiveRole === 'icn';

  const navItems: Array<{ key: ActiveTab; label: string }> = [
    { key: 'dashboard', label: 'แดชบอร์ด' },
    { key: 'kpi', label: 'ตัวชี้วัด KPI' },
    { key: 'infections', label: 'ติดเชื้อ & IPC' },
    { key: 'hand_hygiene', label: 'ล้างมือ 5M/7S' },
    { key: 'videos', label: 'คลังวิดีโอ' },
  ];

  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="text-lg font-display font-bold tracking-tight text-sky-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            ICWN ราชธานีหนองแค
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeTab === item.key
                    ? 'text-sky-700 border-sky-600'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ ({profile?.displayName?.split(' ')[0] || 'บัญชี'})
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                เข้าสู่ระบบเจ้าหน้าที่
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="md:hidden border-t border-slate-100 px-3 py-2 flex items-center gap-2 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.key ? 'bg-sky-600 text-white' : 'text-slate-700 bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Workspace Toolbar: Period Picker, Active Role Info, and ICN Role Switcher/Admin */}
      <div className="bg-white/80 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-slate-900">
              {ROLE_LABELS[effectiveRole].level}: {ROLE_LABELS[effectiveRole].title}
            </span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span className="text-slate-600">
              {user
                ? `${profile?.displayName || user.email} · แผนก ${profile?.department || '-'}`
                : 'โหมดบุคคลทั่วไป (สามารถดูแดชบอร์ด Real-time และรับชมวิดีโอได้)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Month & Year selectors */}
            <div className="flex items-center gap-2">
              <select
                aria-label="เลือกเดือน"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="px-3 py-1.5 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-lg"
              >
                {THAI_MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    เดือน{m.full}
                  </option>
                ))}
              </select>
              <select
                aria-label="เลือกปี"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-3 py-1.5 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-lg"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    พ.ศ. {y + 543}
                  </option>
                ))}
              </select>
            </div>

            {/* ICN Controls: Role Management + Preview Switcher */}
            {actualRole === 'icn' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                  {(['public', 'icwn', 'icn'] as AccessRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setPreviewRole(r === 'icn' ? null : r)}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        (previewRole || 'icn') === r
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      มุมมอง {ROLE_LABELS[r].level}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('roles')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'roles'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  <UserCog className="w-3.5 h-3.5" />
                  จัดการสิทธิ์เจ้าหน้าที่
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {authError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 w-full">
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-xs font-semibold">
            {authError}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'dashboard' && (
          <RealtimeDashboard
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            onNavigate={(t) => setActiveTab(t)}
            onPlayVideo={(v) => setPlayingVideo(v)}
            canWrite={canWrite}
          />
        )}
        {activeTab === 'kpi' && (
          <KpiEntryView selectedYear={selectedYear} selectedMonth={selectedMonth} />
        )}
        {activeTab === 'infections' && <InfectionCaseView />}
        {activeTab === 'hand_hygiene' && (
          <HandHygieneView selectedYear={selectedYear} selectedMonth={selectedMonth} />
        )}
        {activeTab === 'videos' && (
          <VideoLibraryView onPlayVideo={(v) => setPlayingVideo(v)} />
        )}
        {activeTab === 'roles' && (
          <RoleManagementView selectedYear={selectedYear} selectedMonth={selectedMonth} />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-5 px-4 sm:px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <ShieldCheck className="w-4 h-4 text-sky-600" />
            <span>หน่วยงานควบคุมและป้องกันการติดเชื้อ (ICWN / ICN) โรงพยาบาลราชธานีหนองแค</span>
          </div>
          <span>เฝ้าระวังการติดเชื้อ · ประเมินการล้างมือ 5 Moment & 7 ขั้นตอน</span>
        </div>
      </footer>

      {/* Video Theater Modal */}
      {playingVideo && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{playingVideo.title}</h3>
                <p className="text-xs text-slate-600">
                  {playingVideo.category} · {playingVideo.department} · อัปโหลดโดย{' '}
                  {playingVideo.createdByName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
                aria-label="ปิดวิดีโอ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black aspect-video">
              <video
                src={playingVideo.videoUrl}
                controls
                autoPlay
                className="w-full h-full"
              />
            </div>
            {playingVideo.description && (
              <div className="px-5 py-3 text-sm text-slate-700 bg-slate-50">
                {playingVideo.description}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <IpcDataProvider>
          <MainAppShell />
        </IpcDataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
