import { Plus } from 'lucide-react';
import type { AppTab } from '../../shared/types.ts';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onNewVideo: () => void;
}

export function TopBar({ activeTab, onSelectTab, onNewVideo }: TopBarProps) {
  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'create', label: 'Create' },
    { id: 'projects', label: 'Projects' },
    { id: 'voices', label: 'Voices' },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#26262C] bg-[#0B0B0D]/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectTab('create')}
          className="font-display text-base font-bold tracking-tight text-[#F5F5F7] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6844] rounded-md"
        >
          Money Printer Pro
        </button>

        <nav className="flex items-center gap-6" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-white ${
                  isActive ? 'text-[#F5F5F7]' : 'text-[#9898A3] hover:text-[#F5F5F7]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#FF6844]" />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onNewVideo}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FF6844] px-3.5 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-[#FF7E5E] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6844] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0D]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span className="hidden sm:inline">New Video</span>
          <span className="sm:hidden">New</span>
        </button>
      </div>
    </header>
  );
}
