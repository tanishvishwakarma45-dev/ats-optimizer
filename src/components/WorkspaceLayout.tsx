import React, { useState } from 'react';
import {
  BarChart3,
  Briefcase,
  FileSearch,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquareCode,
  Settings,
  X,
} from 'lucide-react';
import type { UserProfile, WorkspaceTab } from '../types/career';
import { signOutUser } from '../lib/firebase';

interface WorkspaceLayoutProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  userProfile: UserProfile | null;
  activeResumeName?: string;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'resume', label: 'Resume Analyzer', icon: FileSearch },
  { id: 'jobs', label: 'Job Matcher', icon: Briefcase },
  { id: 'interview', label: 'Mock Interview', icon: MessageSquareCode },
  { id: 'study', label: 'Study Assistant', icon: GraduationCap },
  { id: 'roadmap', label: 'Learning Roadmap', icon: Map },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Profile & Settings', icon: Settings },
];

const TAB_TITLES: Record<WorkspaceTab, string> = {
  overview: 'Career Overview',
  resume: 'AI Resume Analyzer',
  jobs: 'AI Job Matcher',
  interview: 'AI Mock Interview',
  study: 'Study Assistant & Quizzes',
  roadmap: 'Learning Roadmap',
  analytics: 'Career Analytics',
  settings: 'Profile & Settings',
};

export function WorkspaceLayout({
  activeTab,
  onTabChange,
  userProfile,
  activeResumeName,
  children,
}: WorkspaceLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (tab: WorkspaceTab) => {
    onTabChange(tab);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0A0F1C] border-r border-slate-800/80">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <img
            src="/src/assets/images/emblem_career_pilot_1796063610972.jpg"
            alt="CareerPilot AI"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-md object-cover border border-slate-700/70 shrink-0"
          />
          <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap shrink-0">
            CareerPilot AI
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-indigo-400' : 'text-slate-500'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 space-y-3">
        {activeResumeName && (
          <div className="px-3 py-2 rounded-lg bg-[#0E1525] border border-slate-800/80">
            <div className="text-[11px] text-slate-500 font-mono">Active Resume</div>
            <div className="text-xs text-slate-200 font-medium truncate mt-0.5">
              {activeResumeName}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200 truncate">
              {userProfile?.name || 'CareerPilot Member'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {userProfile?.targetRole || userProfile?.email || ''}
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOutUser()}
            title="Sign out"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer shrink-0"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-workspace-canvas text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-800/80 bg-[#070B14]/85 backdrop-blur-md px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/50"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline">Workspace</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-white truncate">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'resume' && (
              <button
                type="button"
                onClick={() => onTabChange('resume')}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Analyze Resume
              </button>
            )}
            {activeTab === 'resume' && (
              <button
                type="button"
                onClick={() => onTabChange('jobs')}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Match Job
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 lg:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
