import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { Ytdl, Quality } from '@distube/ytdl-core';
import { BUILTIN_MUSIC_TRACKS, CURATED_EDGE_VOICES, SAMPLE_IMAGES } from './shared/catalog.ts';
import type {
  AspectRatio,
  ClipCard,
  RenderJob,
  RenderOutputItem,
  RenderStepStatus,
  SubtitleConfig,
  VideoQuality,
  VoiceOption,
} from './shared/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;

const TMP_ROOT = path.resolve(ROOT_DIR, '.tmp-jobs');
const DIRS = {
  uploads: path.join(TMP_ROOT, 'uploads'),
  clips: path.join(TMP_ROOT, 'clips'),
  thumbs: path.join(TMP_ROOT, 'thumbs'),
  audio: path.join(TMP_ROOT, 'audio'),
  music: path.join(TMP_ROOT, 'music'),
  subs: path.join(TMP_ROOT, 'subs'),
  renders: path.join(TMP_ROOT, 'renders'),
};

for (const dir of Object.values(DIRS)) {
  fs.mkdirSync(dir, { recursive: true });
}

const ALLOWED_MEDIA_BUCKETS: Record<string, string> = {
  clips: DIRS.clips,
  thumbs: DIRS.thumbs,
  audio: DIRS.audio,
  music: DIRS.music,
  renders: DIRS.renders,
};

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

const FFMPEG_BIN = process.env.FFMPEG_PATH?.trim() || 'ffmpeg';
const FFPROBE_BIN = process.env.FFPROBE_PATH?.trim() || 'ffprobe';

function findYtDlpBinary(): string | null {
  const candidates = [
    process.env.YTDLP_PATH?.trim(),
    path.resolve(ROOT_DIR, '.bin', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'),
    '/usr/local/bin/yt-dlp',
    '/usr/bin/yt-dlp',
  ].filter((c): c is string => Boolean(c));

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

let cachedYtDlpPath: string | null | undefined;
async function resolveYtDlp(): Promise<string | null> {
  if (cachedYtDlpPath !== undefined) return cachedYtDlpPath;
  const direct = findYtDlpBinary();
  if (direct) {
    cachedYtDlpPath = direct;
    return direct;
  }
  try {
    await runProcess('yt-dlp', ['--version'], 5000);
    cachedYtDlpPath = 'yt-dlp';
    return 'yt-dlp';
  } catch {
    cachedYtDlpPath = null;
    return null;
  }
}

async function downloadWithYtDlp(
  ytDlpBin: string,
  validUrl: string,
  outputPath: string
): Promise<{ title: string }> {
  const infoOut = await runProcess(
    ytDlpBin,
    ['--no-playlist', '--no-exec', '--no-warnings', '--socket-timeout', '20', '--print', 'title', '--', validUrl],
    30000
  ).catch(() => ({ stdout: '', stderr: '' }));

  const args = [
    '--no-playlist',
    '--no-exec',
    '--no-warnings',
    '--no-mtime',
    '--socket-timeout', '25',
    '--max-filesize', '150M',
    '--ffmpeg-location', FFMPEG_BIN,
    '-f', 'bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/b[ext=mp4]/b',
    '--merge-output-format', 'mp4',
    '-o', outputPath,
    '--',
    validUrl,
  ];

  await runProcess(ytDlpBin, args, 120000);
  const title = infoOut.stdout.trim().split('\n').filter(Boolean)[0]?.slice(0, 56) || 'YouTube Short';
  return { title };
}

const renderJobs = new Map<string, RenderJob>();
let cachedVoices: VoiceOption[] | null = null;
let cachedVoicesAt = 0;

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

function resolveSafePath(baseDir: string, fileName: string): string | null {
  const cleanName = path.basename(fileName);
  if (!cleanName || cleanName !== fileName || cleanName.includes('..')) {
    return null;
  }
  const resolved = path.resolve(baseDir, cleanName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function validateYouTubeUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_YT_HOSTS.has(host)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function runProcess(
  bin: string,
  args: string[],
  timeoutMs = 120000
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { shell: false });
    let stdout = '';
    let stderr = '';
    let finished = false;

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        proc.kill('SIGKILL');
        reject(new Error(`${bin} timed out after ${Math.round(timeoutMs / 1000)}s`));
      }
    }, timeoutMs);

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
      if (stdout.length > 2_000_000) stdout = stdout.slice(-1_000_000);
    });

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 2_000_000) stderr = stderr.slice(-1_000_000);
    });

    proc.on('error', (err) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    proc.on('close', (code) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        if (code === 0) {
          resolve({ stdout, stderr });
        } else {
          const tail = stderr.trim().split('\n').slice(-6).join(' ');
          reject(new Error(`${bin} exited with code ${code}: ${tail}`));
        }
      }
    });
  });
}

async function probeDuration(filePath: string): Promise<number> {
  const { stdout } = await runProcess(
    FFPROBE_BIN,
    [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    20000
  );
  const val = parseFloat(stdout.trim());
  if (!Number.isFinite(val) || val <= 0) {
    throw new Error('Could not determine media duration');
  }
  return val;
}

function getDimensions(aspectRatio: AspectRatio, quality: VideoQuality): { width: number; height: number } {
  const is1080 = quality === '1080p';
  if (aspectRatio === '16:9') {
    return is1080 ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
  }
  if (aspectRatio === '1:1') {
    return is1080 ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
  }
  return is1080 ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

async function splitVideoIntoCards(
  inputPath: string,
  sourceId: string,
  sourceLabel: string,
  sourceType: 'youtube' | 'upload' | 'demo',
  splitMinSec: number,
  splitMaxSec: number
): Promise<{ durationSec: number; cards: ClipCard[] }> {
  const totalDuration = await probeDuration(inputPath);
  const minS = Math.max(3, Math.min(8, Number(splitMinSec) || 3));
  const maxS = Math.max(minS, Math.min(8, Number(splitMaxSec) || 6));

  const segments: Array<{ start: number; dur: number }> = [];
  let cursor = 0;

  if (totalDuration <= maxS + 0.5) {
    segments.push({ start: 0, dur: Math.max(1.5, Math.min(maxS, totalDuration)) });
  } else {
    while (cursor < totalDuration - 1.5 && segments.length < 24) {
      const remaining = totalDuration - cursor;
      let dur = randomBetween(minS, maxS);
      if (remaining < minS + 2.0) {
        dur = Math.min(maxS, remaining);
      } else if (remaining - dur < 2.2) {
        dur = Math.max(minS, Math.min(maxS, remaining / 2));
      }
      dur = Math.round(dur * 10) / 10;
      if (dur < 1.5) break;
      segments.push({ start: Math.round(cursor * 10) / 10, dur });
      cursor += dur;
    }
  }

  const cards: ClipCard[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const cardId = makeId('card');
    const clipFile = `${cardId}.mp4`;
    const thumbFile = `${cardId}.jpg`;
    const clipPath = path.join(DIRS.clips, clipFile);
    const thumbPath = path.join(DIRS.thumbs, thumbFile);

    // Strip audio & normalize codec/fps so concat always succeeds smoothly across mixed sources
    await runProcess(FFMPEG_BIN, [
      '-y',
      '-ss', String(seg.start),
      '-i', inputPath,
      '-t', String(seg.dur),
      '-an',
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=30',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '24',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      clipPath,
    ], 60000);

    const thumbOffset = Math.min(0.4, seg.dur / 2);
    await runProcess(FFMPEG_BIN, [
      '-y',
      '-ss', String(thumbOffset),
      '-i', clipPath,
      '-frames:v', '1',
      '-q:v', '4',
      thumbPath,
    ], 20000);

    cards.push({
      id: cardId,
      sourceId,
      sourceLabel,
      sourceType,
      serverFile: clipFile,
      videoUrl: `/api/media/clips/${clipFile}`,
      thumbnailUrl: `/api/media/thumbs/${thumbFile}`,
      durationSec: seg.dur,
      startOffsetSec: seg.start,
      orderIndex: i + 1,
      trimmed: false,
      locked: false,
    });
  }

  return { durationSec: Math.round(totalDuration * 10) / 10, cards };
}

function formatAssTime(sec: number): string {
  const s = Math.max(0, sec);
  const hours = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const whole = Math.floor(rem);
  const cs = Math.floor((rem - whole) * 100);
  return `${hours}:${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function hexToAssColor(hex: string, alphaHex = '00'): string {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : 'FF6844';
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  // ASS uses &HAABBGGRR
  return `&H${alphaHex}${b}${g}${r}`.toUpperCase();
}

function detectSubtitleFont(text: string): string {
  if (/[\u1000-\u109F]/.test(text)) return 'Noto Sans Myanmar';
  if (/[\u0E00-\u0E7F]/.test(text)) return 'Noto Looped Thai';
  if (/[\u0600-\u06FF]/.test(text)) return 'Noto Kufi Arabic';
  return 'Liberation Sans';
}

function escapeAssText(text: string): string {
  return text.replace(/\\/g, '').replace(/\{/g, '(').replace(/\}/g, ')').replace(/\r?\n/g, ' ');
}

function buildAssSubtitles(
  script: string,
  totalDurationSec: number,
  width: number,
  height: number,
  config: SubtitleConfig
): string {
  const fontName = detectSubtitleFont(script);
  const alignment = config.position === 'top' ? 8 : config.position === 'center' ? 5 : 2;
  const marginV = config.position === 'bottom'
    ? Math.round(height * 0.14)
    : config.position === 'top'
      ? Math.round(height * 0.11)
      : 20;

  // Scale pt relative to a 1080px reference width/height so 720p & 1080p match visually
  const scaleFactor = Math.min(width, height) / 1080;
  const fontSize = Math.max(24, Math.round(config.fontSize * scaleFactor * 1.35));

  const accentAss = hexToAssColor(config.accentColor, '00');
  const whiteAss = '&H00FFFFFF';
  const blackAss = '&H00000000';
  const shadowBg = '&H88000000';

  let borderStyle = 1;
  let outline = 3;
  let shadow = 2;
  let bold = -1;
  let primaryColour = whiteAss;
  let backColour = shadowBg;

  if (config.style === 'heavy') {
    outline = 5;
    shadow = 3;
    bold = -1;
    primaryColour = whiteAss;
  } else if (config.style === 'kinetic') {
    outline = 4;
    shadow = 2;
    bold = -1;
    primaryColour = accentAss;
  } else if (config.style === 'minimal') {
    borderStyle = 3; // opaque translucent box behind clean text
    outline = 10;
    shadow = 0;
    bold = 0;
    primaryColour = whiteAss;
    backColour = '&H880B0B0D';
  } else if (config.style === 'outline') {
    outline = 5;
    shadow = 0;
    bold = -1;
    primaryColour = whiteAss;
  }

  const words = script.trim().split(/\s+/).filter(Boolean);
  const cues: string[] = [];
  if (words.length <= 3) {
    const chars = Array.from(script.trim());
    if (chars.length > 26) {
      for (let i = 0; i < chars.length; i += 24) {
        cues.push(chars.slice(i, i + 24).join('').trim());
      }
    } else {
      cues.push(script.trim());
    }
  } else {
    const chunkSize = config.style === 'kinetic' ? 3 : 5;
    for (let i = 0; i < words.length; i += chunkSize) {
      cues.push(words.slice(i, i + chunkSize).join(' '));
    }
  }

  const safeCues = cues.filter(Boolean);
  const totalWeight = safeCues.reduce((sum, cue) => sum + Math.max(4, cue.length), 0) || 1;
  const usableDuration = Math.max(2, totalDurationSec - 0.15);

  const lines: string[] = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,${fontName},${fontSize},${primaryColour},${accentAss},${blackAss},${backColour},${bold},0,0,0,100,100,0,0,${borderStyle},${outline},${shadow},${alignment},64,64,${marginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  let t = 0.05;
  for (let i = 0; i < safeCues.length; i += 1) {
    const cue = safeCues[i];
    const weight = Math.max(4, cue.length);
    const dur = (weight / totalWeight) * usableDuration;
    const end = i === safeCues.length - 1 ? totalDurationSec : t + dur;
    const escaped = escapeAssText(cue);

    let formatted = escaped;
    if (config.style === 'kinetic') {
      formatted = `{\\fscx86\\fscy86\\t(0,110,\\fscx106\\fscy106)\\t(110,180,\\fscx100\\fscy100)}${escaped}`;
    } else if (config.style === 'heavy' && cue.includes(' ')) {
      const parts = escaped.split(' ');
      const highlightIdx = Math.min(parts.length - 1, Math.floor(parts.length / 2));
      parts[highlightIdx] = `{\\c${accentAss}}${parts[highlightIdx]}{\\c${whiteAss}}`;
      formatted = parts.join(' ');
    }

    lines.push(`Dialogue: 0,${formatAssTime(t)},${formatAssTime(end)},Default,,0,0,0,,${formatted}`);
    t = end;
  }

  return lines.join('\n');
}

async function ensureBuiltinMusicTrack(trackId: string): Promise<string | null> {
  if (!trackId || trackId === 'none') return null;
  const known = BUILTIN_MUSIC_TRACKS.find((t) => t.id === trackId);
  if (!known) return null;

  const outPath = path.join(DIRS.music, `builtin_${trackId}.mp3`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 20000) {
    return outPath;
  }

  // Gentle synthesized ambient/rhythmic backing beds via FFmpeg (zero copyright/external deps)
  let expr = '';
  let filterChain = 'lowpass=f=900,volume=0.32';

  if (trackId === 'midnight-pulse') {
    expr = '0.28*sin(2*PI*55*t)*(0.6+0.4*sin(2*PI*1.6*t))+0.18*sin(2*PI*82.41*t)*(0.5+0.5*sin(2*PI*0.8*t))+0.12*sin(2*PI*110*t)*sin(2*PI*0.2*t)+0.08*sin(2*PI*164.81*t)*(0.5+0.5*sin(2*PI*0.4*t))';
    filterChain = 'lowpass=f=680,aecho=0.8:0.7:260:0.32,volume=0.45';
  } else if (trackId === 'warm-horizon') {
    expr = '0.22*sin(2*PI*130.81*t)+0.18*sin(2*PI*164.81*t)+0.16*sin(2*PI*196*t)+0.12*sin(2*PI*246.94*t)*(0.65+0.35*sin(2*PI*0.35*t))+0.08*sin(2*PI*65.41*t)';
    filterChain = 'lowpass=f=760,aecho=0.8:0.8:380:0.35,volume=0.38';
  } else if (trackId === 'velvet-clock') {
    expr = '0.25*sin(2*PI*73.42*t)*(0.7+0.3*sin(2*PI*1.8*t))+0.16*sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*0.9*t))+0.12*sin(2*PI*146.83*t)*pow(0.5+0.5*sin(2*PI*1.8*t),2)';
    filterChain = 'lowpass=f=820,aecho=0.7:0.6:180:0.28,volume=0.42';
  } else {
    // neon-drift / Amber Drift
    expr = '0.22*sin(2*PI*98*t)*(0.6+0.4*sin(2*PI*1.95*t))+0.16*sin(2*PI*146.83*t)+0.14*sin(2*PI*196*t)*(0.5+0.5*sin(2*PI*0.97*t))+0.1*sin(2*PI*246.94*t)*(0.5+0.5*sin(2*PI*0.48*t))';
    filterChain = 'lowpass=f=960,aecho=0.8:0.65:220:0.26,volume=0.40';
  }

  await runProcess(FFMPEG_BIN, [
    '-y',
    '-f', 'lavfi',
    '-i', `aevalsrc=${expr}:s=44100:d=60`,
    '-af', filterChain,
    '-ac', '2',
    '-c:a', 'libmp3lame',
    '-b:a', '128k',
    outPath,
  ], 45000);

  return outPath;
}

function formatEdgeRate(ratePct: number): string {
  const r = Math.max(-40, Math.min(50, Math.round(Number(ratePct) || 0)));
  return r >= 0 ? `+${r}%` : `${r}%`;
}

function formatEdgePitch(pitchHz: number): string {
  const p = Math.max(-20, Math.min(20, Math.round(Number(pitchHz) || 0)));
  return p >= 0 ? `+${p}Hz` : `${p}Hz`;
}

async function synthesizeEdgeTts(
  text: string,
  voiceId: string,
  ratePct: number,
  pitchHz: number
): Promise<string> {
  const candidates = Array.from(
    new Set([
      voiceId,
      voiceId.includes('Multilingual') ? 'en-US-AriaNeural' : voiceId,
    ])
  );

  let lastErr: unknown;
  for (const candidateVoice of candidates) {
    const jobDir = path.join(DIRS.audio, makeId('tts'));
    fs.mkdirSync(jobDir, { recursive: true });

    const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 45000 });
    try {
      await tts.setMetadata(candidateVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const prosody: { rate?: string; pitch?: string } = {};
      if (Math.round(Number(ratePct) || 0) !== 0) {
        prosody.rate = formatEdgeRate(ratePct);
      }
      if (Math.round(Number(pitchHz) || 0) !== 0) {
        prosody.pitch = formatEdgePitch(pitchHz);
      }

      const { audioFilePath } = await tts.toFile(
        jobDir,
        text.trim(),
        Object.keys(prosody).length > 0 ? prosody : undefined
      );

      const stableName = `${makeId('voice')}.mp3`;
      const stablePath = path.join(DIRS.audio, stableName);
      fs.copyFileSync(audioFilePath, stablePath);
      fs.rmSync(jobDir, { recursive: true, force: true });
      return stablePath;
    } catch (err) {
      lastErr = err;
      fs.rmSync(jobDir, { recursive: true, force: true });
    } finally {
      try {
        tts.close();
      } catch {
        // Ignore close errors
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Edge TTS synthesis failed');
}

function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickCardsForVariation(
  allPool: ClipCard[],
  targetDurationSec: number,
  shouldShuffle: boolean
): ClipCard[] {
  const locked = allPool.filter((c) => c.locked && !c.removed);
  const unlocked = allPool.filter((c) => !c.locked && !c.removed);
  const ordered = shouldShuffle ? [...locked, ...fisherYatesShuffle(unlocked)] : [...locked, ...unlocked];

  if (ordered.length === 0) return [];

  const chosen: ClipCard[] = [];
  let sum = 0;

  for (const card of ordered) {
    if (chosen.length === 0 || sum + card.durationSec <= targetDurationSec + 0.4) {
      chosen.push(card);
      sum += card.durationSec;
    }
  }

  // If total clip pool is shorter than targetDurationSec, loop smoothly so video covers full TTS audio
  let safety = 0;
  while (sum < targetDurationSec - 0.2 && safety < 30) {
    const next = ordered[safety % ordered.length];
    chosen.push(next);
    sum += next.durationSec;
    safety += 1;
  }

  return chosen;
}

function updateJob(jobId: string, patch: Partial<RenderJob>) {
  const existing = renderJobs.get(jobId);
  if (!existing) return;
  renderJobs.set(jobId, { ...existing, ...patch });
}

function setStepState(
  jobId: string,
  stepId: string,
  state: RenderStepStatus['state'],
  detail?: string
) {
  const existing = renderJobs.get(jobId);
  if (!existing) return;
  const steps = existing.steps.map((s) =>
    s.id === stepId ? { ...s, state, ...(detail !== undefined ? { detail } : {}) } : s
  );
  renderJobs.set(jobId, { ...existing, steps });
}

// Configure safe multer uploads
const videoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, DIRS.uploads),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ['.mp4', '.mov', '.webm', '.mkv', '.m4v'].includes(ext) ? ext : '.mp4';
      cb(null, `${makeId('up')}${safeExt}`);
    },
  }),
  limits: { fileSize: 150 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype.startsWith('video/') || /\.(mp4|mov|webm|mkv|m4v)$/i.test(file.originalname);
    if (!ok) {
      cb(new Error('Only MP4, MOV, WebM, or MKV video files are supported.'));
      return;
    }
    cb(null, true);
  },
});

const musicUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, DIRS.music),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ['.mp3', '.wav', '.m4a', '.ogg', '.aac'].includes(ext) ? ext : '.mp3';
      cb(null, `${makeId('bgm')}${safeExt}`);
    },
  }),
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac)$/i.test(file.originalname);
    if (!ok) {
      cb(new Error('Only MP3, WAV, M4A, OGG, or AAC audio files are supported.'));
      return;
    }
    cb(null, true);
  },
});

const app = express();
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'money-printer-pro' });
});

// Runtime engine capabilities (yt-dlp + ffmpeg)
app.get('/api/capabilities', async (_req: Request, res: Response) => {
  const ytDlpBin = await resolveYtDlp();
  let ffmpegReady = false;
  try {
    await runProcess(FFMPEG_BIN, ['-version'], 5000);
    ffmpegReady = true;
  } catch {
    ffmpegReady = false;
  }
  res.json({
    ytDlp: Boolean(ytDlpBin),
    ffmpeg: ffmpegReady,
    ytdlFallback: true,
  });
});

// Safe static media serving confined to .tmp-jobs/
app.get('/api/media/:bucket/:fileName', (req: Request, res: Response) => {
  const { bucket, fileName } = req.params;
  const baseDir = ALLOWED_MEDIA_BUCKETS[bucket];
  if (!baseDir) {
    res.status(404).json({ error: 'Unknown media bucket' });
    return;
  }
  const resolved = resolveSafePath(baseDir, fileName);
  if (!resolved || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }

  if (req.query.download === '1') {
    res.download(resolved, path.basename(resolved));
    return;
  }
  res.sendFile(resolved);
});

// Multilingual Edge TTS Voice Catalog (curated + merged live list)
app.get('/api/voices', async (_req: Request, res: Response) => {
  const now = Date.now();
  if (cachedVoices && now - cachedVoicesAt < 1000 * 60 * 60 * 6) {
    res.json({ voices: cachedVoices });
    return;
  }

  try {
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 6000 });
    const live = await tts.getVoices();
    try {
      tts.close();
    } catch {
      // ignore
    }

    const byId = new Map<string, VoiceOption>();
    for (const v of CURATED_EDGE_VOICES) {
      byId.set(v.id, v);
    }

    for (const v of live.slice(0, 180)) {
      if (!v.ShortName || byId.has(v.ShortName)) continue;
      if (!/Neural$/i.test(v.ShortName)) continue;
      const cleanName = v.ShortName.split('-').pop()?.replace(/MultilingualNeural|Neural/gi, '') || v.ShortName;
      byId.set(v.ShortName, {
        id: v.ShortName,
        name: cleanName,
        shortName: v.ShortName,
        language: v.Locale || 'Global',
        locale: v.Locale || 'en-US',
        gender: v.Gender === 'Male' ? 'Male' : v.Gender === 'Female' ? 'Female' : 'Neutral',
        styleHint: 'Edge Neural voice',
      });
    }

    cachedVoices = Array.from(byId.values());
    cachedVoicesAt = now;
    res.json({ voices: cachedVoices });
  } catch {
    res.json({ voices: CURATED_EDGE_VOICES });
  }
});

// Real Edge TTS voice preview endpoint
app.post('/api/tts/preview', async (req: Request, res: Response) => {
  try {
    const voiceId = String(req.body?.voiceId || 'en-US-AriaNeural').trim();
    const rate = Number(req.body?.rate || 0);
    const pitch = Number(req.body?.pitch || 0);
    const customText = String(req.body?.text || '').trim();

    const locale = voiceId.split('-').slice(0, 2).join('-');
    let sampleText = customText.slice(0, 220);
    if (!sampleText) {
      if (locale === 'my-MM') sampleText = 'မင်္ဂလာပါ။ Money Printer Pro ဖြင့် သင့်ဗီဒီယိုကို အလွယ်တကူ ဖန်တီးနိုင်ပါပြီ။';
      else if (locale === 'th-TH') sampleText = 'สวัสดีครับ ยินดีต้อนรับสู่ Money Printer Pro สร้างวิดีโอสั้นได้ง่ายๆ';
      else if (locale === 'ja-JP') sampleText = 'こんにちは。Money Printer Pro でショート動画を素早く作成できます。';
      else if (locale === 'ko-KR') sampleText = '안녕하세요. Money Printer Pro로 숏폼 영상을 빠르게 만들어 보세요.';
      else if (locale === 'zh-CN') sampleText = '你好，欢迎使用 Money Printer Pro，轻松制作精彩短视频。';
      else if (locale === 'es-ES' || locale === 'es-MX') sampleText = 'Hola, bienvenido a Money Printer Pro. Crea videos cortos en segundos.';
      else if (locale === 'fr-FR') sampleText = 'Bonjour, bienvenue sur Money Printer Pro pour vos vidéos courtes.';
      else if (locale === 'de-DE') sampleText = 'Hallo, willkommen bei Money Printer Pro für schnelle Kurzvideos.';
      else if (locale === 'hi-IN') sampleText = 'नमस्ते, Money Printer Pro के साथ शानदार शॉर्ट वीडियो बनाएं।';
      else if (locale === 'id-ID') sampleText = 'Halo, selamat datang di Money Printer Pro untuk membuat video pendek.';
      else if (locale === 'ar-SA') sampleText = 'مرحبا بكم في Money Printer Pro لإنشاء مقاطع الفيديو القصيرة.';
      else if (locale === 'pt-BR') sampleText = 'Olá, bem-vindo ao Money Printer Pro para criar vídeos curtos.';
      else sampleText = 'Hey! Welcome to Money Printer Pro. Every great short starts with a crisp voice and fast cuts.';
    }

    const filePath = await synthesizeEdgeTts(sampleText, voiceId, rate, pitch);
    const fileName = path.basename(filePath);
    res.json({ audioUrl: `/api/media/audio/${fileName}`, durationSec: await probeDuration(filePath).catch(() => 4) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Voice preview failed';
    res.status(502).json({
      error: `Edge TTS preview unavailable right now (${message}). You can still continue editing and retry synthesis.`,
    });
  }
});

// Synthesized built-in background music preview
app.get('/api/music/preview/:trackId', async (req: Request, res: Response) => {
  try {
    const trackId = String(req.params.trackId || '');
    const filePath = await ensureBuiltinMusicTrack(trackId);
    if (!filePath) {
      res.status(404).json({ error: 'Track not found' });
      return;
    }
    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to prepare music track' });
  }
});

// Upload custom background music
app.post('/api/music/upload', musicUpload.single('audio'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please select an audio file to upload.' });
      return;
    }
    const decodedName = decodeUploadFilename(req.file.originalname);
    const dur = await probeDuration(req.file.path).catch(() => 30);
    res.json({
      fileName: req.file.filename,
      originalName: decodedName,
      durationSec: Math.round(dur),
      audioUrl: `/api/media/music/${req.file.filename}`,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Music upload failed' });
  }
});

// YouTube Shorts URL download (yt-dlp primary, @distube/ytdl-core fallback) + auto-split into 3-8s cards
app.post('/api/footage/youtube', async (req: Request, res: Response) => {
  const rawUrl = String(req.body?.url || '').trim();
  const splitMinSec = Number(req.body?.splitMinSec || 3);
  const splitMaxSec = Number(req.body?.splitMaxSec || 6);
  const sourceId = String(req.body?.sourceId || makeId('src'));

  const validUrl = validateYouTubeUrl(rawUrl);
  if (!validUrl) {
    res.status(400).json({
      error: 'Enter a valid YouTube or YouTube Shorts link (youtube.com or youtu.be).',
    });
    return;
  }

  const downloadPath = path.join(DIRS.uploads, `${makeId('yt')}.mp4`);
  let engineUsed: 'yt-dlp' | 'ytdl-core' = 'ytdl-core';
  let title = 'YouTube Short';

  try {
    const ytDlpBin = await resolveYtDlp();
    let downloaded = false;

    if (ytDlpBin) {
      try {
        const result = await downloadWithYtDlp(ytDlpBin, validUrl, downloadPath);
        if (fs.existsSync(downloadPath) && fs.statSync(downloadPath).size >= 10_000) {
          title = result.title;
          engineUsed = 'yt-dlp';
          downloaded = true;
        }
      } catch {
        fs.rmSync(downloadPath, { force: true });
      }
    }

    if (!downloaded) {
      const ytdl = new Ytdl({ timeoutMs: 25000 });
      const info = await ytdl.getInfo(validUrl);
      title = (info?.videoDetails?.title || 'YouTube Short').slice(0, 56);

      await new Promise<void>((resolve, reject) => {
        const readStream = ytdl.download(info, {
          quality: Quality.HighestVideo,
        });
        const writeStream = fs.createWriteStream(downloadPath);
        const timer = setTimeout(() => {
          readStream.destroy(new Error('YouTube download timed out'));
        }, 45000);

        readStream.on('error', (err) => {
          clearTimeout(timer);
          writeStream.destroy();
          reject(err);
        });
        writeStream.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
        writeStream.on('finish', () => {
          clearTimeout(timer);
          resolve();
        });
        readStream.pipe(writeStream);
      });
      engineUsed = 'ytdl-core';
    }

    if (!fs.existsSync(downloadPath) || fs.statSync(downloadPath).size < 10_000) {
      throw new Error('Downloaded video file was empty or blocked by YouTube.');
    }

    const { durationSec, cards } = await splitVideoIntoCards(
      downloadPath,
      sourceId,
      title,
      'youtube',
      splitMinSec,
      splitMaxSec
    );

    fs.rmSync(downloadPath, { force: true });
    res.json({ sourceId, label: title, durationSec, cards, engine: engineUsed });
  } catch (err) {
    fs.rmSync(downloadPath, { force: true });
    const msg = err instanceof Error ? err.message : 'Download blocked';
    const hasYtDlp = Boolean(await resolveYtDlp());
    const hint = hasYtDlp
      ? 'YouTube blocked automated download for this link. Drop the video file into the upload zone below instead.'
      : 'yt-dlp is not installed on this server and YouTube blocked the fallback stream. Install yt-dlp locally or via Docker, or drop the video file into the upload zone below.';
    res.status(422).json({
      error: `${hint} (${msg.slice(0, 120)})`,
      blocked: true,
    });
  }
});

function decodeUploadFilename(raw: string): string {
  try {
    const utf8 = Buffer.from(raw, 'latin1').toString('utf8');
    // Prefer decoded UTF-8 if it looks valid without replacement characters
    if (utf8 && !utf8.includes('\uFFFD')) return utf8;
  } catch {
    // ignore
  }
  return raw;
}

function cleanDisplayLabel(rawName: string, fallback = 'Uploaded Clip'): string {
  const parsed = path.parse(rawName || '').name.trim();
  const safe = parsed.slice(0, 56).trim();
  return safe || fallback;
}

const CHUNK_UPLOAD_META = new Map<
  string,
  { ext: string; totalChunks: number; displayName: string; createdAt: number }
>();

// Chunked upload step 1: init (avoids Cloud Run 32MB request body limit & emoji multipart bugs)
app.post('/api/footage/upload-init', (req: Request, res: Response) => {
  const fileName = String(req.body?.fileName || 'video.mp4').trim();
  const totalChunks = Math.floor(Number(req.body?.totalChunks || 0));
  const totalSize = Number(req.body?.totalSize || 0);

  if (totalChunks < 1 || totalChunks > 80) {
    res.status(400).json({ error: 'Invalid upload chunk count (max ~240 MB per video).' });
    return;
  }
  if (totalSize > 250 * 1024 * 1024) {
    res.status(400).json({ error: 'Video file is too large (max 250 MB).' });
    return;
  }

  const ext = path.extname(fileName).toLowerCase();
  const safeExt = ['.mp4', '.mov', '.webm', '.mkv', '.m4v'].includes(ext) ? ext : '.mp4';
  const uploadId = makeId('chunkup');
  const chunkDir = path.join(DIRS.uploads, uploadId);
  fs.mkdirSync(chunkDir, { recursive: true });

  CHUNK_UPLOAD_META.set(uploadId, {
    ext: safeExt,
    totalChunks,
    displayName: cleanDisplayLabel(fileName),
    createdAt: Date.now(),
  });

  res.json({ uploadId });
});

// Chunked upload step 2: receive raw binary chunk
app.post(
  '/api/footage/upload-chunk',
  express.raw({ type: 'application/octet-stream', limit: '8mb' }),
  (req: Request, res: Response) => {
    const uploadId = String(req.query.uploadId || '').trim();
    const index = Math.floor(Number(req.query.index));
    const meta = CHUNK_UPLOAD_META.get(uploadId);

    if (!meta || !/^chunkup_[0-9]+_[a-f0-9]+$/.test(uploadId)) {
      res.status(404).json({ error: 'Upload session not found or expired.' });
      return;
    }
    if (!Number.isInteger(index) || index < 0 || index >= meta.totalChunks) {
      res.status(400).json({ error: 'Invalid chunk index.' });
      return;
    }
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length === 0) {
      res.status(400).json({ error: 'Empty upload chunk.' });
      return;
    }

    const chunkDir = path.resolve(DIRS.uploads, uploadId);
    if (!chunkDir.startsWith(DIRS.uploads + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    const chunkPath = path.join(chunkDir, `part_${String(index).padStart(4, '0')}`);
    fs.writeFileSync(chunkPath, buf);
    res.json({ ok: true, index, bytes: buf.length });
  }
);

// Chunked upload step 3: assemble chunks & split with FFmpeg
app.post('/api/footage/upload-complete', async (req: Request, res: Response) => {
  const uploadId = String(req.body?.uploadId || '').trim();
  const splitMinSec = Number(req.body?.splitMinSec || 3);
  const splitMaxSec = Number(req.body?.splitMaxSec || 6);
  const sourceId = String(req.body?.sourceId || makeId('src'));
  const overrideName = String(req.body?.displayName || '').trim();

  const meta = CHUNK_UPLOAD_META.get(uploadId);
  if (!meta || !/^chunkup_[0-9]+_[a-f0-9]+$/.test(uploadId)) {
    res.status(404).json({ error: 'Upload session not found or expired.' });
    return;
  }

  const chunkDir = path.resolve(DIRS.uploads, uploadId);
  if (!chunkDir.startsWith(DIRS.uploads + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }

  const assembledPath = path.join(DIRS.uploads, `${uploadId}${meta.ext}`);
  const label = overrideName ? cleanDisplayLabel(overrideName) : meta.displayName;

  try {
    const outStream = fs.createWriteStream(assembledPath);
    for (let i = 0; i < meta.totalChunks; i += 1) {
      const partPath = path.join(chunkDir, `part_${String(i).padStart(4, '0')}`);
      if (!fs.existsSync(partPath)) {
        outStream.destroy();
        throw new Error(`Missing upload chunk ${i + 1} of ${meta.totalChunks}. Please retry upload.`);
      }
      await new Promise<void>((resolve, reject) => {
        const read = fs.createReadStream(partPath);
        read.on('error', reject);
        read.on('end', () => resolve());
        read.pipe(outStream, { end: false });
      });
    }
    await new Promise<void>((resolve, reject) => {
      outStream.on('error', reject);
      outStream.end(() => resolve());
    });

    const { durationSec, cards } = await splitVideoIntoCards(
      assembledPath,
      sourceId,
      label,
      'upload',
      splitMinSec,
      splitMaxSec
    );

    res.json({ sourceId, label, durationSec, cards });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to split uploaded video into cards.',
    });
  } finally {
    CHUNK_UPLOAD_META.delete(uploadId);
    fs.rmSync(chunkDir, { recursive: true, force: true });
    fs.rmSync(assembledPath, { force: true });
  }
});

// Local video upload (direct multipart fallback for small files) + auto-split into 3-8s cards
app.post('/api/footage/upload', videoUpload.single('video'), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select a video file to upload.' });
    return;
  }

  const splitMinSec = Number(req.body?.splitMinSec || 3);
  const splitMaxSec = Number(req.body?.splitMaxSec || 6);
  const sourceId = String(req.body?.sourceId || makeId('src'));
  const bodyDisplay = String(req.body?.displayName || '').trim();
  const label = cleanDisplayLabel(bodyDisplay || decodeUploadFilename(req.file.originalname));

  try {
    const { durationSec, cards } = await splitVideoIntoCards(
      req.file.path,
      sourceId,
      label,
      'upload',
      splitMinSec,
      splitMaxSec
    );
    fs.rmSync(req.file.path, { force: true });
    res.json({ sourceId, label, durationSec, cards });
  } catch (err) {
    fs.rmSync(req.file.path, { force: true });
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to split uploaded video into cards.',
    });
  }
});

// Starter Demo Pack: turns the 3 generated studio photos into real playable MP4 cards (3-7s each)
app.post('/api/footage/demo', async (req: Request, res: Response) => {
  const splitMinSec = Math.max(3, Math.min(8, Number(req.body?.splitMinSec || 3)));
  const splitMaxSec = Math.max(splitMinSec, Math.min(8, Number(req.body?.splitMaxSec || 6)));

  const motionConfigs = [
    { imgIdx: 0, label: 'Mountain Dusk — Wide', dur: Math.min(splitMaxSec, Math.max(splitMinSec, 4.5)), zoomExpr: "min(zoom+0.0012,1.15)" },
    { imgIdx: 1, label: 'Rainy Avenue — Drift', dur: Math.min(splitMaxSec, Math.max(splitMinSec, 5.2)), zoomExpr: "min(zoom+0.0014,1.18)" },
    { imgIdx: 2, label: 'Creator Desk — Close', dur: Math.min(splitMaxSec, Math.max(splitMinSec, 4.0)), zoomExpr: "min(zoom+0.0016,1.16)" },
    { imgIdx: 0, label: 'Mountain Dusk — Push', dur: Math.min(splitMaxSec, Math.max(splitMinSec, 5.6)), zoomExpr: "if(lte(zoom,1.0),1.15,max(1.001,zoom-0.0012))" },
    { imgIdx: 1, label: 'Rainy Avenue — Glow', dur: Math.min(splitMaxSec, Math.max(splitMinSec, 3.8)), zoomExpr: "if(lte(zoom,1.0),1.14,max(1.001,zoom-0.0014))" },
    { imgIdx: 2, label: 'Creator Desk — Pan', dur: Math.min(splitMaxSec, Math.max(splitMinSec, 5.0)), zoomExpr: "min(zoom+0.0011,1.14)" },
    { imgIdx: 0, label: 'Mountain Dusk — Hook', dur: Math.min(splitMaxSec, Math.max(splitMinSec, 4.2)), zoomExpr: "min(zoom+0.0015,1.17)" },
    { imgIdx: 1, label: 'Rainy Avenue — Cut', dur: Math.min(splitMaxSec, Math.max(splitMinSec, 5.4)), zoomExpr: "min(zoom+0.0010,1.13)" },
    { imgIdx: 2, label: 'Creator Desk — Outro', dur: Math.min(splitMaxSec, Math.max(splitMinSec, 4.6)), zoomExpr: "if(lte(zoom,1.0),1.16,max(1.001,zoom-0.0012))" },
  ];

  try {
    const sourceId = makeId('demo');
    const cards: ClipCard[] = [];
    let offset = 0;

    for (let i = 0; i < motionConfigs.length; i += 1) {
      const cfg = motionConfigs[i];
      const relImg = SAMPLE_IMAGES[cfg.imgIdx].url.replace(/^\//, '');
      const imgPath = path.resolve(ROOT_DIR, relImg);
      if (!fs.existsSync(imgPath)) {
        throw new Error(`Starter image missing: ${relImg}`);
      }

      const cardId = makeId('dcard');
      const clipFile = `${cardId}.mp4`;
      const thumbFile = `${cardId}.jpg`;
      const clipPath = path.join(DIRS.clips, clipFile);
      const thumbPath = path.join(DIRS.thumbs, thumbFile);
      const frames = Math.round(cfg.dur * 30);

      await runProcess(FFMPEG_BIN, [
        '-y',
        '-loop', '1',
        '-i', imgPath,
        '-vf', `scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,zoompan=z='${cfg.zoomExpr}':d=${frames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=720x1280:fps=30`,
        '-t', String(cfg.dur),
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', '24',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        clipPath,
      ], 45000);

      fs.copyFileSync(imgPath, thumbPath);

      cards.push({
        id: cardId,
        sourceId,
        sourceLabel: cfg.label,
        sourceType: 'demo',
        serverFile: clipFile,
        videoUrl: `/api/media/clips/${clipFile}`,
        thumbnailUrl: `/api/media/thumbs/${thumbFile}`,
        durationSec: Math.round(cfg.dur * 10) / 10,
        startOffsetSec: Math.round(offset * 10) / 10,
        orderIndex: i + 1,
        trimmed: false,
        locked: false,
      });
      offset += cfg.dur;
    }

    res.json({
      sourceId,
      label: 'Studio Demo Pack (9 Cards)',
      durationSec: Math.round(offset * 10) / 10,
      cards,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not build demo pack' });
  }
});

// Kick off real multi-variation FFmpeg render job
app.post('/api/render', async (req: Request, res: Response) => {
  const {
    title = 'Money Printer Short',
    scriptText = '',
    targetDurationSec = 30,
    voiceId = 'en-US-AriaNeural',
    voiceRate = 0,
    voicePitch = 0,
    voiceVolume = 100,
    musicTrackId = 'midnight-pulse',
    musicVolume = 22,
    customMusicFile,
    variationCount = 1,
    quality = '1080p',
    aspectRatio = '9:16',
    subtitleConfig,
    cards = [],
  } = req.body || {};

  const activeCards: ClipCard[] = Array.isArray(cards)
    ? cards.filter((c: ClipCard) => c && c.serverFile && !c.removed)
    : [];

  if (activeCards.length === 0) {
    res.status(400).json({ error: 'Add at least one video card before rendering.' });
    return;
  }

  const cleanScript = String(scriptText || '').trim();
  if (!cleanScript) {
    res.status(400).json({ error: 'Paste your narration script before rendering.' });
    return;
  }

  const count = Math.max(1, Math.min(4, Number(variationCount) || 1)) as 1 | 2 | 3 | 4;
  const safeTarget = Math.max(10, Math.min(180, Number(targetDurationSec) || 30));
  const safeQuality: VideoQuality = quality === '720p' ? '720p' : '1080p';
  const safeAspect: AspectRatio = aspectRatio === '16:9' || aspectRatio === '1:1' ? aspectRatio : '9:16';
  const subCfg: SubtitleConfig = {
    enabled: Boolean(subtitleConfig?.enabled ?? true),
    style: ['heavy', 'kinetic', 'minimal', 'outline'].includes(subtitleConfig?.style) ? subtitleConfig.style : 'heavy',
    position: ['top', 'center', 'bottom'].includes(subtitleConfig?.position) ? subtitleConfig.position : 'bottom',
    fontSize: Math.max(32, Math.min(68, Number(subtitleConfig?.fontSize) || 52)),
    accentColor: /^#[0-9a-fA-F]{6}$/.test(subtitleConfig?.accentColor || '') ? subtitleConfig.accentColor : '#FF6844',
  };

  const jobId = makeId('job');
  const job: RenderJob = {
    jobId,
    status: 'running',
    progressPct: 8,
    etaSec: count * 14 + 8,
    headline: 'Crafting your short video...',
    steps: [
      { id: 'validate', label: 'Script & duration matched', state: 'done', detail: `${safeTarget}s target` },
      { id: 'footage', label: 'Preparing footage cards', state: 'active', detail: `0 / ${activeCards.length}` },
      { id: 'tts', label: 'Recording Edge TTS voiceover', state: 'pending' },
      { id: 'mix', label: 'Mixing audio & subtitles', state: 'pending' },
      { id: 'render', label: `Rendering ${count > 1 ? `${count} variations` : 'video'}`, state: 'pending' },
      { id: 'finish', label: 'Finishing up', state: 'pending' },
    ],
    outputs: [],
    createdAt: new Date().toISOString(),
  };

  renderJobs.set(jobId, job);
  res.json({ jobId, job });

  // Run async render pipeline in background
  void (async () => {
    const tempFilesToClean: string[] = [];
    try {
      // 1. Validate all referenced clip files exist inside DIRS.clips
      const validCards: ClipCard[] = [];
      for (const c of activeCards) {
        const resolved = resolveSafePath(DIRS.clips, c.serverFile);
        if (resolved && fs.existsSync(resolved)) {
          validCards.push(c);
        }
      }
      if (validCards.length === 0) {
        throw new Error('Clip files are no longer available on the server. Re-split or re-upload your footage.');
      }

      setStepState(jobId, 'footage', 'done', `${validCards.length} cards ready`);
      setStepState(jobId, 'tts', 'active', 'Synthesizing voice...');
      updateJob(jobId, { progressPct: 24, etaSec: count * 12 + 4 });

      // 2. Synthesize Edge TTS narration
      let voicePath: string | null = null;
      let finalDuration = safeTarget;
      try {
        voicePath = await synthesizeEdgeTts(cleanScript, String(voiceId), Number(voiceRate), Number(voicePitch));
        tempFilesToClean.push(voicePath);
        const voiceDur = await probeDuration(voicePath);
        // Clamp final video duration so the user's chosen target length is respected unless script slightly exceeds
        finalDuration = Math.min(Math.max(voiceDur + 0.35, Math.min(safeTarget, voiceDur + 0.35)), safeTarget);
        // If user wrote a script longer than target, allow up to targetDurationSec cleanly (audio trimmed gently with fade out)
        // If shorter than target, use voiceDur + tiny tail OR target if clips match closely
        if (voiceDur < safeTarget - 1.5) {
          finalDuration = Math.round((voiceDur + 0.6) * 10) / 10;
        } else {
          finalDuration = safeTarget;
        }
        setStepState(jobId, 'tts', 'done', `${Math.round(voiceDur * 10) / 10}s voiceover`);
      } catch (ttsErr) {
        const errMsg = ttsErr instanceof Error ? ttsErr.message : 'Edge TTS failed';
        throw new Error(`Edge TTS voiceover generation failed: ${errMsg}`);
      }

      // 3. Prepare background music track + subtitle ASS file
      setStepState(jobId, 'mix', 'active', 'Building audio & captions');
      updateJob(jobId, { progressPct: 42, etaSec: count * 10 });

      let musicPath: string | null = null;
      if (musicTrackId === 'custom' && customMusicFile) {
        const customPath = resolveSafePath(DIRS.music, String(customMusicFile));
        if (customPath && fs.existsSync(customPath)) {
          musicPath = customPath;
        }
      } else if (musicTrackId && musicTrackId !== 'none') {
        musicPath = await ensureBuiltinMusicTrack(String(musicTrackId));
      }

      const { width, height } = getDimensions(safeAspect, safeQuality);
      let assPath: string | null = null;
      if (subCfg.enabled) {
        const assContent = buildAssSubtitles(cleanScript, finalDuration, width, height, subCfg);
        assPath = path.join(DIRS.subs, `${jobId}.ass`);
        fs.writeFileSync(assPath, assContent, 'utf8');
        tempFilesToClean.push(assPath);
      }

      setStepState(jobId, 'mix', 'done', musicPath ? 'Voice + music + subtitles' : 'Voice + subtitles');
      setStepState(jobId, 'render', 'active', `0 / ${count} complete`);
      updateJob(jobId, { progressPct: 54, etaSec: count * 9 });

      // 4. Render each batch variation (1..4)
      const outputs: RenderOutputItem[] = [];
      const keptFirst = validCards
        .filter((c) => !c.trimmed)
        .sort((a, b) => a.orderIndex - b.orderIndex);
      const baseForFirst = keptFirst.length > 0 ? keptFirst : validCards;

      for (let v = 0; v < count; v += 1) {
        const chosenCards = v === 0
          ? pickCardsForVariation(baseForFirst, finalDuration, false)
          : pickCardsForVariation(validCards, finalDuration, true);

        const concatListPath = path.join(DIRS.subs, `${jobId}_v${v + 1}_concat.txt`);
        const concatLines = chosenCards
          .map((c) => resolveSafePath(DIRS.clips, c.serverFile))
          .filter((p): p is string => Boolean(p))
          .map((p) => `file '${p.replace(/'/g, "'\\''")}'`);
        fs.writeFileSync(concatListPath, concatLines.join('\n'), 'utf8');
        tempFilesToClean.push(concatListPath);

        const rawConcatPath = path.join(DIRS.renders, `${jobId}_v${v + 1}_raw.mp4`);
        tempFilesToClean.push(rawConcatPath);

        // Step A: concat & normalize video stream to exact target aspect ratio + dimensions
        await runProcess(FFMPEG_BIN, [
          '-y',
          '-f', 'concat',
          '-safe', '0',
          '-i', concatListPath,
          '-t', String(finalDuration),
          '-vf', `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=30,format=yuv420p`,
          '-an',
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-crf', '22',
          rawConcatPath,
        ], 120000);

        // Step B: burn subtitles + mix voiceover + background music into final downloadable MP4
        const outFile = `mpp_${jobId}_v${v + 1}.mp4`;
        const outPath = path.join(DIRS.renders, outFile);

        const ffmpegArgs: string[] = ['-y', '-i', rawConcatPath, '-i', voicePath!];
        const voiceVol = Math.max(0.1, Math.min(1.6, (Number(voiceVolume) || 100) / 100));
        const musicVol = Math.max(0, Math.min(1.0, (Number(musicVolume) || 22) / 100));
        const fadeOutStart = Math.max(0.2, finalDuration - 1.4);

        const filterParts: string[] = [];
        if (assPath) {
          // Escape special chars for ffmpeg filter path (keep simple absolute path with no colons)
          const safeAssFilter = assPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
          filterParts.push(`[0:v]ass='${safeAssFilter}'[vout]`);
        }

        if (musicPath && musicVol > 0.01) {
          ffmpegArgs.push('-stream_loop', '-1', '-i', musicPath);
          filterParts.push(
            `[1:a]aresample=44100,volume=${voiceVol.toFixed(2)},apad=whole_dur=${finalDuration.toFixed(2)}[va]`
          );
          filterParts.push(
            `[2:a]aresample=44100,volume=${(musicVol * 0.42).toFixed(2)},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart.toFixed(2)}:d=1.3[ma]`
          );
          filterParts.push(`[va][ma]amix=inputs=2:duration=first:dropout_transition=2[aout]`);
        } else {
          filterParts.push(
            `[1:a]aresample=44100,volume=${voiceVol.toFixed(2)},apad=whole_dur=${finalDuration.toFixed(2)},afade=t=out:st=${fadeOutStart.toFixed(2)}:d=0.9[aout]`
          );
        }

        ffmpegArgs.push(
          '-filter_complex', filterParts.join(';'),
          '-map', assPath ? '[vout]' : '0:v',
          '-map', '[aout]',
          '-t', String(finalDuration),
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-crf', safeQuality === '1080p' ? '21' : '23',
          '-pix_fmt', 'yuv420p',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-movflags', '+faststart',
          outPath
        );

        await runProcess(FFMPEG_BIN, ffmpegArgs, 150000);

        const stat = fs.statSync(outPath);
        outputs.push({
          variationIndex: v + 1,
          title: count > 1 ? `${String(title).slice(0, 32)} — Mix #${v + 1}` : String(title).slice(0, 40),
          fileName: outFile,
          videoUrl: `/api/media/renders/${outFile}`,
          downloadUrl: `/api/media/renders/${outFile}?download=1`,
          durationSec: Math.round(finalDuration * 10) / 10,
          sizeBytes: stat.size,
          usedCardCount: chosenCards.length,
          usedCardIds: chosenCards.map((c) => c.id),
        });

        const pct = 54 + Math.round(((v + 1) / count) * 40);
        setStepState(jobId, 'render', v + 1 === count ? 'done' : 'active', `${v + 1} / ${count} complete`);
        updateJob(jobId, {
          progressPct: pct,
          etaSec: Math.max(1, (count - v - 1) * 9),
          outputs: [...outputs],
        });
      }

      setStepState(jobId, 'finish', 'done', 'Ready to download');
      updateJob(jobId, {
        status: 'completed',
        progressPct: 100,
        etaSec: 0,
        headline: 'Your video batch is ready',
        outputs,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Render failed unexpectedly';
      const current = renderJobs.get(jobId);
      if (current) {
        const steps = current.steps.map((s) =>
          s.state === 'active' ? { ...s, state: 'error' as const, detail: 'Failed' } : s
        );
        updateJob(jobId, {
          status: 'failed',
          error: msg,
          etaSec: 0,
          headline: 'Render paused — see details',
          steps,
        });
      }
    } finally {
      for (const f of tempFilesToClean) {
        try {
          if (fs.existsSync(f)) fs.rmSync(f, { force: true });
        } catch {
          // ignore cleanup failure
        }
      }
    }
  })();
});

// Poll render job status
app.get('/api/render/:jobId', (req: Request, res: Response) => {
  const job = renderJobs.get(String(req.params.jobId || ''));
  if (!job) {
    res.status(404).json({ error: 'Render job not found' });
    return;
  }
  res.json({ job });
});

// Ensure unknown /api/* routes always return JSON, never HTML index fallback
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Express / Multer error handler
app.use((err: Error, _req: Request, res: Response, _next: express.NextFunction) => {
  res.status(400).json({ error: err.message || 'Invalid request' });
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Money Printer Pro running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
