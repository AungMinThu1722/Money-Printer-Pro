import { useRef, useState } from 'react';
import { Check, Loader2, Play, Search, StopCircle } from 'lucide-react';
import type { VoiceOption } from '../../shared/types.ts';

interface VoicesViewProps {
  voices: VoiceOption[];
  selectedVoiceId: string;
  onUseVoice: (voiceId: string) => void;
}

export function VoicesView({ voices, selectedVoiceId, onUseVoice }: VoicesViewProps) {
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('All');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const languages = ['All', ...Array.from(new Set(voices.map((v) => v.language))).slice(0, 18)];

  const filtered = voices.filter((v) => {
    const matchLang = language === 'All' || v.language === language;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      v.name.toLowerCase().includes(q) ||
      v.language.toLowerCase().includes(q) ||
      v.styleHint.toLowerCase().includes(q) ||
      v.shortName.toLowerCase().includes(q);
    return matchLang && matchQ;
  });

  const handlePreview = async (voice: VoiceOption) => {
    if (playingId === voice.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    setError(null);
    setLoadingId(voice.id);
    try {
      const res = await fetch('/api/tts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voiceId: voice.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Preview unavailable');
      const audio = new Audio(data.audioUrl);
      audioRef.current = audio;
      setPlayingId(voice.id);
      audio.onended = () => setPlayingId(null);
      await audio.play();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview unavailable');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-studio-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F5F7]">
            Edge TTS Voice Library
          </h1>
          <p className="mt-1 text-sm text-[#9898A3]">
            Browse and preview {voices.length} multilingual neural voices—English, Burmese, Thai, Japanese, Spanish, and more.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E79]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search voice or language..."
            className="h-11 w-full rounded-xl border border-[#26262C] bg-[#151518] pl-10 pr-4 text-sm text-[#F5F5F7] placeholder:text-[#6E6E79] focus:border-[#FF6844] focus:outline-none"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {languages.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLanguage(lang)}
              className={`h-8 rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                language === lang
                  ? 'bg-[#FF6844] text-[#0B0B0D] font-semibold'
                  : 'bg-[#151518] border border-[#26262C] text-[#9898A3] hover:text-white'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-3 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.slice(0, 60).map((voice) => {
          const isSelected = voice.id === selectedVoiceId;
          return (
            <article
              key={voice.id}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-4 transition-colors ${
                isSelected
                  ? 'border-[#FF6844]/60 bg-[#FF6844]/8'
                  : 'border-[#26262C] bg-[#151518] hover:border-[#34343D]'
              }`}
            >
              <button
                type="button"
                onClick={() => handlePreview(voice)}
                aria-label={`Preview ${voice.name}`}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#2E2E36] bg-[#1C1C21] text-[#FF6844] hover:bg-[#25252D] cursor-pointer"
              >
                {loadingId === voice.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : playingId === voice.id ? (
                  <StopCircle className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 fill-[#FF6844]" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <div className="truncate font-display text-sm font-bold text-[#F5F5F7]">
                  {voice.name}
                </div>
                <div className="truncate text-xs text-[#9898A3]">
                  {voice.language} · {voice.gender}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onUseVoice(voice.id)}
                className={`inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-semibold cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-[#FF6844] text-[#0B0B0D]'
                    : 'bg-[#1C1C21] text-[#F5F5F7] hover:bg-[#26262F]'
                }`}
              >
                {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                {isSelected ? 'Active' : 'Use'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
