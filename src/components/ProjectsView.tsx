import { Download, Film, FolderOpen, Plus, Trash2 } from 'lucide-react';
import { formatSeconds } from '../../shared/catalog.ts';
import type { ProjectDraft } from '../../shared/types.ts';

interface ProjectsViewProps {
  projects: ProjectDraft[];
  activeProjectId: string;
  onOpenProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onCreateNew: () => void;
}

export function ProjectsView({
  projects,
  activeProjectId,
  onOpenProject,
  onDeleteProject,
  onCreateNew,
}: ProjectsViewProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-studio-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F5F7]">
            Saved Projects
          </h1>
          <p className="mt-1 text-sm text-[#9898A3]">
            Drafts and rendered video history saved directly in your browser.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FF6844] px-4 text-sm font-bold text-[#0B0B0D] hover:bg-[#FF7E5E] cursor-pointer"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          New Remix
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#2E2E36] bg-[#151518] py-16 text-center px-6">
          <FolderOpen className="h-10 w-10 text-[#6E6E79]" />
          <h2 className="mt-4 font-display text-base font-semibold text-[#F5F5F7]">
            No saved projects yet
          </h2>
          <p className="mt-1 max-w-sm text-xs text-[#9898A3]">
            Start a remix in Create to split footage, generate Edge TTS narration, and export videos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {projects.map((proj) => {
            const isActive = proj.id === activeProjectId;
            const activeCardCount = proj.cards.filter((c) => !c.removed).length;
            const updatedDate = new Date(proj.updatedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            });
            const thumb = proj.cards.find((c) => !c.removed)?.thumbnailUrl;

            return (
              <article
                key={proj.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-[#151518] transition-colors ${
                  isActive ? 'border-[#FF6844]/60' : 'border-[#26262C] hover:border-[#34343D]'
                }`}
              >
                <div className="flex items-start gap-4 p-4">
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-xl border border-[#26262C] bg-[#0B0B0D]">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={proj.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#6E6E79]">
                        <Film className="h-5 w-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate font-display text-sm font-bold text-[#F5F5F7]">
                        {proj.title || 'Untitled Short Remix'}
                      </h2>
                      {isActive && (
                        <span className="text-[11px] font-semibold text-[#FF6844]">Open</span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-xs tabular-nums text-[#9898A3]">
                      {activeCardCount} cards · {formatSeconds(proj.targetDurationSec)} · {proj.aspectRatio}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-[#6E6E79]">
                      {proj.scriptText || 'No script added yet'}
                    </p>
                    <p className="mt-2 text-[11px] text-[#6E6E79]">
                      Updated {updatedDate}
                      {proj.lastRender ? ` · ${proj.lastRender.outputs.length} MP4 rendered` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#26262C] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      className="inline-flex h-9 items-center rounded-xl bg-[#1C1C21] px-3.5 text-xs font-semibold text-[#F5F5F7] hover:bg-[#26262F] cursor-pointer"
                    >
                      Open in Studio
                    </button>
                    {proj.lastRender?.outputs?.[0] && (
                      <a
                        href={proj.lastRender.outputs[0].downloadUrl}
                        download={proj.lastRender.outputs[0].fileName}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FF6844]/15 px-3 text-xs font-semibold text-[#FF8C6E] hover:bg-[#FF6844]/25"
                      >
                        <Download className="h-3.5 w-3.5" />
                        MP4
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    aria-label={`Delete ${proj.title}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#6E6E79] hover:bg-[#232329] hover:text-[#F87171] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
