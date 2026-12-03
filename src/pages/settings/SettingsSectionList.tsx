import React from 'react';
import {
  Building2,
  ChevronRight,
  Database,
  Hash,
  Monitor,
  Network,
  Settings,
} from 'lucide-react';
import type { SettingsSectionId } from './settingsSections';

const SECTION_ICONS: Record<SettingsSectionId, React.ReactNode> = {
  identite: <Building2 size={18} />,
  numerotation: <Hash size={18} />,
  regles: <Settings size={18} />,
  apparence: <Monitor size={18} />,
  securite: <Network size={18} />,
  sauvegarde: <Database size={18} />,
};

interface SettingsSectionListProps {
  sections: { id: SettingsSectionId; title: string; summary: string }[];
  onOpen: (id: SettingsSectionId) => void;
}

export const SettingsSectionList: React.FC<SettingsSectionListProps> = ({
  sections,
  onOpen,
}) => (
  <div
    role="list"
    aria-label="Catégories de paramètres"
    className="rentila-card divide-y divide-slate-100 overflow-hidden dark:divide-slate-800"
  >
    {sections.map((section) => (
      <button
        key={section.id}
        type="button"
        role="listitem"
        data-settings-section={section.id}
        onClick={() => onOpen(section.id)}
        className="group flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0071D7]/40 dark:hover:bg-slate-800/50"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
          {SECTION_ICONS[section.id]}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-slate-900 dark:text-white">
            {section.title}
          </span>
          <span className="mt-0.5 block truncate text-[12.5px] text-slate-500 dark:text-slate-400">
            {section.summary}
          </span>
        </span>
        <ChevronRight
          size={18}
          className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0071D7] dark:group-hover:text-[#7DC4FB]"
        />
      </button>
    ))}
  </div>
);
