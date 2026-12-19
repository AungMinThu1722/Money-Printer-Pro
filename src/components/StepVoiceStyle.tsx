import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Music,
  Play,
  RectangleHorizontal,
  RectangleVertical,
  Search,
  Square,
  StopCircle,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { BUILTIN_MUSIC_TRACKS } from '../../shared/catalog.ts';
import type {
  AspectRatio,
  SubtitleConfig,
  SubtitlePosition,
  SubtitleStyle,
  VideoQuality,
  VoiceOption,
} from '../../shared/types.ts';

interface StepVoiceStyleProps {
  voices: VoiceOption[];
  voiceId: string;
  voiceRate: number;
  voicePitch: number;
  voiceVolume: number;
  musicTrackId: string;
  musicVolume: number;
  customMusicName?: string;
  variationCount: 1 | 2 | 3 | 4;
  quality: VideoQuality;
  aspectRatio: AspectRatio;
  subtitleConfig: SubtitleConfig;
  scriptText: string;
  onChangeVoiceId: (id: string) => void;
  onChangeVoiceRate: (val: number) => void;
  onChangeVoicePitch: (val: number) => void;
  onChangeVoiceVolume: (val: number) => void;
  onChangeMusicTrackId: (id: string) => void;
  onChangeMusicVolume: (val: number) => void;
  onUploadMusic: (file: File) => void;
  onChangeVariationCount: (count: 1 | 2 | 3 | 4) => void;
  onChangeQuality: (q: VideoQuality) => void;
  onChangeAspectRatio: (ar: AspectRatio) => void;
  onChangeSubtitleConfig: (cfg: SubtitleConfig) => void;
  onBack: () => void;
  onNext: () => void;
}

const ACCENT_SWATCHES = ['#FF6844', '#FACC15', '#34D399', '#38BDF8', '#FFFFFF'];

export function StepVoiceStyle({
  voices,
  voiceId,
  voiceRate,
  voicePitch,
  voiceVolume,
  musicTrackId,
  musicVolume,
  customMusicName,
  variationCount,
  quality,
  aspectRatio,
  subtitleConfig,
  scriptText,
  onChangeVoiceId,
  onChangeVoiceRate,
  onChangeVoicePitch,
  onChangeVoiceVolume,
  onChangeMusicTrackId,
  onChangeMusicVolume,
  onUploadMusic,
  onChangeVariationCount,
  onChangeQuality,
  onChangeAspectRatio,
  onChangeSubtitleConfig,
  onBack,
  onNext,
}: StepVoiceStyleProps) {
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceQuery, setVoiceQuery] = useState('');
  const [langFilter, setLangFilter] = useState('All');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [subtitleOpen, setSubtitleOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [previewPlayingId, setPreviewPlayingId] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);

  const selectedVoice = voices.find((v) => v.id === voiceId) || voices[0];
  const selectedTrack =
    musicTrackId === 'custom'
      ? { id: 'custom', title: customMusicName || 'Custom audio track', mood: 'Uploaded track' }
      : BUILTIN_MUSIC_TRACKS.find((t) => t.id === musicTrackId) || BUILTIN_MUSIC_TRACKS[0];

  const languages = ['All', ...Array.from(new Set(voices.map((v) => v.language))).slice(0, 14)];

  const filteredVoices = voices.filter((v) => {
    const matchesLang = langFilter === 'All' || v.language === langFilter;
    const q = voiceQuery.trim().toLowerCase();
    const matchesQ =
      !q ||
      v.name.toLowerCase().includes(q) ||
      v.language.toLowerCase().includes(q) ||
      v.shortName.toLowerCase().includes(q) ||
      v.styleHint.toLowerCase().includes(q);
    return matchesLang && matchesQ;
  });

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPreviewPlayingId(null);
  };

  const handlePreviewVoice = async (targetVoiceId: string) => {
    if (previewPlayingId === targetVoiceId) {
      stopAudio();
      return;
    }
    stopAudio();
    setPreviewError(null);
    setPreviewLoadingId(targetVoiceId);

    try {
      const res = await fetch('/api/tts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceId: targetVoiceId,
          rate: voiceRate,
          pitch: voicePitch,
          text: targetVoiceId === voiceId ? scriptText.slice(0, 140) : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Preview unavailable');

      const audio = new Audio(data.audioUrl);
      audioRef.current = audio;
      setPreviewPlayingId(targetVoiceId);
      audio.onended = () => setPreviewPlayingId(null);
      audio.onerror = () => setPreviewPlayingId(null);
      await audio.play();
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Could not play preview');
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const handlePreviewMusic = async (trackId: string) => {
    const key = `music:${trackId}`;
    if (previewPlayingId === key) {
      stopAudio();
      return;
    }
    if (trackId === 'none' || trackId === 'custom') return;
    stopAudio();
    setPreviewLoadingId(key);
    try {
      const audio = new Audio(`/api/music/preview/${trackId}`);
      audio.volume = Math.max(0.15, Math.min(0.8, musicVolume / 100));
      audioRef.current = audio;
      setPreviewPlayingId(key);
      audio.onended = () => setPreviewPlayingId(null);
      await audio.play();
    } catch {
      setPreviewError('Could not preview music track.');
    } finally {
      setPreviewLoadingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-studio-in">
      {/* Voice section inspired by screenshot 4 */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#F5F5F7]">Voice (Edge TTS)</h2>

        <div className="flex items-center gap-3 rounded-2xl border border-[#26262C] bg-[#151518] p-3.5 transition-colors hover:border-[#34343D]">
          <button
            type="button"
            onClick={() => selectedVoice && handlePreviewVoice(selectedVoice.id)}
            aria-label="Preview selected voice"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#2E2E36] bg-[#1C1C21] text-[#FF6844] transition-colors hover:bg-[#25252C] cursor-pointer"
          >
            {previewLoadingId === selectedVoice?.id ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : previewPlayingId === selectedVoice?.id ? (
              <StopCircle className="h-5 w-5" />
            ) : (
              <Play className="h-5 w-5 fill-[#FF6844]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setVoiceModalOpen(true)}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-[#F5F5F7]">
                {selectedVoice?.name || 'Select Voice'} ({selectedVoice?.gender || 'Neural'})
              </span>
              <span className="text-[11px] font-medium text-[#34D399]">Free Neural</span>
            </div>
            <div className="mt-0.5 truncate text-xs text-[#9898A3]">
              {selectedVoice?.language} · {selectedVoice?.styleHint}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setVoiceModalOpen(true)}
            className="inline-flex h-9 items-center rounded-xl border border-[#2E2E36] bg-[#1C1C21] px-3 text-xs font-semibold text-[#F5F5F7] transition-colors hover:border-[#FF6844]/60 cursor-pointer whitespace-nowrap shrink-0"
          >
            Change
          </button>
        </div>

        {previewError && (
          <p className="text-xs text-[#FCA5A5]">{previewError}</p>
        )}
      </section>

      {/* Style section inspired directly by screenshots 4 & 5 */}
      <section className="space-y-5">
        <h2 className="font-display text-lg font-bold text-[#F5F5F7]">Style</h2>

        {/* Number of videos (batch variations 1-4) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#D2D2DB]">Number of videos</span>
            <span className="text-xs text-[#9898A3]">
              {variationCount > 1 ? `${variationCount} unique card shuffles` : 'Single video'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[#26262C] bg-[#151518] p-1">
            {([1, 2, 3, 4] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onChangeVariationCount(n)}
                className={`h-11 rounded-xl font-mono text-sm font-bold tabular-nums transition-colors cursor-pointer ${
                  variationCount === n
                    ? 'bg-[#FF6844] text-[#0B0B0D]'
                    : 'text-[#C8C8D2] hover:bg-[#1C1C21] hover:text-white'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Video Quality */}
        <div className="space-y-2">
          <span className="text-sm font-medium text-[#D2D2DB]">Video quality</span>
          <div className="grid grid-cols-2 gap-1 rounded-2xl border border-[#26262C] bg-[#151518] p-1">
            {(['720p', '1080p'] as VideoQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onChangeQuality(q)}
                className={`h-11 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                  quality === q
                    ? 'bg-[#FF6844] text-[#0B0B0D]'
                    : 'text-[#C8C8D2] hover:bg-[#1C1C21] hover:text-white'
                }`}
              >
                {q === '720p' ? '720p HD' : '1080p Full HD'}
              </button>
            ))}
          </div>
        </div>

        {/* Aspect Ratio */}
        <div className="space-y-2">
          <span className="text-sm font-medium text-[#D2D2DB]">Video Aspect Ratio</span>
          <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[#26262C] bg-[#151518] p-1">
            {(
              [
                { id: '9:16', label: '9:16', Icon: RectangleVertical },
                { id: '16:9', label: '16:9', Icon: RectangleHorizontal },
                { id: '1:1', label: '1:1', Icon: Square },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeAspectRatio(id)}
                className={`flex h-16 flex-col items-center justify-center gap-1 rounded-xl text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer ${
                  aspectRatio === id
                    ? 'bg-[#FF6844] text-[#0B0B0D]'
                    : 'text-[#C8C8D2] hover:bg-[#1C1C21] hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={2} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Music Track Mixer row */}
        <div className="rounded-2xl border border-[#26262C] bg-[#151518] overflow-hidden">
          <button
            type="button"
            onClick={() => setMusicOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-[#19191E] cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Music className="h-4 w-4 text-[#FF6844] shrink-0" />
              <span className="text-sm font-semibold text-[#F5F5F7]">Music</span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate text-sm text-[#C8C8D2]">{selectedTrack.title}</span>
              {musicOpen ? (
                <ChevronUp className="h-4 w-4 text-[#9898A3] shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#9898A3] shrink-0" />
              )}
            </div>
          </button>

          {musicOpen && (
            <div className="border-t border-[#26262C] p-4 space-y-4">
              <div className="space-y-1.5">
                {BUILTIN_MUSIC_TRACKS.map((track) => {
                  const active = musicTrackId === track.id;
                  const previewKey = `music:${track.id}`;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                        active ? 'bg-[#FF6844]/12 border border-[#FF6844]/40' : 'border border-transparent hover:bg-[#1C1C21]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onChangeMusicTrackId(track.id)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="text-sm font-medium text-[#F5F5F7]">{track.title}</div>
                        <div className="text-xs text-[#9898A3]">
                          {track.mood}
                          {track.bpm > 0 ? ` · ${track.bpm} BPM` : ''}
                        </div>
                      </button>

                      {track.id !== 'none' && (
                        <button
                          type="button"
                          onClick={() => handlePreviewMusic(track.id)}
                          aria-label={`Preview ${track.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#1C1C21] text-[#FF6844] hover:bg-[#26262F] cursor-pointer shrink-0"
                        >
                          {previewLoadingId === previewKey ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : previewPlayingId === previewKey ? (
                            <StopCircle className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5 fill-[#FF6844]" />
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#26262C] pt-3">
                <input
                  ref={musicInputRef}
                  type="file"
                  accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg,.mp3,.wav,.m4a,.ogg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadMusic(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => musicInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#2E2E36] bg-[#1C1C21] px-3 text-xs font-semibold text-[#F5F5F7] hover:border-[#FF6844]/60 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-[#FF6844]" />
                  Upload MP3 / WAV
                </button>
                {customMusicName && (
                  <span className="truncate text-xs text-[#9898A3]">Loaded: {customMusicName}</span>
                )}
              </div>

              {musicTrackId !== 'none' && (
                <label className="block space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs text-[#9898A3]">
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 className="h-3.5 w-3.5" />
                      Background music level
                    </span>
                    <span className="font-mono tabular-nums text-[#F5F5F7]">{musicVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={musicVolume}
                    onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
                    className="studio-slider"
                    style={{
                      background: `linear-gradient(to right, #FF6844 0%, #FF6844 ${musicVolume}%, #26262C ${musicVolume}%, #26262C 100%)`,
                    }}
                  />
                </label>
              )}
            </div>
          )}
        </div>

        {/* Advanced Voice Rate / Pitch / Volume */}
        <div className="rounded-2xl border border-[#26262C] bg-[#151518] overflow-hidden">
          <button
            type="button"
            onClick={() => setAdvancedOpen((o) => !o)}
            className="flex w-full items-center justify-between px-4 py-4 text-left transition-colors hover:bg-[#19191E] cursor-pointer"
          >
            <span className="text-sm font-semibold text-[#D2D2DB]">Advanced voice tuning</span>
            {advancedOpen ? (
              <ChevronUp className="h-4 w-4 text-[#9898A3]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#9898A3]" />
            )}
          </button>

          {advancedOpen && (
            <div className="space-y-4 border-t border-[#26262C] p-4">
              <label className="block space-y-2">
                <div className="flex justify-between text-xs text-[#9898A3]">
                  <span>Speaking rate</span>
                  <span className="font-mono tabular-nums text-[#F5F5F7]">
                    {voiceRate >= 0 ? `+${voiceRate}%` : `${voiceRate}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={40}
                  step={5}
                  value={voiceRate}
                  onChange={(e) => onChangeVoiceRate(Number(e.target.value))}
                  className="studio-slider"
                  style={{
                    background: `linear-gradient(to right, #FF6844 0%, #FF6844 ${((voiceRate + 30) / 70) * 100}%, #26262C ${((voiceRate + 30) / 70) * 100}%, #26262C 100%)`,
                  }}
                />
              </label>

              <label className="block space-y-2">
                <div className="flex justify-between text-xs text-[#9898A3]">
                  <span>Voice pitch</span>
                  <span className="font-mono tabular-nums text-[#F5F5F7]">
                    {voicePitch >= 0 ? `+${voicePitch}Hz` : `${voicePitch}Hz`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-15}
                  max={15}
                  step={1}
                  value={voicePitch}
                  onChange={(e) => onChangeVoicePitch(Number(e.target.value))}
                  className="studio-slider"
                  style={{
                    background: `linear-gradient(to right, #FF6844 0%, #FF6844 ${((voicePitch + 15) / 30) * 100}%, #26262C ${((voicePitch + 15) / 30) * 100}%, #26262C 100%)`,
                  }}
                />
              </label>

              <label className="block space-y-2">
                <div className="flex justify-between text-xs text-[#9898A3]">
                  <span>Voiceover volume</span>
                  <span className="font-mono tabular-nums text-[#F5F5F7]">{voiceVolume}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  step={5}
                  value={voiceVolume}
                  onChange={(e) => onChangeVoiceVolume(Number(e.target.value))}
                  className="studio-slider"
                  style={{
                    background: `linear-gradient(to right, #FF6844 0%, #FF6844 ${((voiceVolume - 50) / 100) * 100}%, #26262C ${((voiceVolume - 50) / 100) * 100}%, #26262C 100%)`,
                  }}
                />
              </label>
            </div>
          )}
        </div>
      </section>

      {/* Subtitles section inspired by screenshot 5 */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-[#F5F5F7]">Subtitles</h2>
        <div className="rounded-2xl border border-[#26262C] bg-[#151518] overflow-hidden">
          <button
            type="button"
            onClick={() => setSubtitleOpen((o) => !o)}
            className="flex w-full items-center gap-4 p-3.5 text-left transition-colors hover:bg-[#19191E] cursor-pointer"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2B2B34] via-[#1C1C23] to-[#111115] border border-[#2E2E36]">
              <span
                className="font-display text-xl font-extrabold tracking-tight"
                style={{
                  color: subtitleConfig.enabled ? '#FFFFFF' : '#6E6E79',
                  textShadow: subtitleConfig.enabled ? `0 2px 10px ${subtitleConfig.accentColor}66` : 'none',
                }}
              >
                Aa
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-[#F5F5F7]">
                {subtitleConfig.enabled ? 'On' : 'Off'}
              </div>
              <div className="mt-0.5 text-xs text-[#9898A3] capitalize font-mono tabular-nums">
                {subtitleConfig.style} · {subtitleConfig.position} · {subtitleConfig.fontSize} pt
              </div>
            </div>

            {subtitleOpen ? (
              <ChevronUp className="h-4 w-4 text-[#9898A3] shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#9898A3] shrink-0" />
            )}
          </button>

          {subtitleOpen && (
            <div className="space-y-4 border-t border-[#26262C] p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[#F5F5F7]">Burn-in subtitles</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={subtitleConfig.enabled}
                  onClick={() =>
                    onChangeSubtitleConfig({ ...subtitleConfig, enabled: !subtitleConfig.enabled })
                  }
                  className={`relative h-7 w-12 rounded-full transition-colors cursor-pointer ${
                    subtitleConfig.enabled ? 'bg-[#FF6844]' : 'bg-[#2A2A32]'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${
                      subtitleConfig.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {subtitleConfig.enabled && (
                <>
                  <div className="space-y-2">
                    <span className="text-xs text-[#9898A3]">Animation style</span>
                    <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#0F0F12] p-1 border border-[#232329]">
                      {(['heavy', 'kinetic', 'minimal', 'outline'] as SubtitleStyle[]).map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() => onChangeSubtitleConfig({ ...subtitleConfig, style })}
                          className={`h-9 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                            subtitleConfig.style === style
                              ? 'bg-[#FF6844] text-[#0B0B0D]'
                              : 'text-[#9898A3] hover:text-white'
                          }`}
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs text-[#9898A3]">Position</span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#0F0F12] p-1 border border-[#232329]">
                      {(['top', 'center', 'bottom'] as SubtitlePosition[]).map((position) => (
                        <button
                          key={position}
                          type="button"
                          onClick={() => onChangeSubtitleConfig({ ...subtitleConfig, position })}
                          className={`h-9 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                            subtitleConfig.position === position
                              ? 'bg-[#FF6844] text-[#0B0B0D]'
                              : 'text-[#9898A3] hover:text-white'
                          }`}
                        >
                          {position}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block space-y-2">
                    <div className="flex justify-between text-xs text-[#9898A3]">
                      <span>Font size</span>
                      <span className="font-mono tabular-nums text-[#F5F5F7]">
                        {subtitleConfig.fontSize} pt
                      </span>
                    </div>
                    <input
                      type="range"
                      min={36}
                      max={64}
                      step={2}
                      value={subtitleConfig.fontSize}
                      onChange={(e) =>
                        onChangeSubtitleConfig({
                          ...subtitleConfig,
                          fontSize: Number(e.target.value),
                        })
                      }
                      className="studio-slider"
                      style={{
                        background: `linear-gradient(to right, #FF6844 0%, #FF6844 ${((subtitleConfig.fontSize - 36) / 28) * 100}%, #26262C ${((subtitleConfig.fontSize - 36) / 28) * 100}%, #26262C 100%)`,
                      }}
                    />
                  </label>

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#9898A3]">Highlight color</span>
                    <div className="flex items-center gap-2">
                      {ACCENT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Set subtitle highlight color ${hex}`}
                          onClick={() =>
                            onChangeSubtitleConfig({ ...subtitleConfig, accentColor: hex })
                          }
                          className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                            subtitleConfig.accentColor === hex
                              ? 'scale-110 border-white'
                              : 'border-[#26262C]'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Navigation */}
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-[#26262C] bg-[#151518] px-5 text-sm font-semibold text-[#F5F5F7] transition-colors hover:bg-[#1C1C21] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Script
        </button>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#FF6844] px-6 text-sm font-bold text-[#0B0B0D] transition-colors hover:bg-[#FF7E5E] cursor-pointer whitespace-nowrap"
        >
          Next: Choose &amp; Mix Clips
          <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>

      {/* Multilingual Edge TTS Voice Picker Modal */}
      {voiceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Choose Edge TTS voice"
        >
          <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#26262C] bg-[#121215] sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-[#26262C] px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#F5F5F7]">
                  Multilingual Edge TTS Voices
                </h3>
                <p className="text-xs text-[#9898A3]">
                  {voices.length} neural voices available
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setVoiceModalOpen(false);
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#1C1C21] text-[#C8C8D2] hover:text-white cursor-pointer"
                aria-label="Close voice picker"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 border-b border-[#26262C] p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E79]" />
                <input
                  type="text"
                  value={voiceQuery}
                  onChange={(e) => setVoiceQuery(e.target.value)}
                  placeholder="Search voice or language (e.g. Burmese, Andrew, Japanese)..."
                  className="h-10 w-full rounded-xl border border-[#26262C] bg-[#0B0B0D] pl-10 pr-4 text-sm text-[#F5F5F7] placeholder:text-[#6E6E79] focus:border-[#FF6844] focus:outline-none"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {languages.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLangFilter(lang)}
                    className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      langFilter === lang
                        ? 'bg-[#FF6844] text-[#0B0B0D] font-semibold'
                        : 'bg-[#1C1C21] text-[#9898A3] hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 divide-y divide-[#222228] overflow-y-auto px-2 py-1">
              {filteredVoices.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#9898A3]">
                  No voices match &ldquo;{voiceQuery}&rdquo;.
                </div>
              ) : (
                filteredVoices.map((v) => {
                  const active = v.id === voiceId;
                  return (
                    <div
                      key={v.id}
                      className={`flex items-center gap-3 rounded-xl px-3 py-3 transition-colors ${
                        active ? 'bg-[#FF6844]/10' : 'hover:bg-[#19191F]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handlePreviewVoice(v.id)}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2E2E36] bg-[#1C1C21] text-[#FF6844] hover:bg-[#26262F] cursor-pointer"
                        aria-label={`Preview ${v.name}`}
                      >
                        {previewLoadingId === v.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : previewPlayingId === v.id ? (
                          <StopCircle className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4 fill-[#FF6844]" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onChangeVoiceId(v.id);
                          stopAudio();
                          setVoiceModalOpen(false);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#F5F5F7]">{v.name}</span>
                          <span className="text-xs text-[#9898A3]">{v.gender}</span>
                          {active && (
                            <span className="text-xs font-semibold text-[#FF6844]">Selected</span>
                          )}
                        </div>
                        <div className="truncate text-xs text-[#9898A3]">
                          {v.language} · {v.styleHint}
                        </div>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
