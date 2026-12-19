import { useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Lock,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { ClipCard } from '../../shared/types.ts';
import { summarizeTimeline } from '../lib/timeline.ts';

interface StepCardsMixProps {
  cards: ClipCard[];
  targetDurationSec: number;
  variationCount: 1 | 2 | 3 | 4;
  isRendering: boolean;
  onMixCards: () => void;
  onToggleLock: (cardId: string) => void;
  onMoveCard: (cardId: string, dir: -1 | 1) => void;
  onToggleRemove: (cardId: string) => void;
  onRestoreCard: (cardId: string) => void;
  onBack: () => void;
  onGenerateVideo: () => void;
}

export function StepCardsMix({
  cards,
  targetDurationSec,
  variationCount,
  isRendering,
  onMixCards,
  onToggleLock,
  onMoveCard,
  onToggleRemove,
  onRestoreCard,
  onBack,
  onGenerateVideo,
}: StepCardsMixProps) {
  const [previewCard, setPreviewCard] = useState<ClipCard | null>(null);
  const [mixFlash, setMixFlash] = useState(false);

  const summary = summarizeTimeline(cards, targetDurationSec);

  const handleMixClick = () => {
    onMixCards();
    setMixFlash(true);
    window.setTimeout(() => setMixFlash(false), 320);
  };

  return (
    <div className="space-y-6 animate-studio-in">
      {/* Header matching screenshot 6 */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#F5F5F7] sm:text-xl">
            Select &amp; Mix Video Cards
          </h1>
          <p className="mt-1 font-mono text-xs tabular-nums text-[#9898A3]">
            {summary.kept.length} kept ({summary.keptSec}s) · Target {targetDurationSec}s
            {summary.trimmed.length > 0 ? ` · ${summary.trimmed.length} auto-trimmed` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={handleMixClick}
          disabled={summary.kept.length + summary.trimmed.length < 2}
          className={`inline-flex h-11 items-center gap-2 rounded-xl bg-[#FF6844]/15 px-4 text-sm font-bold text-[#FF8C6E] border border-[#FF6844]/40 transition-all hover:bg-[#FF6844]/25 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0 ${
            mixFlash ? 'scale-[0.97]' : ''
          }`}
        >
          <Shuffle className="h-4 w-4" />
          Mix Cards
        </button>
      </div>

      {/* Fit progress indicator bar */}
      <div className="rounded-2xl border border-[#26262C] bg-[#151518] p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#D2D2DB]">Timeline fit</span>
          <span className="font-mono tabular-nums text-[#F5F5F7]">
            {summary.keptSec}s / {targetDurationSec}s
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#26262C]">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              summary.keptSec >= targetDurationSec - 2 ? 'bg-[#34D399]' : 'bg-[#FF6844]'
            }`}
            style={{ width: `${Math.min(100, (summary.keptSec / Math.max(1, targetDurationSec)) * 100)}%` }}
          />
        </div>
        <div className="text-xs text-[#9898A3]">
          {summary.trimmed.length > 0
            ? `Pool exceeded ${targetDurationSec}s (${summary.totalPoolSec}s total). After shuffling, ${summary.trimmed.length} card${summary.trimmed.length > 1 ? 's were' : ' was'} automatically dropped to fit.`
            : summary.shortfallSec > 3
              ? `Pool is ${summary.shortfallSec}s shorter than ${targetDurationSec}s — rendering will loop your cards smoothly to match audio.`
              : 'Your shuffled card sequence matches the target video length cleanly.'}
        </div>
      </div>

      {/* Active kept cards grid (inspired directly by screenshot 6) */}
      {summary.kept.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#33333C] bg-[#151518] py-12 text-center">
          <p className="text-sm font-medium text-[#F5F5F7]">No active clip cards selected</p>
          <p className="mt-1 text-xs text-[#9898A3]">Go back to Step 1 to add YouTube links, upload videos, or load the demo pack.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {summary.kept.map((card, idx) => (
            <article
              key={card.id}
              className="group relative overflow-hidden rounded-2xl border-2 border-[#F5F5F7]/85 bg-[#151518] aspect-[9/16] transition-transform duration-150"
            >
              <img
                src={card.thumbnailUrl}
                alt={card.sourceLabel}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />

              {/* Dark scrim for crisp legibility */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/45" />

              {/* Top row: lock + coral sequence badge like screenshot 6 */}
              <div className="absolute inset-x-2 top-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onToggleLock(card.id)}
                  title={card.locked ? 'Unlock card position' : 'Lock card as opening hook'}
                  aria-label={card.locked ? 'Unlock card' : 'Lock card'}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition-colors cursor-pointer ${
                    card.locked
                      ? 'bg-[#FF6844] text-[#0B0B0D]'
                      : 'bg-black/55 text-white/80 hover:bg-black/80'
                  }`}
                >
                  {card.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                </button>

                <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[#FF6844] px-2 font-mono text-xs font-extrabold tabular-nums text-[#0B0B0D] shadow-md">
                  {card.orderIndex}
                </span>
              </div>

              {/* Center play button to preview the real cut MP4 clip */}
              <button
                type="button"
                onClick={() => setPreviewCard(card)}
                aria-label={`Preview ${card.sourceLabel}`}
                className="absolute inset-0 m-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white opacity-90 backdrop-blur-sm transition-transform hover:scale-105 hover:bg-black/75 cursor-pointer"
              >
                <Play className="h-5 w-5 fill-white ml-0.5" />
              </button>

              {/* Bottom bar: duration badge + manual reorder & remove */}
              <div className="absolute inset-x-2 bottom-2 flex items-end justify-between gap-1">
                <span className="rounded-lg bg-black/75 px-2 py-1 font-mono text-[11px] font-bold tabular-nums text-white backdrop-blur-sm">
                  {card.durationSec}s
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveCard(card.id, -1)}
                    aria-label="Move card earlier"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-white/90 hover:bg-black disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === summary.kept.length - 1}
                    onClick={() => onMoveCard(card.id, 1)}
                    aria-label="Move card later"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-white/90 hover:bg-black disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleRemove(card.id)}
                    aria-label="Drop card from mix"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-[#FCA5A5] hover:bg-black cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Auto-trimmed excess cards section */}
      {summary.trimmed.length > 0 && (
        <section className="space-y-3 border-t border-[#26262C] pt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#C8C8D2]">
              Auto-trimmed to fit {targetDurationSec}s
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#9898A3]">
              {summary.trimmed.length} excluded · {summary.trimmedSec}s
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {summary.trimmed.map((card) => (
              <div
                key={card.id}
                className="relative overflow-hidden rounded-xl border border-[#26262C] bg-[#151518] aspect-[9/16] opacity-55 transition-opacity hover:opacity-90"
              >
                <img
                  src={card.thumbnailUrl}
                  alt={card.sourceLabel}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover grayscale"
                />
                <div className="absolute inset-0 bg-black/45" />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-2 text-center">
                  <button
                    type="button"
                    onClick={() => onRestoreCard(card.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#151518]/90 px-2.5 text-[11px] font-semibold text-[#F5F5F7] border border-[#33333C] hover:border-[#FF6844] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3 text-[#FF6844]" />
                    Swap In
                  </button>
                </div>
                <span className="absolute bottom-2 left-2 rounded-md bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white">
                  {card.durationSec}s
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Primary Generate Video CTA inspired directly by screenshot 6 */}
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-[#26262C] bg-[#151518] px-5 text-sm font-semibold text-[#F5F5F7] transition-colors hover:bg-[#1C1C21] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Style
        </button>

        <button
          type="button"
          disabled={summary.kept.length === 0 || isRendering}
          onClick={onGenerateVideo}
          className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#FF6844] px-7 text-sm font-extrabold text-[#0B0B0D] shadow-[0_8px_24px_rgba(255,104,68,0.28)] transition-all hover:bg-[#FF7E5E] disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="h-4 w-4" strokeWidth={2.5} />
          {variationCount > 1 ? `Generate ${variationCount} Videos` : 'Generate Video'}
        </button>
      </div>

      {/* Individual clip video preview modal */}
      {previewCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewCard(null)}
        >
          <div
            className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-[#26262C] bg-[#121215]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#26262C] px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[#F5F5F7]">
                  {previewCard.sourceLabel}
                </div>
                <div className="font-mono text-xs tabular-nums text-[#9898A3]">
                  Card #{previewCard.orderIndex} · {previewCard.durationSec}s
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewCard(null)}
                aria-label="Close preview"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#1C1C21] text-[#D2D2DB] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <video
              src={previewCard.videoUrl}
              controls
              autoPlay
              loop
              playsInline
              className="aspect-[9/16] max-h-[68vh] w-full bg-black object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
