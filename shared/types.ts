export type AspectRatio = '9:16' | '16:9' | '1:1';
export type VideoQuality = '720p' | '1080p';
export type SubtitleStyle = 'heavy' | 'kinetic' | 'minimal' | 'outline';
export type SubtitlePosition = 'bottom' | 'center' | 'top';
export type WizardStep = 1 | 2 | 3 | 4;
export type AppTab = 'create' | 'projects' | 'voices';

export interface VoiceOption {
  id: string;
  name: string;
  shortName: string;
  language: string;
  locale: string;
  gender: 'Female' | 'Male' | 'Neutral';
  styleHint: string;
}

export interface MusicTrackOption {
  id: string;
  title: string;
  mood: string;
  bpm: number;
  durationSec: number;
  customFileName?: string;
  customServerId?: string;
}

export interface SubtitleConfig {
  enabled: boolean;
  style: SubtitleStyle;
  position: SubtitlePosition;
  fontSize: number; // 36 - 64 pt
  accentColor: string;
}

export interface SourceItem {
  id: string;
  type: 'youtube' | 'upload' | 'demo';
  label: string;
  url?: string;
  status: 'queued' | 'downloading' | 'splitting' | 'ready' | 'error';
  progressLabel?: string;
  error?: string;
  durationSec?: number;
  clipCount?: number;
}

export interface ClipCard {
  id: string;
  sourceId: string;
  sourceLabel: string;
  sourceType: 'youtube' | 'upload' | 'demo';
  serverFile: string;
  videoUrl: string;
  thumbnailUrl: string;
  durationSec: number;
  startOffsetSec: number;
  orderIndex: number;
  trimmed: boolean;
  locked: boolean;
  removed?: boolean;
}

export interface RenderStepStatus {
  id: string;
  label: string;
  state: 'pending' | 'active' | 'done' | 'error';
  detail?: string;
}

export interface RenderOutputItem {
  variationIndex: number;
  title: string;
  fileName: string;
  videoUrl: string;
  downloadUrl: string;
  durationSec: number;
  sizeBytes: number;
  usedCardCount: number;
  usedCardIds: string[];
}

export interface RenderJob {
  jobId: string;
  status: 'running' | 'completed' | 'failed';
  progressPct: number;
  etaSec: number;
  headline: string;
  steps: RenderStepStatus[];
  outputs: RenderOutputItem[];
  error?: string;
  createdAt: string;
}

export interface ProjectDraft {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  youtubeInput: string;
  splitMinSec: number;
  splitMaxSec: number;
  scriptText: string;
  targetDurationSec: number;
  voiceId: string;
  voiceRate: number; // -30 to +40 (%)
  voicePitch: number; // -15 to +15 (Hz)
  voiceVolume: number; // 0 to 150 (%)
  musicTrackId: string;
  musicVolume: number; // 0 to 100 (%)
  customMusicName?: string;
  customMusicFile?: string;
  variationCount: 1 | 2 | 3 | 4;
  quality: VideoQuality;
  aspectRatio: AspectRatio;
  subtitleConfig: SubtitleConfig;
  sources: SourceItem[];
  cards: ClipCard[];
  lastRender?: {
    jobId: string;
    completedAt: string;
    durationSec: number;
    variationCount: number;
    aspectRatio: AspectRatio;
    quality: VideoQuality;
    outputs: RenderOutputItem[];
  };
}
