export const DRAFT_KEY = 'spacebook:draft:v1';
export const DRAFT_VERSION = 1;

export const emptyDraft = () => ({
  spaceId: null,
  date: '',
  startHour: 9,
  hours: 1,
  people: 1,
  serviceIds: [],
});

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeDraft(raw) {
  const base = emptyDraft();
  if (!isPlainObject(raw)) return null;

  const spaceId = Number(raw.spaceId);
  base.spaceId = Number.isInteger(spaceId) && spaceId > 0 ? spaceId : null;

  base.date = typeof raw.date === 'string' ? raw.date : '';

  const startHour = Number(raw.startHour);
  base.startHour = Number.isInteger(startHour) ? startHour : 9;

  const hours = Number(raw.hours);
  base.hours = Number.isInteger(hours) ? hours : 1;

  const people = Number(raw.people);
  base.people = Number.isInteger(people) ? people : 1;

  if (Array.isArray(raw.serviceIds)) {
    base.serviceIds = [...new Set(raw.serviceIds.filter((id) => typeof id === 'string'))];
  }

  return base;
}

export function loadDraft() {
  let raw;
  try {
    raw = localStorage.getItem(DRAFT_KEY);
  } catch {
    return emptyDraft();
  }
  if (raw === null) return emptyDraft();

  try {
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed) || parsed.version !== DRAFT_VERSION || !('draft' in parsed)) {
      resetDraft();
      return emptyDraft();
    }
    const draft = sanitizeDraft(parsed.draft);
    if (!draft) {
      resetDraft();
      return emptyDraft();
    }
    return draft;
  } catch {
    resetDraft();
    return emptyDraft();
  }
}

export function saveDraft(draft) {
  const clean = sanitizeDraft(draft) || emptyDraft();
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({version: DRAFT_VERSION, draft: clean}));
    return true;
  } catch {
    return false;
  }
}

export function resetDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
  return emptyDraft();
}

export function updateDraft(patch) {
  const current = loadDraft();
  const next = sanitizeDraft({...current, ...patch}) || emptyDraft();
  saveDraft(next);
  return next;
}

/**
 * Align draft with the room from the URL.
 * Different room → keep compatible fields, drop invalid services, clamp people.
 */
export function alignDraftWithRoom(draft, room) {
  const next = sanitizeDraft(draft) || emptyDraft();
  if (!room) return next;

  const roomChanged = next.spaceId !== room.id;
  next.spaceId = room.id;

  if (roomChanged) {
    next.serviceIds = next.serviceIds.filter((id) => room.services.includes(id));
  } else {
    next.serviceIds = next.serviceIds.filter((id) => room.services.includes(id));
  }

  if (!Number.isInteger(next.people) || next.people < 1) next.people = 1;
  if (next.people > room.capacity) next.people = room.capacity;

  return next;
}
