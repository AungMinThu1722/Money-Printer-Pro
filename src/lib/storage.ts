import { DEFAULT_SUBTITLE_CONFIG, SCRIPT_TEMPLATES } from '../../shared/catalog.ts';
import type { ProjectDraft } from '../../shared/types.ts';

const STORAGE_KEY = 'money_printer_pro_projects_v1';
const ACTIVE_KEY = 'money_printer_pro_active_v1';

export function createNewDraft(): ProjectDraft {
  const now = new Date().toISOString();
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'Untitled Short Remix',
    createdAt: now,
    updatedAt: now,
    youtubeInput: '',
    splitMinSec: 3,
    splitMaxSec: 6,
    scriptText: SCRIPT_TEMPLATES[0].text,
    targetDurationSec: 30,
    voiceId: 'en-US-AriaNeural',
    voiceRate: 0,
    voicePitch: 0,
    voiceVolume: 100,
    musicTrackId: 'midnight-pulse',
    musicVolume: 22,
    variationCount: 1,
    quality: '1080p',
    aspectRatio: '9:16',
    subtitleConfig: { ...DEFAULT_SUBTITLE_CONFIG },
    sources: [],
    cards: [],
  };
}

export function loadProjects(): ProjectDraft[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjects(projects: ProjectDraft[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects.slice(0, 25)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadActiveProjectId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveProjectId(id: string): void {
  try {
    window.localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    // Ignore
  }
}
