import { useEffect, useState } from 'react';
import { Pause, Play, Shuffle, Volume2 } from 'lucide-react';
import { BUILTIN_MUSIC_TRACKS, formatSeconds } from '../../shared/catalog.ts';
import type {
  AspectRatio,
  ClipCard,
  SubtitleConfig,
  VideoQuality,
  VoiceOption,
} from '../../shared/types.ts';
import { splitScriptIntoCaptions, summarizeTimeline } from '../lib/timeline.ts';

interface LivePreviewProps {
  cards: ClipCard[];
  scriptText: string;
  targetDurationSec: number;
  aspectRatio: AspectRatio;
  quality: VideoQuality;
  subtitleConfig: SubtitleConfig;
  voice?: VoiceOption;
  musicTrackId: string;
  customMusicName?: string;
  musicVolume: number;
  variationCount: number;
  onMixCards: () => void;
}

export function LivePreview({
  cards,
  scriptText,
  targetDurationSec,
  aspectRatio,
  quality,
  subtitleConfig,
  voice,
  musicTrackId,
  customMusicName,
  musicVolume,
  variationCount,
  onMixCards,
}: LivePreviewProps) {
  const summary = summarizeTimeline(cards, targetDurationSec);
  const kept = summary.kept;
  const captions = splitScriptIntoCaptions(scriptText, subtitleConfig.style === 'kinetic' ? 3 : 5);

  const [isPlaying, setIsPlaying] = useState(true);
  const [cardIdx, setCardIdx] = useState(0);
  const [captionIdx, setCaptionIdx] = useState(0);

  useEffect(() => {
    if (!isPlaying || kept.length === 0) return;
    const id = window.setInterval(() => {
      setCardIdx((prev) => (prev + 1) % kept.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [isPlaying, kept.length]);

  useEffect(() => {
    if (!isPlaying || captions.length <= 1) return;
    const id = window.setInterval(() => {
      setCaptionIdx((prev) => (prev + 1) % captions.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, [isPlaying, captions.length]);

  const activeCard = kept[cardIdx % Math.max(1, kept.length)];
  const activeCaption = captions[captionIdx % Math.max(1, captions.length)];
  const trackLabel =
    musicTrackId === 'custom'
      ? customMusicName || 'Custom Track'
      : BUILTIN_MUSIC_TRACKS.find((t) => t.id === musicTrackId)?.title || 'No Music';

  const frameClass =
    aspectRatio === '16:9'
      ? 'aspect-video w-full'
      : aspectRatio === '1:1'
        ? 'aspect-square w-full max-w-[300px] mx-auto'
        : 'aspect-[9/16] w-full max-w-[270px] mx-auto';

  const posClass =
    subtitleConfig.position === 'top'
      ? 'top-10'
      : subtitleConfig.position === 'center'
        ? 'top-1/2 -translate-y-1/2'
        : 'bottom-10';

  const renderSubtitleText = () => {
    const scalePx = Math.max(13, Math.round(subtitleConfig.fontSize * 0.34));
    if (subtitleConfig.style === 'minimal') {
      return (
        <span
          className="inline-block rounded-lg bg-[#0B0B0D]/80 px-3 py-1.5 font-sans font-medium leading-snug text-white backdrop-blur-sm"
          style={{ fontSize: `${scalePx}px` }}
        >
          {activeCaption}
        </span>
      );
    }

    if (subtitleConfig.style === 'outline') {
      return (
        <span
          className="font-display font-extrabold leading-tight tracking-tight text-white"
          style={{
            fontSize: `${scalePx}px`,
            WebkitTextStroke: '1px #000',
            textShadow: '0 2px 6px rgba(0,0,0,0.9)',
          }}
        >
          {activeCaption}
        </span>
      );
    }

    if (subtitleConfig.style === 'kinetic') {
      return (
        <span
          key={captionIdx}
          className="animate-subtitle-pop inline-block font-display font-black uppercase leading-tight tracking-tight"
          style={{
            fontSize: `${scalePx + 1}px`,
            color: subtitleConfig.accentColor,
            textShadow: '0 3px 10px rgba(0,0,0,0.95)',
          }}
        >
          {activeCaption}
        </span>
      );
    }

    // Heavy style with centered highlighted word
    const parts = activeCaption.split(' ');
    const hi = Math.floor(parts.length / 2);
    return (
      <span
        className="font-display font-extrabold leading-tight tracking-tight text-white"
        style={{
          fontSize: `${scalePx}px`,
          textShadow: '0 3px 10px rgba(0,0,0,0.95)',
        }}
      >
        {parts.map((w, i) => (
          <span
            key={`${w}-${i}`}
            style={i === hi ? { color: subtitleConfig.accentColor } : undefined}
          >
            {w}
            {i < parts.length - 1 ? ' ' : ''}
          </span>
        ))}
      </span>
    );
  };

  return (
    <aside className="sticky top-20 space-y-4">
      <div className="rounded-3xl border border-[#26262C] bg-[#151518] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#F5F5F7]">Live Preview</h2>
            <p className="font-mono text-[11px] tabular-nums text-[#9898A3]">
              {aspectRatio} · {quality} · {variationCount > 1 ? `${variationCount}x batch` : '1 video'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2E2E36] bg-[#1C1C21] text-[#F5F5F7] hover:border-[#FF6844] cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-[#F5F5F7]" />}
            </button>
            <button
              type="button"
              onClick={onMixCards}
              disabled={kept.length + summary.trimmed.length < 2}
              aria-label="Shuffle preview cards"
              title="Mix & trim cards"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2E2E36] bg-[#1C1C21] text-[#FF6844] hover:border-[#FF6844] disabled:opacity-35 cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Aspect-ratio live canvas */}
        <div className={`relative overflow-hidden rounded-2xl border border-[#2C2C34] bg-[#0B0B0D] ${frameClass}`}>
          {activeCard ? (
            <img
              key={activeCard.id}
              src={activeCard.thumbnailUrl}
              alt={activeCard.sourceLabel}
              referrerPolicy="no-referrer"
              className={`h-full w-full object-cover ${isPlaying ? 'animate-preview-zoom' : ''}`}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1C1C22] via-[#121216] to-[#0B0B0D] p-6 text-center">
              <div className="font-display text-sm font-semibold text-[#D2D2DB]">
                Preview appears here
              </div>
              <p className="text-xs text-[#6E6E79]">
                Add YouTube links, upload MP4s, or load the Demo Pack in Step 1.
              </p>
            </div>
          )}

          {/* Readability scrim */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/45" />

          {/* Top subtle card sequence counter */}
          {activeCard && (
            <div className="absolute inset-x-3 top-3 flex items-center justify-between text-[11px] font-mono tabular-nums text-white/90">
              <span className="rounded-md bg-black/55 px-2 py-0.5 backdrop-blur-sm">
                #{activeCard.orderIndex} / {kept.length}
              </span>
              <span className="rounded-md bg-black/55 px-2 py-0.5 backdrop-blur-sm">
                {activeCard.durationSec}s
              </span>
            </div>
          )}

          {/* Live animated subtitle simulation */}
          {subtitleConfig.enabled && (
            <div className={`pointer-events-none absolute inset-x-4 text-center ${posClass}`}>
              {renderSubtitleText()}
            </div>
          )}

          {/* Thin progress timeline across cards */}
          {kept.length > 0 && (
            <div className="absolute inset-x-3 bottom-3 flex gap-1">
              {kept.slice(0, 10).map((c, idx) => (
                <div
                  key={c.id}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    idx === cardIdx % kept.length ? 'bg-[#FF6844]' : 'bg-white/25'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Summary footer */}
        <div className="space-y-3 border-t border-[#26262C] pt-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#9898A3]">Edge TTS Voice</span>
            <span className="font-medium text-[#F5F5F7] truncate max-w-[160px]">
              {voice?.name || 'Aria'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[#9898A3]">
              <Volume2 className="h-3.5 w-3.5" />
              Music bed
            </span>
            <span className="font-medium text-[#F5F5F7] truncate max-w-[160px]">
              {trackLabel}{musicTrackId !== 'none' ? ` · ${musicVolume}%` : ''}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9898A3]">Timeline / Target</span>
            <span className="font-mono tabular-nums text-[#F5F5F7]">
              {formatSeconds(summary.keptSec)} / {formatSeconds(targetDurationSec)}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
