import React from 'react';
import { Clock, ExternalLink, Trash2 } from 'lucide-react';
import { getMaterialTypeMeta, getSafeResourceUrl } from '../../utils/materials';

/**
 * Shared card rendering a single study material item (type badge, topic tag,
 * title, notes/summary, duration, and safe external resource link when present).
 */
export default function StudyMaterialCard({
  material,
  accentColor = 'indigo',
  showCourseTitle = false,
  onDelete,
}) {
  if (!material) return null;

  const meta = getMaterialTypeMeta(material.type);
  const Icon = meta.icon;
  const notesText = material.content || material.summary || material.notes;
  const durationLabel = material.durationMinutes
    ? `${material.durationMinutes} mins`
    : material.duration || '15 mins';
  const safeResourceUrl = getSafeResourceUrl(material.resourceUrl);

  const linkColorClass =
    accentColor === 'emerald'
      ? 'text-emerald-700 hover:text-emerald-900'
      : 'text-indigo-600 hover:text-indigo-800';

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-3">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-semibold border ${meta.badge}`}
            >
              <Icon className="w-3 h-3" />
              {meta.label}
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
              {material.topic || 'General'}
            </span>
            {showCourseTitle && material.courseTitle && (
              <span className="text-[11px] text-slate-400">
                &bull; {material.courseTitle}
              </span>
            )}
          </div>

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(material._id || material.id)}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
              title="Remove material"
              aria-label={`Remove material: ${material.title}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        <h3 className="text-sm font-bold text-slate-900 leading-snug">
          {material.title}
        </h3>

        {notesText && (
          <p className="text-xs text-slate-600 leading-relaxed">{notesText}</p>
        )}
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-[11px] font-mono">
        <span className="inline-flex items-center gap-1 text-slate-500">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          {durationLabel}
        </span>

        {safeResourceUrl && (
          <a
            href={safeResourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 font-semibold ${linkColorClass}`}
          >
            <span>Open Resource</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}
