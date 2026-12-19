import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Film,
  Link2,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { STUDIO_BANNER_IMAGE } from '../../shared/catalog.ts';
import type { ClipCard, SourceItem } from '../../shared/types.ts';

interface StepFootageProps {
  youtubeInput: string;
  splitMinSec: number;
  splitMaxSec: number;
  sources: SourceItem[];
  cards: ClipCard[];
  isBusy: boolean;
  onChangeYoutubeInput: (val: string) => void;
  onChangeSplitRange: (minSec: number, maxSec: number) => void;
  onFetchYoutubeUrls: () => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onLoadDemoPack: () => void;
  onRemoveSource: (sourceId: string) => void;
  onNext: () => void;
}

export function StepFootage({
  youtubeInput,
  splitMinSec,
  splitMaxSec,
  sources,
  cards,
  isBusy,
  onChangeYoutubeInput,
  onChangeSplitRange,
  onFetchYoutubeUrls,
  onUploadFiles,
  onLoadDemoPack,
  onRemoveSource,
  onNext,
}: StepFootageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const activeCardsCount = cards.filter((c) => !c.removed).length;
  const totalPoolSec = Math.round(
    cards.filter((c) => !c.removed).reduce((sum, c) => sum + c.durationSec, 0) * 10
  ) / 10;

  const urlCount = youtubeInput
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean).length;

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-6 animate-studio-in">
      {/* Editorial studio banner inspired by screenshot 1 */}
      <div className="relative flex items-center overflow-hidden rounded-2xl border border-[#26262C] bg-[#151518]">
        <div className="relative h-24 w-32 shrink-0 overflow-hidden sm:h-24 sm:w-44">
          <img
            src={STUDIO_BANNER_IMAGE}
            alt="Vertical video remix studio preview"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#151518]/40 to-[#151518]" />
        </div>
        <div className="min-w-0 flex-1 py-4 pr-5 pl-2">
          <h1 className="font-display text-lg font-bold tracking-tight text-[#F5F5F7] sm:text-xl">
            Turn Shorts Into Fresh Remixes
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#9898A3] sm:text-sm">
            Paste multiple YouTube Shorts links or drop MP4 clips. Every video is automatically split into {splitMinSec}–{splitMaxSec}s cards ready to shuffle.
          </p>
        </div>
      </div>

      {/* YouTube Shorts URL box */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <label
            htmlFor="youtube-urls"
            className="font-display text-sm font-semibold text-[#F5F5F7] sm:text-base"
          >
            YouTube Shorts links
          </label>
          <span className="font-mono text-xs tabular-nums text-[#9898A3]">
            {urlCount} {urlCount === 1 ? 'link' : 'links'}
          </span>
        </div>

        <textarea
          id="youtube-urls"
          value={youtubeInput}
          onChange={(e) => onChangeYoutubeInput(e.target.value)}
          rows={4}
          placeholder={'Paste one YouTube Shorts link per line...\nhttps://www.youtube.com/shorts/...\nhttps://youtu.be/...'}
          className="w-full resize-none rounded-2xl border border-[#26262C] bg-[#151518] px-4 py-3.5 text-sm leading-relaxed text-[#F5F5F7] placeholder:text-[#6E6E79] transition-colors focus:border-[#FF6844] focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isBusy || urlCount === 0}
            onClick={onFetchYoutubeUrls}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1C1C21] px-4 text-sm font-semibold text-[#F5F5F7] border border-[#2E2E36] transition-colors hover:border-[#FF6844]/60 hover:bg-[#232329] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isBusy ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#FF6844]" />
            ) : (
              <Link2 className="h-4 w-4 text-[#FF6844]" />
            )}
            Fetch &amp; Split Links
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={onLoadDemoPack}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FF6844]/12 px-4 text-sm font-semibold text-[#FF8C6E] border border-[#FF6844]/30 transition-colors hover:bg-[#FF6844]/20 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            Load Demo Pack (9 Cards)
          </button>
        </div>
      </section>

      {/* Drag & drop local video upload fallback */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-sm font-semibold text-[#F5F5F7] sm:text-base">
            Or upload local video clips
          </h2>
          <span className="text-xs text-[#9898A3]">MP4 · MOV · WebM</span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm,.mkv"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          disabled={isBusy}
          className={`flex min-h-[124px] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-6 py-6 text-center transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
            isDragging
              ? 'border-[#FF6844] bg-[#FF6844]/10'
              : 'border-[#33333C] bg-[#151518] hover:border-[#FF6844]/60 hover:bg-[#19191E]'
          }`}
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#1C1C21] text-[#FF6844]">
            <Upload className="h-5 w-5" />
          </span>
          <div className="text-sm font-semibold text-[#F5F5F7]">
            Drop video files here or click to browse
          </div>
          <div className="text-xs text-[#9898A3]">
            Works 100% reliably whenever YouTube restricts automated cloud downloads
          </div>
        </button>
      </section>

      {/* Auto-split card length control (3s to 8s) */}
      <section className="rounded-2xl border border-[#26262C] bg-[#151518] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F5F5F7]">
              Auto-split card length
            </h3>
            <p className="mt-0.5 text-xs text-[#9898A3]">
              Videos are sliced randomly within this range to keep pacing dynamic.
            </p>
          </div>
          <span className="font-mono text-sm font-semibold tabular-nums text-[#FF6844]">
            {splitMinSec}s – {splitMaxSec}s
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#9898A3]">
              <span>Minimum card</span>
              <span className="font-mono tabular-nums text-[#F5F5F7]">{splitMinSec}s</span>
            </div>
            <input
              type="range"
              min={3}
              max={8}
              step={1}
              value={splitMinSec}
              onChange={(e) => {
                const nextMin = Number(e.target.value);
                onChangeSplitRange(nextMin, Math.max(nextMin, splitMaxSec));
              }}
              className="studio-slider"
              style={{
                background: `linear-gradient(to right, #FF6844 0%, #FF6844 ${((splitMinSec - 3) / 5) * 100}%, #26262C ${((splitMinSec - 3) / 5) * 100}%, #26262C 100%)`,
              }}
            />
          </label>

          <label className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#9898A3]">
              <span>Maximum card</span>
              <span className="font-mono tabular-nums text-[#F5F5F7]">{splitMaxSec}s</span>
            </div>
            <input
              type="range"
              min={3}
              max={8}
              step={1}
              value={splitMaxSec}
              onChange={(e) => {
                const nextMax = Number(e.target.value);
                onChangeSplitRange(Math.min(splitMinSec, nextMax), nextMax);
              }}
              className="studio-slider"
              style={{
                background: `linear-gradient(to right, #FF6844 0%, #FF6844 ${((splitMaxSec - 3) / 5) * 100}%, #26262C ${((splitMaxSec - 3) / 5) * 100}%, #26262C 100%)`,
              }}
            />
          </label>
        </div>
      </section>

      {/* Source ingestion status list */}
      {sources.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#9898A3]">
            <span className="font-semibold text-[#F5F5F7]">Added sources</span>
            <span className="font-mono tabular-nums">
              {activeCardsCount} cards · {totalPoolSec}s pool
            </span>
          </div>

          <div className="divide-y divide-[#26262C] overflow-hidden rounded-2xl border border-[#26262C] bg-[#151518]">
            {sources.map((src) => (
              <div key={src.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    {src.status === 'ready' && <CheckCircle2 className="h-4 w-4 text-[#34D399]" />}
                    {(src.status === 'downloading' || src.status === 'splitting' || src.status === 'queued') && (
                      <Loader2 className="h-4 w-4 animate-spin text-[#FF6844]" />
                    )}
                    {src.status === 'error' && <AlertCircle className="h-4 w-4 text-[#F87171]" />}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[#F5F5F7]">{src.label}</div>
                    <div className="mt-0.5 text-xs text-[#9898A3]">
                      {src.status === 'ready' && (
                        <span className="font-mono tabular-nums">
                          {src.clipCount || 0} cards · {src.durationSec || 0}s total · {src.type}
                        </span>
                      )}
                      {src.status === 'downloading' && (src.progressLabel || 'Fetching video from YouTube...')}
                      {src.status === 'splitting' && (src.progressLabel || `Splitting into ${splitMinSec}–${splitMaxSec}s cards...`)}
                      {src.status === 'queued' && 'Queued'}
                      {src.status === 'error' && (
                        <span className="text-[#FCA5A5]">{src.error}</span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveSource(src.id)}
                  aria-label={`Remove ${src.label}`}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6E6E79] transition-colors hover:bg-[#232329] hover:text-[#F87171] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Primary Step Action */}
      <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-[#9898A3]">
          <Film className="h-4 w-4 text-[#FF6844]" />
          <span className="font-mono tabular-nums">
            {activeCardsCount > 0
              ? `${activeCardsCount} cards ready (${totalPoolSec}s total)`
              : 'Add at least 1 source or load the demo pack'}
          </span>
        </div>

        <button
          type="button"
          onClick={onNext}
          disabled={activeCardsCount === 0 || isBusy}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#FF6844] px-6 text-sm font-bold text-[#0B0B0D] transition-colors hover:bg-[#FF7E5E] disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto cursor-pointer whitespace-nowrap shrink-0"
        >
          Next: Script &amp; Length
          <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
