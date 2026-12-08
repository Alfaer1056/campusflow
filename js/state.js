export const state = {
  projects: [],
  query: '',
  filter: 'all',
  theme: null,
  phase: 'loading',
};

export function getVisibleProjects() {
  return state.projects.filter((p) => {
    const matchFilter = state.filter === 'all' || p.status === state.filter;
    const text = state.query.toLowerCase();
    const matchQuery = p.title.toLowerCase().includes(text) || p.description.toLowerCase().includes(text);
    return matchFilter && matchQuery;
  });
}

export function getStats() {
  const total = state.projects.length;
  const working = state.projects.filter((p) => p.status === 'in_progress').length;
  const done = state.projects.filter((p) => p.status === 'done').length;
  return { total, working, done };
}

export function addProject(title, description) {
  state.projects.push({
    id: crypto.randomUUID(),
    title,
    description,
    status: 'new',
    progress: 0,
  });
}

export function changeStatus(id, status) {
  const project = state.projects.find((p) => p.id === id);
  if (project) {
    project.status = status;
    if (status === 'new') project.progress = 0;
    else if (status === 'done') project.progress = 100;
    else if (status === 'in_progress') project.progress = project.progress === 100 ? 50 : Math.max(1, project.progress);
  }
}

export function removeProject(id) {
  state.projects = state.projects.filter((p) => p.id !== id);
}