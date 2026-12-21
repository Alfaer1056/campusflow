import {api} from '../services/api.js';
import {setDocumentTitle, focusApp} from '../router.js';
import {renderBooking} from './booking.js';
import {
  home,
  catalog,
  detail,
  confirmation,
  history,
  notFound,
  card,
} from './templates.js';

const TYPE_LABELS = {
  desk: 'Рабочее место',
  meeting: 'Переговорная',
  office: 'Кабинет',
  hall: 'Конференц-зал',
};

function appRoot() {
  return document.querySelector('#app');
}

function showStatus(el, text, isError = false) {
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('error', Boolean(isError));
}

export async function renderHome() {
  const app = appRoot();
  app.innerHTML = home;
  setDocumentTitle('Главная');
  focusApp();
}

export async function renderCatalog() {
  const app = appRoot();
  app.innerHTML = catalog;
  setDocumentTitle('Каталог');
  const list = app.querySelector('#space-list');
  const count = app.querySelector('#catalog-count');
  const status = app.querySelector('#catalog-status');
  showStatus(status, 'Загрузка помещений…');

  try {
    const spaces = await api.spaces();
    list.replaceChildren();
    for (const space of spaces) {
      const el = card();
      el.querySelector('h2').textContent = space.name;
      el.querySelector('.muted').textContent = `${TYPE_LABELS[space.type] || space.type} · до ${space.capacity} чел.`;
      el.querySelector('.price').textContent = `${space.hourlyRate} ₽/час`;
      const link = el.querySelector('a');
      link.href = `/spaces/${space.id}`;
      link.textContent = 'Подробнее';
      list.append(el);
    }
    count.textContent = `${spaces.length} помещений · актуальные тарифы`;
    showStatus(status, '');
  } catch {
    list.replaceChildren();
    count.textContent = '';
    showStatus(status, 'Не удалось загрузить каталог. Проверьте сервер и обновите страницу.', true);
  }
  focusApp();
}

export async function renderDetail({id}) {
  const app = appRoot();
  app.innerHTML = detail;
  setDocumentTitle('Помещение');
  const nameEl = app.querySelector('#space-name');
  const descEl = app.querySelector('#space-description');
  const capacityEl = app.querySelector('#space-capacity');
  const rateEl = app.querySelector('#space-rate');
  const bookLink = app.querySelector('#start-booking');

  nameEl.textContent = 'Загрузка…';
  descEl.textContent = '';
  capacityEl.textContent = '';
  rateEl.textContent = '—';
  bookLink.setAttribute('href', '#');
  bookLink.setAttribute('aria-disabled', 'true');

  try {
    const space = await api.space(id);
    nameEl.textContent = space.name;
    descEl.textContent = space.description;
    capacityEl.textContent = `${TYPE_LABELS[space.type] || space.type} · до ${space.capacity} участников`;
    rateEl.textContent = `${space.hourlyRate} ₽ / час`;
    bookLink.href = `/booking/${space.id}/1`;
    bookLink.removeAttribute('aria-disabled');
    setDocumentTitle(space.name);
  } catch (error) {
    if (error.status === 404) {
      await renderNotFound();
      return;
    }
    app.innerHTML = `<section class="panel stack"><h1>Ошибка загрузки</h1><p class="error" role="alert">Не удалось получить данные помещения. Проверьте сеть и сервер.</p><button type="button" class="button" id="retry-detail">Повторить</button><a class="button secondary" data-route href="/spaces">В каталог</a></section>`;
    app.querySelector('#retry-detail').addEventListener('click', () => {
      void renderDetail({id});
    });
    setDocumentTitle('Ошибка');
  }
  focusApp();
}

export async function renderConfirmation({id}) {
  const app = appRoot();
  app.innerHTML = confirmation;
  setDocumentTitle('Подтверждение');
  const box = app.querySelector('#booking-result');
  box.textContent = 'Загрузка бронирования…';

  try {
    const [entry, spaces, services] = await Promise.all([
      api.booking(id),
      api.spaces(),
      api.services(),
    ]);
    const space = spaces.find((item) => item.id === entry.spaceId);
    const serviceNames = services
      .filter((service) => entry.serviceIds.includes(service.id))
      .map((service) => service.name);

    box.replaceChildren();
    const lines = [
      `Номер брони: ${entry.id}`,
      `Помещение: ${space?.name || entry.spaceId}`,
      `Дата: ${entry.date}`,
      `Время: ${entry.startHour}:00–${entry.startHour + entry.hours}:00`,
      `Участники: ${entry.people}`,
      `Услуги: ${serviceNames.length ? serviceNames.join(', ') : 'нет'}`,
      `Итого: ${entry.total} ₽`,
    ];
    for (const line of lines) {
      const p = document.createElement('p');
      p.textContent = line;
      box.append(p);
    }
    setDocumentTitle(`Бронь № ${entry.id}`);
  } catch (error) {
    box.replaceChildren();
    const p = document.createElement('p');
    p.className = 'error';
    p.setAttribute('role', 'alert');
    p.textContent = error.status === 404
      ? 'Бронирование не найдено. Возможно, сервер был перезапущен.'
      : 'Не удалось загрузить подтверждение.';
    box.append(p);
  }
  focusApp();
}

export async function renderHistory() {
  const app = appRoot();
  app.innerHTML = history;
  setDocumentTitle('Мои бронирования');
  const list = app.querySelector('#bookings-list');
  list.innerHTML = '<p class="muted">Загрузка…</p>';

  try {
    const [entries, spaces] = await Promise.all([api.bookings(), api.spaces()]);
    const mine = entries.filter((entry) => entry.seed === false);
    list.replaceChildren();

    if (mine.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Пока нет бронирований, созданных на этом стенде.';
      list.append(empty);
      focusApp();
      return;
    }

    for (const entry of mine) {
      const space = spaces.find((item) => item.id === entry.spaceId);
      const article = document.createElement('article');
      article.className = 'space-card stack';
      const title = document.createElement('h2');
      title.textContent = space?.name || `Помещение ${entry.spaceId}`;
      const when = document.createElement('p');
      when.className = 'muted';
      when.textContent = `${entry.date}, ${entry.startHour}:00–${entry.startHour + entry.hours}:00 · ${entry.people} чел.`;
      const price = document.createElement('p');
      price.className = 'price';
      price.textContent = `${entry.total} ₽`;
      const link = document.createElement('a');
      link.className = 'button';
      link.dataset.route = '';
      link.href = `/confirmation/${entry.id}`;
      link.textContent = 'Открыть';
      article.append(title, when, price, link);
      list.append(article);
    }
  } catch {
    list.innerHTML = '<p class="error" role="alert">Не удалось загрузить историю.</p>';
  }
  focusApp();
}

export async function renderNotFound() {
  const app = appRoot();
  app.innerHTML = notFound;
  setDocumentTitle('404');
  focusApp();
}

export async function renderRoute(route) {
  switch (route.name) {
    case 'home':
      return renderHome();
    case 'catalog':
      return renderCatalog();
    case 'detail':
      return renderDetail(route.params);
    case 'booking':
      return renderBooking(route.params);
    case 'confirmation':
      return renderConfirmation(route.params);
    case 'history':
      return renderHistory();
    default:
      return renderNotFound();
  }
}
