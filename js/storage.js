const KEY = 'project-hub:v1';

export function readStorage() {
  try {
    const data = localStorage.getItem(KEY);
    if (!data) return null;

    const parsed = JSON.parse(data);

    // Валидация структуры
    if (!Array.isArray(parsed.projects)) return null;
    if (parsed.theme && !['light', 'dark'].includes(parsed.theme)) delete parsed.theme;

    return parsed;
  } catch (e) {
    console.warn('Storage error:', e);
    return null;
  }
}

export function writeStorage(projects, theme) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ projects, theme }));
  } catch (e) {
    console.warn('Storage limit/error', e);
  }
}