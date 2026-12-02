import {
  FileText,
  Video,
  Layers,
  BookOpen,
  ExternalLink,
} from 'lucide-react';

export const MATERIAL_TYPE_META = {
  lecture_notes: {
    label: 'Lecture Notes',
    icon: FileText,
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  video: {
    label: 'Video Lecture',
    icon: Video,
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  slides: {
    label: 'Slides / Deck',
    icon: Layers,
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  reading: {
    label: 'Reading',
    icon: BookOpen,
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  reference_link: {
    label: 'Reference Link',
    icon: ExternalLink,
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  pdf: {
    label: 'PDF Document',
    icon: FileText,
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  document: {
    label: 'Document',
    icon: FileText,
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
};

/**
 * Returns display metadata (label, icon component, badge CSS classes) for a material type.
 */
export function getMaterialTypeMeta(type) {
  return MATERIAL_TYPE_META[type] || MATERIAL_TYPE_META.lecture_notes;
}

/**
 * Extracts a canonical string ID from a course object or raw identifier.
 */
export function extractCourseIdentifier(courseOrId) {
  if (!courseOrId) return '';
  if (typeof courseOrId === 'string' || typeof courseOrId === 'number') {
    return String(courseOrId);
  }
  const raw = courseOrId._id ?? courseOrId.id ?? courseOrId.courseId;
  return raw ? String(raw) : '';
}

/**
 * Checks whether a study material belongs to the target course cleanly across
 * id, _id, courseId, and demo-course alias mappings.
 */
export function doesMaterialMatchCourse(material, course, routeCourseId) {
  if (!material) return false;

  const targetIds = new Set(
    [routeCourseId, course?._id, course?.id, course?.courseId]
      .filter((val) => val !== undefined && val !== null && val !== '')
      .map(String)
  );

  const rawMatCourseId =
    material.courseId?._id ??
    material.courseId?.id ??
    material.courseId ??
    material.course?._id ??
    material.course?.id;
  const matCourseId = rawMatCourseId ? String(rawMatCourseId) : '';

  if (matCourseId && targetIds.has(matCourseId)) {
    return true;
  }

  // Fallback for seeded/demo alias references when DB uses ObjectIds
  const normalizedCourseTitle = (course?.title || '').trim().toLowerCase();
  const normalizedMatCourseTitle = (material.courseTitle || '').trim().toLowerCase();
  if (
    normalizedCourseTitle &&
    normalizedMatCourseTitle &&
    normalizedCourseTitle === normalizedMatCourseTitle &&
    (!matCourseId || matCourseId.startsWith('demo-course-'))
  ) {
    return true;
  }

  return false;
}

/**
 * Returns a safe external/relative resource URL or empty string if absent/unsafe.
 */
export function getSafeResourceUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  return /^(\/|https?:\/\/)/i.test(trimmed) ? trimmed : '';
}
