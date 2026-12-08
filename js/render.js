import { state, getVisibleProjects, getStats } from './state.js';

export function render() {
  const stats = getStats();
  document.querySelector('#total').textContent = stats.total;
  document.querySelector('#working').textContent = stats.working;
  document.querySelector('#done').textContent = stats.done;

  const list = document.querySelector('#projects');
  const msg = document.querySelector('#message');
  const retryBtn = document.querySelector('#retry');
  const resetBtn = document.querySelector('#reset');

  // Обработка состояний фаз
  if (state.phase === 'loading') {
    msg.hidden = false;
    msg.textContent = 'Загрузка...';
    list.replaceChildren();
    return;
  }

  if (state.phase === 'error') {
    msg.hidden = false;
    msg.textContent = 'Ошибка загрузки данных.';
    retryBtn.hidden = false;
    list.replaceChildren();
    return;
  }

  msg.hidden = true;
  retryBtn.hidden = true;

  const visible = getVisibleProjects();

  if (visible.length === 0 && state.phase === 'success') {
    msg.hidden = false;
    msg.textContent = 'Ничего не найдено.';
    resetBtn.hidden = false;
    list.replaceChildren();
    return;
  }

  resetBtn.hidden = true;
  list.replaceChildren();

  const template = document.querySelector('#project-template');

  for (const p of visible) {
    const clone = template.content.cloneNode(true);

    clone.querySelector('h2').textContent = p.title;
    clone.querySelector('p').textContent = p.description;

    const select = clone.querySelector('select');
    select.value = p.status;
    select.dataset.id = p.id;

    const progress = clone.querySelector('progress');
    progress.value = p.progress;
    clone.querySelector('.percent').textContent = `${p.progress}%`;

    const deleteBtn = clone.querySelector('button');
    deleteBtn.dataset.id = p.id;

    list.appendChild(clone);
  }
}