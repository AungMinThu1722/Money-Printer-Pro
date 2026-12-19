import { ArrowLeft, ArrowRight, BookOpen, Globe, Lightbulb } from 'lucide-react';
import { estimateScriptDurationSec, formatSeconds, SCRIPT_TEMPLATES } from '../../shared/catalog.ts';
import type { ClipCard } from '../../shared/types.ts';
import { summarizeTimeline } from '../lib/timeline.ts';

interface StepScriptProps {
  projectTitle: string;
  scriptText: string;
  targetDurationSec: number;
  voiceRate: number;
  cards: ClipCard[];
  onChangeTitle: (val: string) => void;
  onChangeScript: (val: string) => void;
  onChangeTargetDuration: (sec: number) => void;
  onBack: () => void;
  onNext: () => void;
}

const DURATION_PRESETS = [15, 30, 60, 90];

export function StepScript({
  projectTitle,
  scriptText,
  targetDurationSec,
  voiceRate,
  cards,
  onChangeTitle,
  onChangeScript,
  onChangeTargetDuration,
  onBack,
  onNext,
}: StepScriptProps) {
  const wordsCount = scriptText.trim() ? scriptText.trim().split(/\s+/).length : 0;
  const estVoiceSec = estimateScriptDurationSec(scriptText, voiceRate);
  const summary = summarizeTimeline(cards, targetDurationSec);

  const sliderPct = ((targetDurationSec - 15) / (120 - 15)) * 100;

  return (
    <div className="space-y-6 animate-studio-in">
      {/* Project title */}
      <section className="space-y-2">
        <label htmlFor="project-title" className="text-xs font-medium text-[#9898A3]">
          Project title
        </label>
        <input
          id="project-title"
          type="text"
          value={projectTitle}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder="Untitled Short Remix"
          maxLength={64}
          className="h-11 w-full rounded-xl border border-[#26262C] bg-[#151518] px-4 text-sm font-medium text-[#F5F5F7] placeholder:text-[#6E6E79] focus:border-[#FF6844] focus:outline-none"
        />
      </section>

      {/* Script Box inspired by screenshot 1 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="narration-script" className="font-display text-base font-bold text-[#F5F5F7]">
            Paste your narration script
          </label>
          <span className="font-mono text-xs tabular-nums text-[#9898A3]">
            {wordsCount} words · {scriptText.length}/2000
          </span>
        </div>

        <textarea
          id="narration-script"
          value={scriptText}
          onChange={(e) => onChangeScript(e.target.value.slice(0, 2000))}
          rows={7}
          placeholder="Write or paste the script Edge TTS will speak over your remixed cards (English, Burmese, Thai, Spanish, Japanese, and more)..."
          className="w-full resize-y rounded-2xl border border-[#26262C] bg-[#151518] px-4 py-4 text-sm leading-relaxed text-[#F5F5F7] placeholder:text-[#6E6E79] transition-colors focus:border-[#FF6844] focus:outline-none"
        />

        {/* Interactive starter template buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {SCRIPT_TEMPLATES.map((tpl, idx) => {
            const Icon = idx === 0 ? Globe : idx === 1 ? BookOpen : Lightbulb;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  onChangeScript(tpl.text);
                  onChangeTargetDuration(tpl.durationSec);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#26262C] bg-[#151518] px-3 text-xs font-medium text-[#D2D2DB] transition-colors hover:border-[#FF6844]/60 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <Icon className="h-3.5 w-3.5 text-[#FF6844]" />
                {tpl.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Target Video Duration selector with coral slider & auto-trim preview */}
      <section className="rounded-2xl border border-[#26262C] bg-[#151518] p-5 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#F5F5F7]">
              Target video length
            </h2>
            <p className="mt-0.5 text-xs text-[#9898A3]">
              If your total clip cards exceed this length, extra cards are auto-removed after shuffling.
            </p>
          </div>
          <span className="font-mono text-lg font-bold tabular-nums text-[#FF6844] shrink-0">
            {targetDurationSec} sec
          </span>
        </div>

        {/* Quick duration presets */}
        <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#0F0F12] p-1 border border-[#232329]">
          {DURATION_PRESETS.map((sec) => {
            const active = targetDurationSec === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => onChangeTargetDuration(sec)}
                className={`h-10 rounded-lg font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#FF6844] text-[#0B0B0D]'
                    : 'text-[#9898A3] hover:text-[#F5F5F7] hover:bg-[#1A1A20]'
                }`}
              >
                {sec === 60 ? '1 min' : `${sec}s`}
              </button>
            );
          })}
        </div>

        {/* Smooth coral slider */}
        <input
          type="range"
          min={15}
          max={120}
          step={5}
          value={targetDurationSec}
          onChange={(e) => onChangeTargetDuration(Number(e.target.value))}
          className="studio-slider"
          aria-label="Target video length in seconds"
          style={{
            background: `linear-gradient(to right, #FF6844 0%, #FF6844 ${sliderPct}%, #26262C ${sliderPct}%, #26262C 100%)`,
          }}
        />

        {/* Clean inline timing summary */}
        <div className="grid grid-cols-3 gap-3 border-t border-[#26262C] pt-4 text-left">
          <div>
            <div className="text-xs text-[#9898A3]">Est. voiceover</div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F5F5F7]">
              ~{formatSeconds(estVoiceSec)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9898A3]">Clip pool</div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F5F5F7]">
              {summary.totalPoolSec}s
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9898A3]">Auto-trim</div>
            <div
              className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                summary.trimmed.length > 0 ? 'text-[#FF8C6E]' : 'text-[#34D399]'
              }`}
            >
              {summary.trimmed.length > 0
                ? `${summary.trimmed.length} card${summary.trimmed.length > 1 ? 's' : ''} out`
                : 'All fit'}
            </div>
          </div>
        </div>
      </section>

      {/* Navigation buttons */}
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-[#26262C] bg-[#151518] px-5 text-sm font-semibold text-[#F5F5F7] transition-colors hover:bg-[#1C1C21] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Footage
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!scriptText.trim()}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#FF6844] px-6 text-sm font-bold text-[#0B0B0D] transition-colors hover:bg-[#FF7E5E] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer whitespace-nowrap"
        >
          Next: Voice &amp; Style
          <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
