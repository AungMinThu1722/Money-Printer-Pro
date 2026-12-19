/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { CURATED_EDGE_VOICES } from '../shared/catalog.ts';
import type {
  AppTab,
  ClipCard,
  ProjectDraft,
  RenderJob,
  SourceItem,
  VoiceOption,
  WizardStep,
} from '../shared/types.ts';
import { LivePreview } from './components/LivePreview.tsx';
import { ProjectsView } from './components/ProjectsView.tsx';
import { RenderProgressView } from './components/RenderProgressView.tsx';
import { StepCardsMix } from './components/StepCardsMix.tsx';
import { StepFootage } from './components/StepFootage.tsx';
import { StepScript } from './components/StepScript.tsx';
import { StepVoiceStyle } from './components/StepVoiceStyle.tsx';
import { TopBar } from './components/TopBar.tsx';
import { VoicesView } from './components/VoicesView.tsx';
import { WizardStepper } from './components/WizardStepper.tsx';
import {
  createNewDraft,
  loadActiveProjectId,
  loadProjects,
  saveActiveProjectId,
  saveProjects,
} from './lib/storage.ts';
import { applyAutoTrim, mixAndTrimCards } from './lib/timeline.ts';

const UPLOAD_CHUNK_BYTES = 3 * 1024 * 1024; // 3 MB per chunk (safe under proxy body limits)

async function readJsonSafe(res: Response): Promise<Record<string, any>> {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    if (res.status === 413) {
      throw new Error('File chunk was too large for the proxy (HTTP 413). Please retry.');
    }
    throw new Error(
      `Server returned an unexpected response (HTTP ${res.status}). Make sure the backend server is running and try again.`
    );
  }
}

function initWorkspace(): { projects: ProjectDraft[]; active: ProjectDraft } {
  const saved = loadProjects();
  const activeId = loadActiveProjectId();
  if (saved.length > 0) {
    const found = saved.find((p) => p.id === activeId) || saved[0];
    return { projects: saved, active: found };
  }
  const fresh = createNewDraft();
  return { projects: [fresh], active: fresh };
}

export default function App() {
  const initial = useRef(initWorkspace());
  const [projects, setProjects] = useState<ProjectDraft[]>(initial.current.projects);
  const [activeId, setActiveId] = useState<string>(initial.current.active.id);
  const [tab, setTab] = useState<AppTab>('create');
  const [step, setStep] = useState<WizardStep>(1);
  const [maxReachedStep, setMaxReachedStep] = useState<WizardStep>(1);
  const [voices, setVoices] = useState<VoiceOption[]>(CURATED_EDGE_VOICES);
  const [isIngesting, setIsIngesting] = useState(false);
  const [activeJob, setActiveJob] = useState<RenderJob | null>(null);
  const [showRenderView, setShowRenderView] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const draft = projects.find((p) => p.id === activeId) || projects[0];

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  };

  // Persist projects to localStorage whenever they change
  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveActiveProjectId(activeId);
  }, [activeId]);

  // Fetch extended live Edge TTS voice catalog once on boot
  useEffect(() => {
    let cancelled = false;
    fetch('/api/voices')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.voices) && data.voices.length > 0) {
          setVoices(data.voices);
        }
      })
      .catch(() => {
        // Keep curated static multilingual catalog
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Poll active render job until finished
  useEffect(() => {
    if (!activeJob || activeJob.status !== 'running') {
      if (pollTimerRef.current) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }

    const jobId = activeJob.jobId;
    pollTimerRef.current = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/render/${jobId}`);
        if (!res.ok) return;
        const data = await res.json();
        const nextJob: RenderJob = data.job;
        setActiveJob(nextJob);

        if (nextJob.status === 'completed') {
          updateActiveDraft((prev) => ({
            ...prev,
            lastRender: {
              jobId: nextJob.jobId,
              completedAt: new Date().toISOString(),
              durationSec: nextJob.outputs[0]?.durationSec || prev.targetDurationSec,
              variationCount: nextJob.outputs.length,
              aspectRatio: prev.aspectRatio,
              quality: prev.quality,
              outputs: nextJob.outputs,
            },
          }));
          showToast(`Rendered ${nextJob.outputs.length} MP4 video${nextJob.outputs.length > 1 ? 's' : ''}!`);
        }
      } catch {
        // Keep polling gracefully on transient network blip
      }
    }, 700);

    return () => {
      if (pollTimerRef.current) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [activeJob?.jobId, activeJob?.status]);

  const updateActiveDraft = (updater: (prev: ProjectDraft) => ProjectDraft) => {
    setProjects((prevList) =>
      prevList.map((p) => {
        if (p.id !== activeId) return p;
        const next = updater(p);
        return { ...next, updatedAt: new Date().toISOString() };
      })
    );
  };

  const goToStep = (next: WizardStep) => {
    setStep(next);
    setMaxReachedStep((m) => (next > m ? next : m));
    setShowRenderView(false);
    setTab('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewVideo = () => {
    const fresh = createNewDraft();
    setProjects((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setStep(1);
    setMaxReachedStep(1);
    setShowRenderView(false);
    setActiveJob(null);
    setTab('create');
    showToast('Started a new remix project');
  };

  const handleFetchYoutubeUrls = async () => {
    const urls = draft.youtubeInput
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length === 0) return;

    setIsIngesting(true);
    for (const url of urls) {
      const sourceId = `yt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const pendingSource: SourceItem = {
        id: sourceId,
        type: 'youtube',
        label: url,
        url,
        status: 'downloading',
      };
      updateActiveDraft((prev) => ({
        ...prev,
        sources: [...prev.sources, pendingSource],
      }));

      try {
        const res = await fetch('/api/footage/youtube', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url,
            sourceId,
            splitMinSec: draft.splitMinSec,
            splitMaxSec: draft.splitMaxSec,
          }),
        });
        const data = await readJsonSafe(res);
        if (!res.ok) {
          updateActiveDraft((prev) => ({
            ...prev,
            sources: prev.sources.map((s) =>
              s.id === sourceId
                ? { ...s, status: 'error', error: data.error || 'Could not download link.' }
                : s
            ),
          }));
          continue;
        }

        const newCards: ClipCard[] = data.cards || [];
        updateActiveDraft((prev) => ({
          ...prev,
          sources: prev.sources.map((s) =>
            s.id === sourceId
              ? {
                  ...s,
                  status: 'ready',
                  label: data.label || url,
                  durationSec: data.durationSec,
                  clipCount: newCards.length,
                }
              : s
          ),
          cards: applyAutoTrim([...prev.cards, ...newCards], prev.targetDurationSec),
        }));
      } catch (err) {
        updateActiveDraft((prev) => ({
          ...prev,
          sources: prev.sources.map((s) =>
            s.id === sourceId
              ? {
                  ...s,
                  status: 'error',
                  error: err instanceof Error ? err.message : 'Network error fetching link',
                }
              : s
          ),
        }));
      }
    }
    setIsIngesting(false);
  };

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsIngesting(true);
    for (const file of files) {
      const sourceId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      updateActiveDraft((prev) => ({
        ...prev,
        sources: [
          ...prev.sources,
          {
            id: sourceId,
            type: 'upload',
            label: file.name,
            status: 'downloading',
            progressLabel: 'Preparing upload...',
          },
        ],
      }));

      try {
        const totalChunks = Math.max(1, Math.ceil(file.size / UPLOAD_CHUNK_BYTES));
        const initRes = await fetch('/api/footage/upload-init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            totalSize: file.size,
            totalChunks,
          }),
        });
        const initData = await readJsonSafe(initRes);
        if (!initRes.ok || !initData.uploadId) {
          throw new Error(initData.error || 'Could not start upload');
        }

        const uploadId: string = initData.uploadId;
        for (let idx = 0; idx < totalChunks; idx += 1) {
          const start = idx * UPLOAD_CHUNK_BYTES;
          const end = Math.min(file.size, start + UPLOAD_CHUNK_BYTES);
          const chunk = file.slice(start, end);
          const pct = Math.round(((idx + 1) / totalChunks) * 100);

          const chunkRes = await fetch(
            `/api/footage/upload-chunk?uploadId=${encodeURIComponent(uploadId)}&index=${idx}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/octet-stream' },
              body: chunk,
            }
          );
          const chunkData = await readJsonSafe(chunkRes);
          if (!chunkRes.ok) {
            throw new Error(chunkData.error || `Chunk ${idx + 1} failed to upload`);
          }

          updateActiveDraft((prev) => ({
            ...prev,
            sources: prev.sources.map((s) =>
              s.id === sourceId
                ? { ...s, status: 'downloading', progressLabel: `Uploading ${pct}%...` }
                : s
            ),
          }));
        }

        updateActiveDraft((prev) => ({
          ...prev,
          sources: prev.sources.map((s) =>
            s.id === sourceId
              ? {
                  ...s,
                  status: 'splitting',
                  progressLabel: `Splitting into ${draft.splitMinSec}–${draft.splitMaxSec}s cards...`,
                }
              : s
          ),
        }));

        const completeRes = await fetch('/api/footage/upload-complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uploadId,
            sourceId,
            displayName: file.name,
            splitMinSec: draft.splitMinSec,
            splitMaxSec: draft.splitMaxSec,
          }),
        });
        const data = await readJsonSafe(completeRes);
        if (!completeRes.ok) throw new Error(data.error || 'Upload failed');

        const newCards: ClipCard[] = data.cards || [];
        updateActiveDraft((prev) => ({
          ...prev,
          sources: prev.sources.map((s) =>
            s.id === sourceId
              ? {
                  ...s,
                  status: 'ready',
                  progressLabel: undefined,
                  label: data.label || file.name,
                  durationSec: data.durationSec,
                  clipCount: newCards.length,
                }
              : s
          ),
          cards: applyAutoTrim([...prev.cards, ...newCards], prev.targetDurationSec),
        }));
        showToast(`Split "${data.label || file.name}" into ${newCards.length} cards`);
      } catch (err) {
        updateActiveDraft((prev) => ({
          ...prev,
          sources: prev.sources.map((s) =>
            s.id === sourceId
              ? {
                  ...s,
                  status: 'error',
                  progressLabel: undefined,
                  error: err instanceof Error ? err.message : 'Upload failed',
                }
              : s
          ),
        }));
      }
    }
    setIsIngesting(false);
  };

  const handleLoadDemoPack = async () => {
    setIsIngesting(true);
    try {
      const res = await fetch('/api/footage/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          splitMinSec: draft.splitMinSec,
          splitMaxSec: draft.splitMaxSec,
        }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Failed to load demo pack');

      const newCards: ClipCard[] = data.cards || [];
      updateActiveDraft((prev) => ({
        ...prev,
        sources: [
          ...prev.sources,
          {
            id: data.sourceId,
            type: 'demo',
            label: data.label,
            status: 'ready',
            durationSec: data.durationSec,
            clipCount: newCards.length,
          },
        ],
        cards: applyAutoTrim([...prev.cards, ...newCards], prev.targetDurationSec),
      }));
      showToast(`Loaded ${newCards.length} playable demo cards`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load demo pack');
    } finally {
      setIsIngesting(false);
    }
  };

  const handleRemoveSource = (sourceId: string) => {
    updateActiveDraft((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== sourceId),
      cards: applyAutoTrim(
        prev.cards.filter((c) => c.sourceId !== sourceId),
        prev.targetDurationSec
      ),
    }));
  };

  const handleUploadMusic = async (file: File) => {
    try {
      const formData = new FormData();
      formData.append('audio', file);
      const res = await fetch('/api/music/upload', { method: 'POST', body: formData });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Music upload failed');
      updateActiveDraft((prev) => ({
        ...prev,
        musicTrackId: 'custom',
        customMusicName: data.originalName,
        customMusicFile: data.fileName,
      }));
      showToast(`Loaded music: ${data.originalName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not upload audio track');
    }
  };

  const handleMixCards = () => {
    updateActiveDraft((prev) => ({
      ...prev,
      cards: mixAndTrimCards(prev.cards, prev.targetDurationSec),
    }));
    showToast('Cards shuffled & trimmed to fit');
  };

  const handleToggleLock = (cardId: string) => {
    updateActiveDraft((prev) => {
      const updated = prev.cards.map((c) =>
        c.id === cardId ? { ...c, locked: !c.locked } : c
      );
      return { ...prev, cards: applyAutoTrim(updated, prev.targetDurationSec) };
    });
  };

  const handleMoveCard = (cardId: string, dir: -1 | 1) => {
    updateActiveDraft((prev) => {
      const kept = prev.cards
        .filter((c) => !c.removed && !c.trimmed)
        .sort((a, b) => a.orderIndex - b.orderIndex);
      const rest = prev.cards.filter((c) => c.removed || c.trimmed);
      const idx = kept.findIndex((c) => c.id === cardId);
      const swapIdx = idx + dir;
      if (idx < 0 || swapIdx < 0 || swapIdx >= kept.length) return prev;
      [kept[idx], kept[swapIdx]] = [kept[swapIdx], kept[idx]];
      return {
        ...prev,
        cards: applyAutoTrim([...kept, ...rest], prev.targetDurationSec),
      };
    });
  };

  const handleToggleRemoveCard = (cardId: string) => {
    updateActiveDraft((prev) => ({
      ...prev,
      cards: applyAutoTrim(
        prev.cards.map((c) => (c.id === cardId ? { ...c, removed: true } : c)),
        prev.targetDurationSec
      ),
    }));
  };

  const handleRestoreCard = (cardId: string) => {
    updateActiveDraft((prev) => {
      const target = prev.cards.find((c) => c.id === cardId);
      if (!target) return prev;
      const others = prev.cards.filter((c) => c.id !== cardId);
      // Place swapped-in card near the end of kept or first unlocked spot
      const reordered = [{ ...target, removed: false, trimmed: false, locked: false }, ...others];
      return {
        ...prev,
        cards: applyAutoTrim(reordered, prev.targetDurationSec),
      };
    });
    showToast('Swapped card into timeline');
  };

  const handleGenerateVideo = async (remixFirst = false) => {
    let cardsForRender = draft.cards;
    if (remixFirst) {
      cardsForRender = mixAndTrimCards(draft.cards, draft.targetDurationSec);
      updateActiveDraft((prev) => ({ ...prev, cards: cardsForRender }));
    }

    try {
      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title,
          scriptText: draft.scriptText,
          targetDurationSec: draft.targetDurationSec,
          voiceId: draft.voiceId,
          voiceRate: draft.voiceRate,
          voicePitch: draft.voicePitch,
          voiceVolume: draft.voiceVolume,
          musicTrackId: draft.musicTrackId,
          musicVolume: draft.musicVolume,
          customMusicFile: draft.customMusicFile,
          variationCount: draft.variationCount,
          quality: draft.quality,
          aspectRatio: draft.aspectRatio,
          subtitleConfig: draft.subtitleConfig,
          cards: cardsForRender.filter((c) => !c.removed),
        }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) {
        showToast(data.error || 'Could not start render');
        return;
      }
      setActiveJob(data.job);
      setShowRenderView(true);
      setTab('create');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Network error starting render');
    }
  };

  const selectedVoice = voices.find((v) => v.id === draft.voiceId) || voices[0];

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F5F5F7]">
      <TopBar
        activeTab={tab}
        onSelectTab={(nextTab) => {
          setTab(nextTab);
          if (nextTab !== 'create') setShowRenderView(false);
        }}
        onNewVideo={handleNewVideo}
      />

      <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {tab === 'projects' && (
          <ProjectsView
            projects={projects}
            activeProjectId={activeId}
            onOpenProject={(id) => {
              setActiveId(id);
              setTab('create');
              setShowRenderView(false);
              setStep(1);
            }}
            onDeleteProject={(id) => {
              setProjects((prev) => {
                const next = prev.filter((p) => p.id !== id);
                if (next.length === 0) {
                  const fresh = createNewDraft();
                  setActiveId(fresh.id);
                  return [fresh];
                }
                if (id === activeId) setActiveId(next[0].id);
                return next;
              });
              showToast('Project deleted');
            }}
            onCreateNew={handleNewVideo}
          />
        )}

        {tab === 'voices' && (
          <VoicesView
            voices={voices}
            selectedVoiceId={draft.voiceId}
            onUseVoice={(voiceId) => {
              updateActiveDraft((prev) => ({ ...prev, voiceId }));
              showToast('Voice updated in studio');
              setTab('create');
              goToStep(3);
            }}
          />
        )}

        {tab === 'create' && showRenderView && activeJob && (
          <RenderProgressView
            job={activeJob}
            aspectRatio={draft.aspectRatio}
            onBackToEditor={() => setShowRenderView(false)}
            onRemixAndRender={() => handleGenerateVideo(true)}
          />
        )}

        {tab === 'create' && !showRenderView && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.72fr)] lg:items-start">
            <div className="min-w-0">
              <WizardStepper
                currentStep={step}
                maxReachedStep={maxReachedStep}
                onSelectStep={goToStep}
              />

              {step === 1 && (
                <StepFootage
                  youtubeInput={draft.youtubeInput}
                  splitMinSec={draft.splitMinSec}
                  splitMaxSec={draft.splitMaxSec}
                  sources={draft.sources}
                  cards={draft.cards}
                  isBusy={isIngesting}
                  onChangeYoutubeInput={(val) =>
                    updateActiveDraft((prev) => ({ ...prev, youtubeInput: val }))
                  }
                  onChangeSplitRange={(minSec, maxSec) =>
                    updateActiveDraft((prev) => ({
                      ...prev,
                      splitMinSec: minSec,
                      splitMaxSec: maxSec,
                    }))
                  }
                  onFetchYoutubeUrls={handleFetchYoutubeUrls}
                  onUploadFiles={handleUploadFiles}
                  onLoadDemoPack={handleLoadDemoPack}
                  onRemoveSource={handleRemoveSource}
                  onNext={() => goToStep(2)}
                />
              )}

              {step === 2 && (
                <StepScript
                  projectTitle={draft.title}
                  scriptText={draft.scriptText}
                  targetDurationSec={draft.targetDurationSec}
                  voiceRate={draft.voiceRate}
                  cards={draft.cards}
                  onChangeTitle={(title) => updateActiveDraft((prev) => ({ ...prev, title }))}
                  onChangeScript={(scriptText) =>
                    updateActiveDraft((prev) => ({ ...prev, scriptText }))
                  }
                  onChangeTargetDuration={(targetDurationSec) =>
                    updateActiveDraft((prev) => ({
                      ...prev,
                      targetDurationSec,
                      cards: applyAutoTrim(prev.cards, targetDurationSec),
                    }))
                  }
                  onBack={() => goToStep(1)}
                  onNext={() => goToStep(3)}
                />
              )}

              {step === 3 && (
                <StepVoiceStyle
                  voices={voices}
                  voiceId={draft.voiceId}
                  voiceRate={draft.voiceRate}
                  voicePitch={draft.voicePitch}
                  voiceVolume={draft.voiceVolume}
                  musicTrackId={draft.musicTrackId}
                  musicVolume={draft.musicVolume}
                  customMusicName={draft.customMusicName}
                  variationCount={draft.variationCount}
                  quality={draft.quality}
                  aspectRatio={draft.aspectRatio}
                  subtitleConfig={draft.subtitleConfig}
                  scriptText={draft.scriptText}
                  onChangeVoiceId={(voiceId) =>
                    updateActiveDraft((prev) => ({ ...prev, voiceId }))
                  }
                  onChangeVoiceRate={(voiceRate) =>
                    updateActiveDraft((prev) => ({ ...prev, voiceRate }))
                  }
                  onChangeVoicePitch={(voicePitch) =>
                    updateActiveDraft((prev) => ({ ...prev, voicePitch }))
                  }
                  onChangeVoiceVolume={(voiceVolume) =>
                    updateActiveDraft((prev) => ({ ...prev, voiceVolume }))
                  }
                  onChangeMusicTrackId={(musicTrackId) =>
                    updateActiveDraft((prev) => ({ ...prev, musicTrackId }))
                  }
                  onChangeMusicVolume={(musicVolume) =>
                    updateActiveDraft((prev) => ({ ...prev, musicVolume }))
                  }
                  onUploadMusic={handleUploadMusic}
                  onChangeVariationCount={(variationCount) =>
                    updateActiveDraft((prev) => ({ ...prev, variationCount }))
                  }
                  onChangeQuality={(quality) =>
                    updateActiveDraft((prev) => ({ ...prev, quality }))
                  }
                  onChangeAspectRatio={(aspectRatio) =>
                    updateActiveDraft((prev) => ({ ...prev, aspectRatio }))
                  }
                  onChangeSubtitleConfig={(subtitleConfig) =>
                    updateActiveDraft((prev) => ({ ...prev, subtitleConfig }))
                  }
                  onBack={() => goToStep(2)}
                  onNext={() => goToStep(4)}
                />
              )}

              {step === 4 && (
                <StepCardsMix
                  cards={draft.cards}
                  targetDurationSec={draft.targetDurationSec}
                  variationCount={draft.variationCount}
                  isRendering={activeJob?.status === 'running'}
                  onMixCards={handleMixCards}
                  onToggleLock={handleToggleLock}
                  onMoveCard={handleMoveCard}
                  onToggleRemove={handleToggleRemoveCard}
                  onRestoreCard={handleRestoreCard}
                  onBack={() => goToStep(3)}
                  onGenerateVideo={() => handleGenerateVideo(false)}
                />
              )}
            </div>

            {/* Desktop Split View Live Preview */}
            <div className="hidden lg:block">
              <LivePreview
                cards={draft.cards}
                scriptText={draft.scriptText}
                targetDurationSec={draft.targetDurationSec}
                aspectRatio={draft.aspectRatio}
                quality={draft.quality}
                subtitleConfig={draft.subtitleConfig}
                voice={selectedVoice}
                musicTrackId={draft.musicTrackId}
                customMusicName={draft.customMusicName}
                musicVolume={draft.musicVolume}
                variationCount={draft.variationCount}
                onMixCards={handleMixCards}
              />
            </div>
          </div>
        )}
      </main>

      {/* Lightweight toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#33333C] bg-[#1A1A20]/95 px-4 py-2.5 text-xs font-semibold text-[#F5F5F7] shadow-xl backdrop-blur-md whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
