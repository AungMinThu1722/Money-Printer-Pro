import { AlertCircle, ArrowLeft, Check, Download, RotateCcw, Shuffle } from 'lucide-react';
import type { AspectRatio, RenderJob } from '../../shared/types.ts';

interface RenderProgressViewProps {
  job: RenderJob;
  aspectRatio: AspectRatio;
  onBackToEditor: () => void;
  onRemixAndRender: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function RenderProgressView({
  job,
  aspectRatio,
  onBackToEditor,
  onRemixAndRender,
}: RenderProgressViewProps) {
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(100, job.progressPct)) / 100);

  const isDone = job.status === 'completed';
  const isFailed = job.status === 'failed';

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-4 animate-studio-in">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToEditor}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#26262C] bg-[#151518] px-3.5 text-xs font-semibold text-[#F5F5F7] hover:bg-[#1C1C21] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Editor
        </button>

        <span className="font-mono text-xs tabular-nums text-[#9898A3]">
          {isDone ? 'Completed' : isFailed ? 'Error' : 'Rendering'}
        </span>
      </div>

      {/* Radial coral progress ring inspired directly by screenshot 2 */}
      {!isDone && (
        <div className="flex flex-col items-center space-y-6">
          <div className="relative flex h-44 w-44 items-center justify-center rounded-full bg-[#121215] shadow-[0_0_50px_rgba(255,104,68,0.14)]">
            <svg className="h-44 w-44 -rotate-90" viewBox="0 0 160 160">
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#23232A"
                strokeWidth="7"
              />
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={isFailed ? '#F87171' : '#FF6844'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display text-3xl font-extrabold tabular-nums text-[#F5F5F7]">
                {job.progressPct}%
              </span>
              {!isFailed && (
                <span className="mt-0.5 font-mono text-xs tabular-nums text-[#9898A3]">
                  ~{job.etaSec}s
                </span>
              )}
            </div>
          </div>

          <h1 className="font-display text-center text-2xl font-extrabold tracking-tight text-[#F5F5F7] sm:text-3xl">
            {isFailed ? (
              'Render stopped'
            ) : (
              <>
                Crafting your <span className="text-[#FF6844]">short</span> video...
              </>
            )}
          </h1>
        </div>
      )}

      {/* Completed headline */}
      {isDone && (
        <div className="text-center space-y-2">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#34D399]/15 text-[#34D399]">
            <Check className="h-6 w-6" strokeWidth={3} />
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#F5F5F7] sm:text-3xl">
            Your <span className="text-[#FF6844]">remix</span> is ready
          </h1>
          <p className="text-sm text-[#9898A3]">
            {job.outputs.length} MP4 {job.outputs.length === 1 ? 'file' : 'files'} rendered with Edge TTS narration, audio mix, and subtitles.
          </p>
        </div>
      )}

      {/* Error banner */}
      {isFailed && job.error && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#F87171]/35 bg-[#F87171]/10 p-4 text-sm text-[#FECACA]">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F87171]" />
          <div className="space-y-1">
            <div className="font-semibold text-[#F87171]">Could not complete video render</div>
            <p className="text-xs leading-relaxed text-[#FCA5A5]">{job.error}</p>
          </div>
        </div>
      )}

      {/* Step checklist card matching screenshot 2 */}
      <div className="rounded-3xl border border-[#26262C] bg-[#151518] p-5 space-y-4">
        {job.steps.map((step) => (
          <div key={step.id} className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                {step.state === 'done' && (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#34D399] text-[#0B0B0D]">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                )}
                {step.state === 'active' && (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FF6844] animate-pulse" />
                  </span>
                )}
                {step.state === 'error' && (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F87171] text-[#0B0B0D]">
                    <AlertCircle className="h-4 w-4" strokeWidth={2.5} />
                  </span>
                )}
                {step.state === 'pending' && (
                  <span className="inline-flex h-7 w-7 shrink-0 rounded-full border border-[#32323A]" />
                )}

                <span
                  className={`truncate text-sm font-medium ${
                    step.state === 'done' || step.state === 'active'
                      ? 'text-[#F5F5F7]'
                      : step.state === 'error'
                        ? 'text-[#FCA5A5]'
                        : 'text-[#6E6E79]'
                  }`}
                >
                  {step.label}
                </span>
              </div>

              {step.detail && (
                <span className="font-mono text-xs tabular-nums text-[#9898A3] shrink-0">
                  {step.detail}
                </span>
              )}
            </div>

            {step.state === 'active' && (
              <div className="ml-10 h-1 overflow-hidden rounded-full bg-[#26262C]">
                <div className="h-full w-1/3 rounded-full bg-[#FF6844] transition-all duration-300" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Rendered Video Output Gallery */}
      {isDone && job.outputs.length > 0 && (
        <div className="space-y-4">
          <div
            className={`grid gap-4 ${
              job.outputs.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 max-w-sm mx-auto'
            }`}
          >
            {job.outputs.map((out) => (
              <article
                key={out.fileName}
                className="overflow-hidden rounded-2xl border border-[#26262C] bg-[#151518]"
              >
                <video
                  src={out.videoUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className={`w-full bg-black object-contain ${
                    aspectRatio === '16:9'
                      ? 'aspect-video'
                      : aspectRatio === '1:1'
                        ? 'aspect-square'
                        : 'aspect-[9/16] max-h-[420px]'
                  }`}
                />
                <div className="p-4 space-y-3">
                  <div>
                    <h2 className="truncate font-display text-sm font-bold text-[#F5F5F7]">
                      {out.title}
                    </h2>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-[#9898A3]">
                      {out.durationSec}s · {out.usedCardCount} cards · {formatFileSize(out.sizeBytes)}
                    </p>
                  </div>

                  <a
                    href={out.downloadUrl}
                    download={out.fileName}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FF6844] px-4 text-sm font-bold text-[#0B0B0D] transition-colors hover:bg-[#FF7E5E]"
                  >
                    <Download className="h-4 w-4" strokeWidth={2.5} />
                    Download MP4
                  </a>
                </div>
              </article>
            ))}
          </div>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={onRemixAndRender}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-[#FF6844]/40 bg-[#FF6844]/12 px-6 text-sm font-bold text-[#FF8C6E] hover:bg-[#FF6844]/20 cursor-pointer"
            >
              <Shuffle className="h-4 w-4" />
              Re-Mix &amp; Render Again
            </button>
          </div>
        </div>
      )}

      {isFailed && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onRemixAndRender}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#FF6844] px-6 text-sm font-bold text-[#0B0B0D] hover:bg-[#FF7E5E] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Retry Render
          </button>
        </div>
      )}
    </div>
  );
}
