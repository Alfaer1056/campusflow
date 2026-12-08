import { state, addProject, changeStatus, removeProject } from './state.js';
import { readStorage, writeStorage } from './storage.js';
import { render } from './render.js';

const $ = (sel) => document.querySelector(sel);

async function loadProjects() {
  state.phase = 'loading';
  render();

  // Проверяем сохранение
  const saved = readStorage();
  if (saved) {
    state.projects = saved.projects;
    state.theme = saved.theme;
    if (saved.theme) document.documentElement.dataset.theme = saved.theme;
    state.phase = 'success';
    return render();
  }

  // Если нет сохранения - грузим JSON
  try {
    await new Promise(r => setTimeout(r, 400)); // Искусственная задержка
    const res = await fetch('./data/error.json');
    if (!res.ok) throw new Error('Network error');
    state.projects = await res.json();
    state.phase = 'success';
  } catch (e) {
    state.phase = 'error';
  }
  render();
}

function saveState() {
  writeStorage(state.projects, state.theme);
}

function bindEvents() {
  // Поиск и фильтр
  $('#query').addEventListener('input', (e) => {
    state.query = e.target.value;
    render();
  });
  $('#filter').addEventListener('change', (e) => {
    state.filter = e.target.value;
    render();
  });
  $('#reset').addEventListener('click', () => {
    state.query = '';
    state.filter = 'all';
    $('#query').value = '';
    $('#filter').value = 'all';
    render();
  });

  // Тема
  $('#theme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = state.theme;
    $('#theme').setAttribute('aria-pressed', state.theme === 'dark');
    saveState();
  });

  // Retry
  $('#retry').addEventListener('click', loadProjects);

  // Добавление
  const dialog = $('#dialog');
  $('#add').addEventListener('click', () => dialog.showModal());
  $('#cancel').addEventListener('click', () => dialog.close());
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = e.target.title.value.trim();
    const desc = e.target.description.value.trim();
    const error = $('#form-error');

    if (title.length < 3 || title.length > 80) {
      error.textContent = 'Название должно быть от 3 до 80 символов.';
      return;
    }
    if (desc.length < 5 || desc.length > 240) {
      error.textContent = 'Описание должно быть от 5 до 240 символов.';
      return;
    }

    error.textContent = '';
    addProject(title, desc);
    state.query = '';
    state.filter = 'all';
    $('#query').value = '';
    $('#filter').value = 'all';

    dialog.close();
    saveState();
    render();
  });

  // Делегирование для карточек (Смена статуса и удаление)
  $('#projects').addEventListener('change', (e) => {
    if (e.target.matches('select[data-action="status"]')) {
      changeStatus(e.target.dataset.id, e.target.value);
      saveState();
      render();
    }
  });

  $('#projects').addEventListener('click', (e) => {
    if (e.target.matches('button[data-action="delete"]')) {
      if (confirm('Удалить проект?')) {
        removeProject(e.target.dataset.id);
        saveState();
        render();
      }
    }
  });
}

bindEvents();
loadProjects();