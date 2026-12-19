import type { MusicTrackOption, SubtitleConfig, VoiceOption } from './types.ts';

export const DEFAULT_SUBTITLE_CONFIG: SubtitleConfig = {
  enabled: true,
  style: 'heavy',
  position: 'bottom',
  fontSize: 52,
  accentColor: '#FF6844',
};

export const BUILTIN_MUSIC_TRACKS: MusicTrackOption[] = [
  { id: 'none', title: 'No Music', mood: 'Voiceover only', bpm: 0, durationSec: 0 },
  { id: 'midnight-pulse', title: 'Midnight Pulse', mood: 'Deep ambient drive', bpm: 96, durationSec: 60 },
  { id: 'warm-horizon', title: 'Warm Horizon', mood: 'Soft lo-fi chords', bpm: 84, durationSec: 60 },
  { id: 'velvet-clock', title: 'Velvet Clock', mood: 'Tension documentary bed', bpm: 108, durationSec: 60 },
  { id: 'neon-drift', title: 'Amber Drift', mood: 'Upbeat creator groove', bpm: 118, durationSec: 60 },
];

export const CURATED_EDGE_VOICES: VoiceOption[] = [
  // English
  { id: 'en-US-AriaNeural', name: 'Aria', shortName: 'en-US-AriaNeural', language: 'English (US)', locale: 'en-US', gender: 'Female', styleHint: 'Crisp, expressive creator' },
  { id: 'en-US-GuyNeural', name: 'Guy', shortName: 'en-US-GuyNeural', language: 'English (US)', locale: 'en-US', gender: 'Male', styleHint: 'Warm, confident storyteller' },
  { id: 'en-US-ChristopherNeural', name: 'Christopher', shortName: 'en-US-ChristopherNeural', language: 'English (US)', locale: 'en-US', gender: 'Male', styleHint: 'Deep, punchy hook delivery' },
  { id: 'en-US-JennyNeural', name: 'Jenny', shortName: 'en-US-JennyNeural', language: 'English (US)', locale: 'en-US', gender: 'Female', styleHint: 'Clear, friendly explainer' },
  { id: 'en-US-EricNeural', name: 'Eric', shortName: 'en-US-EricNeural', language: 'English (US)', locale: 'en-US', gender: 'Male', styleHint: 'Measured newsroom narrator' },
  { id: 'en-GB-RyanNeural', name: 'Ryan', shortName: 'en-GB-RyanNeural', language: 'English (UK)', locale: 'en-GB', gender: 'Male', styleHint: 'Documentary British tone' },
  { id: 'en-GB-SoniaNeural', name: 'Sonia', shortName: 'en-GB-SoniaNeural', language: 'English (UK)', locale: 'en-GB', gender: 'Female', styleHint: 'Refined editorial voice' },
  // Burmese (Myanmar)
  { id: 'my-MM-NilarNeural', name: 'Nilar', shortName: 'my-MM-NilarNeural', language: 'Burmese (Myanmar)', locale: 'my-MM', gender: 'Female', styleHint: 'Natural Myanmar narration' },
  { id: 'my-MM-ThihaNeural', name: 'Thiha', shortName: 'my-MM-ThihaNeural', language: 'Burmese (Myanmar)', locale: 'my-MM', gender: 'Male', styleHint: 'Clear Myanmar storytelling' },
  // Thai
  { id: 'th-TH-PremwadeeNeural', name: 'Premwadee', shortName: 'th-TH-PremwadeeNeural', language: 'Thai', locale: 'th-TH', gender: 'Female', styleHint: 'Natural social voice' },
  { id: 'th-TH-NiwatNeural', name: 'Niwat', shortName: 'th-TH-NiwatNeural', language: 'Thai', locale: 'th-TH', gender: 'Male', styleHint: 'Steady commentary tone' },
  // Indonesian
  { id: 'id-ID-GadisNeural', name: 'Gadis', shortName: 'id-ID-GadisNeural', language: 'Indonesian', locale: 'id-ID', gender: 'Female', styleHint: 'Friendly modern narrator' },
  { id: 'id-ID-ArdiNeural', name: 'Ardi', shortName: 'id-ID-ArdiNeural', language: 'Indonesian', locale: 'id-ID', gender: 'Male', styleHint: 'Clear energetic presenter' },
  // Spanish
  { id: 'es-ES-AlvaroNeural', name: 'Alvaro', shortName: 'es-ES-AlvaroNeural', language: 'Spanish', locale: 'es-ES', gender: 'Male', styleHint: 'Engaging documentary' },
  { id: 'es-MX-DaliaNeural', name: 'Dalia', shortName: 'es-MX-DaliaNeural', language: 'Spanish (MX)', locale: 'es-MX', gender: 'Female', styleHint: 'Bright creator delivery' },
  // French & German
  { id: 'fr-FR-HenriNeural', name: 'Henri', shortName: 'fr-FR-HenriNeural', language: 'French', locale: 'fr-FR', gender: 'Male', styleHint: 'Smooth conversational' },
  { id: 'fr-FR-DeniseNeural', name: 'Denise', shortName: 'fr-FR-DeniseNeural', language: 'French', locale: 'fr-FR', gender: 'Female', styleHint: 'Warm modern tone' },
  { id: 'de-DE-ConradNeural', name: 'Conrad', shortName: 'de-DE-ConradNeural', language: 'German', locale: 'de-DE', gender: 'Male', styleHint: 'Measured newsroom style' },
  { id: 'de-DE-KatjaNeural', name: 'Katja', shortName: 'de-DE-KatjaNeural', language: 'German', locale: 'de-DE', gender: 'Female', styleHint: 'Crisp studio narration' },
  // Japanese, Korean, Chinese
  { id: 'ja-JP-KeitaNeural', name: 'Keita', shortName: 'ja-JP-KeitaNeural', language: 'Japanese', locale: 'ja-JP', gender: 'Male', styleHint: 'Balanced short-form tone' },
  { id: 'ja-JP-NanamiNeural', name: 'Nanami', shortName: 'ja-JP-NanamiNeural', language: 'Japanese', locale: 'ja-JP', gender: 'Female', styleHint: 'Expressive clear voice' },
  { id: 'ko-KR-InJoonNeural', name: 'InJoon', shortName: 'ko-KR-InJoonNeural', language: 'Korean', locale: 'ko-KR', gender: 'Male', styleHint: 'Focused presenter' },
  { id: 'ko-KR-SunHiNeural', name: 'SunHi', shortName: 'ko-KR-SunHiNeural', language: 'Korean', locale: 'ko-KR', gender: 'Female', styleHint: 'Bright modern delivery' },
  { id: 'zh-CN-YunxiNeural', name: 'Yunxi', shortName: 'zh-CN-YunxiNeural', language: 'Mandarin Chinese', locale: 'zh-CN', gender: 'Male', styleHint: 'Popular viral storytelling' },
  { id: 'zh-CN-XiaoxiaoNeural', name: 'Xiaoxiao', shortName: 'zh-CN-XiaoxiaoNeural', language: 'Mandarin Chinese', locale: 'zh-CN', gender: 'Female', styleHint: 'Warm versatile narration' },
  // Hindi, Arabic, Portuguese
  { id: 'hi-IN-MadhurNeural', name: 'Madhur', shortName: 'hi-IN-MadhurNeural', language: 'Hindi', locale: 'hi-IN', gender: 'Male', styleHint: 'Rich explainer voice' },
  { id: 'hi-IN-SwaraNeural', name: 'Swara', shortName: 'hi-IN-SwaraNeural', language: 'Hindi', locale: 'hi-IN', gender: 'Female', styleHint: 'Crisp conversational tone' },
  { id: 'ar-SA-HamedNeural', name: 'Hamed', shortName: 'ar-SA-HamedNeural', language: 'Arabic', locale: 'ar-SA', gender: 'Male', styleHint: 'Authoritative narrator' },
  { id: 'pt-BR-AntonioNeural', name: 'Antonio', shortName: 'pt-BR-AntonioNeural', language: 'Portuguese (BR)', locale: 'pt-BR', gender: 'Male', styleHint: 'Upbeat social style' },
  { id: 'pt-BR-FranciscaNeural', name: 'Francisca', shortName: 'pt-BR-FranciscaNeural', language: 'Portuguese (BR)', locale: 'pt-BR', gender: 'Female', styleHint: 'Clear engaging delivery' },
];

export const SCRIPT_TEMPLATES = [
  {
    id: 'facts',
    label: '5 Amazing Facts',
    durationSec: 30,
    text: 'Most people scroll right past the real secret behind viral videos. First, your opening three seconds decide everything. Second, cutting scenes every four to six seconds keeps viewers locked in. Third, pairing crisp voiceover with gentle background music doubles watch time. Save this blueprint before you post your next short.',
  },
  {
    id: 'story',
    label: 'Short Story',
    durationSec: 60,
    text: 'At the edge of the city, the lights flickered as the last train disappeared into the fog. Nobody knew why the quietest corner of the street suddenly felt electric. Every detail started to click—the rhythm of footsteps, the glow on wet stone, the moment a small idea turned into something unstoppable. When you slow down and actually look around, ordinary nights carry stories worth sharing. Follow for part two tomorrow night.',
  },
  {
    id: 'morning',
    label: '3 Morning Habits',
    durationSec: 30,
    text: 'Stop checking your phone in the first five minutes of your day. Drink a tall glass of water, step into natural light for two minutes, and write down the single task that matters most before noon. Do that for one week and watch how fast your focus comes back.',
  },
];

export const SAMPLE_IMAGES = [
  {
    url: '/src/assets/images/sample_clip_sunset_1797658627449.jpg',
    label: 'Mountain Dusk',
  },
  {
    url: '/src/assets/images/sample_clip_city_1797658628492.jpg',
    label: 'Rainy Avenue',
  },
  {
    url: '/src/assets/images/sample_clip_studio_1797658628198.jpg',
    label: 'Creator Desk',
  },
];

export const STUDIO_BANNER_IMAGE = '/src/assets/images/studio_reel_banner_1797658628229.jpg';

export function estimateScriptDurationSec(script: string, ratePct = 0): number {
  const trimmed = script.trim();
  if (!trimmed) return 0;
  // Support both spaced languages (words) and script-dense Asian languages
  const words = trimmed.split(/\s+/).filter(Boolean);
  const nonAsciiLen = (trimmed.match(/[^\x00-\x7F]/g) || []).length;
  const baseRateWordsPerSec = 2.55 * (1 + ratePct / 100);
  const safeRate = Math.max(1.2, baseRateWordsPerSec);

  if (nonAsciiLen > trimmed.length * 0.45 && words.length < 15) {
    // Myanmar / CJK / Thai dense characters estimate
    return Math.max(2, Math.round(trimmed.length / (7.5 * (1 + ratePct / 100))));
  }
  return Math.max(2, Math.round(words.length / safeRate));
}

export function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}:${String(rem).padStart(2, '0')}` : `${s}s`;
}
