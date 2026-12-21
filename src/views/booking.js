import {api} from '../services/api.js';
import {navigate, setDocumentTitle, focusApp} from '../router.js';
import {calculatePrice} from '../domain/pricing.js';
import {validateStep, resolveGuardStep} from '../domain/validation.js';
import {
  loadDraft,
  saveDraft,
  resetDraft,
  alignDraftWithRoom,
} from '../state/draft.js';
import {booking, step1, step2, step3, step4, notFound} from './templates.js';

function bookingPayload(draft) {
  return {
    spaceId: draft.spaceId,
    date: draft.date,
    startHour: draft.startHour,
    hours: draft.hours,
    people: draft.people,
    serviceIds: [...draft.serviceIds],
  };
}

function formatInterval(b) {
  return `${b.startHour}:00–${b.startHour + b.hours}:00`;
}

/** First free contiguous block of `hours` within open..close that does not overlap bookings. */
function suggestFreeStart(bookings, hours, openHour = 9, closeHour = 20) {
  for (let start = openHour; start + hours <= closeHour; start += 1) {
    const end = start + hours;
    const conflict = bookings.some(
      (b) => start < b.startHour + b.hours && b.startHour < end,
    );
    if (!conflict) return start;
  }
  return null;
}

const TYPE_LABELS = {
  desk: 'Рабочее место',
  meeting: 'Переговорная',
  office: 'Кабинет',
  hall: 'Конференц-зал',
};

function appRoot() {
  return document.querySelector('#app');
}

function formatMoney(value) {
  return `${value} ₽`;
}

function readFormDraft(form, current) {
  const data = new FormData(form);
  const next = {...current};

  if (form.querySelector('[name="spaceId"]')) {
    const spaceId = Number(data.get('spaceId'));
    next.spaceId = Number.isInteger(spaceId) ? spaceId : current.spaceId;
  }
  if (form.querySelector('[name="date"]')) {
    next.date = String(data.get('date') || '');
    next.startHour = Number(data.get('startHour'));
    next.hours = Number(data.get('hours'));
    next.people = Number(data.get('people'));
  }
  if (form.querySelector('#service-options')) {
    next.serviceIds = [...form.querySelectorAll('input[name="serviceIds"]:checked')].map((el) => el.value);
  }
  return next;
}

function renderSummary(asideNodes, room, draft, price) {
  const {summary, total} = asideNodes;
  summary.replaceChildren();

  const name = document.createElement('p');
  name.textContent = room?.name || 'Помещение не выбрано';
  summary.append(name);

  if (room) {
    const rate = document.createElement('p');
    rate.className = 'muted';
    rate.textContent = `${room.hourlyRate} ₽ / час · до ${room.capacity} чел.`;
    summary.append(rate);
  }

  if (draft.date) {
    const when = document.createElement('p');
    when.textContent = `${draft.date}, ${draft.startHour}:00 · ${draft.hours} ч · ${draft.people} чел.`;
    summary.append(when);
  }

  if (price?.ok) {
    if (price.discount > 0) {
      const disc = document.createElement('p');
      disc.className = 'muted';
      disc.textContent = `Скидка за длительность: −${Math.round(price.discount)} ₽`;
      summary.append(disc);
    }
    if (price.extras > 0) {
      const extras = document.createElement('p');
      extras.className = 'muted';
      extras.textContent = `Услуги: ${formatMoney(price.extras)}`;
      summary.append(extras);
    }
    total.textContent = formatMoney(price.total);
  } else {
    const hint = document.createElement('p');
    hint.className = 'muted';
    hint.textContent = 'Заполните дату и время для расчёта';
    summary.append(hint);
    total.textContent = '— ₽';
  }
}

function showFieldErrors(form, errors) {
  form.querySelectorAll('[data-error-for]').forEach((el) => el.remove());
  for (const [field, message] of Object.entries(errors)) {
    if (field === 'form' || field === 'serviceIds') continue;
    const control = form.querySelector(`[name="${field}"]`);
    if (!control) continue;
    const note = document.createElement('span');
    note.className = 'error';
    note.dataset.errorFor = field;
    note.textContent = message;
    control.insertAdjacentElement('afterend', note);
  }
}

export async function renderBooking({id, step}) {
  const app = appRoot();
  let room;
  let spaces;
  let services;
  let tariffs;
  let meta;

  try {
    [room, spaces, services, tariffs, meta] = await Promise.all([
      api.space(id),
      api.spaces(),
      api.services(),
      api.tariffs(),
      api.meta(),
    ]);
  } catch (error) {
    if (error.status === 404) {
      app.innerHTML = notFound;
      setDocumentTitle('404');
      focusApp();
      return;
    }
    app.innerHTML = `<section class="panel stack"><h1>Ошибка загрузки</h1><p class="error">Не удалось загрузить данные мастера.</p><a class="button" data-route href="/spaces/${id}">К помещению</a></section>`;
    setDocumentTitle('Ошибка');
    focusApp();
    return;
  }

  let draft = alignDraftWithRoom(loadDraft(), room);
  saveDraft(draft);

  const guardStep = resolveGuardStep(draft, room, meta, tariffs);
  if (step > guardStep) {
    navigate(`/booking/${room.id}/${guardStep}`, {replace: true});
    return;
  }

  app.innerHTML = booking;
  setDocumentTitle(`${room.name} · шаг ${step}`);

  const form = app.querySelector('#booking-form');
  const stepContent = app.querySelector('#step-content');
  const formError = app.querySelector('#form-error');
  const nextBtn = app.querySelector('#next-step');
  const prevBtn = app.querySelector('#prev-step');
  const cancelBtn = app.querySelector('#cancel-draft');
  const asideNodes = {
    summary: app.querySelector('#summary'),
    total: app.querySelector('#total'),
  };

  app.querySelectorAll('.steps [data-step]').forEach((item) => {
    if (Number(item.dataset.step) === step) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });

  if (step === 1) stepContent.innerHTML = step1;
  else if (step === 2) stepContent.innerHTML = step2;
  else if (step === 3) stepContent.innerHTML = step3;
  else stepContent.innerHTML = step4;

  if (step === 1) {
    const select = form.querySelector('#space-select');
    for (const space of spaces) {
      const option = document.createElement('option');
      option.value = String(space.id);
      option.textContent = `${space.name} · ${space.hourlyRate} ₽/ч`;
      if (space.id === room.id) option.selected = true;
      select.append(option);
    }
  }

  if (step === 2) {
    if (!draft.date) draft.date = meta.today || '';
    form.date.value = draft.date;
    form.startHour.value = String(draft.startHour);
    form.hours.value = String(draft.hours);
    form.people.value = String(draft.people);
    form.people.max = String(room.capacity);
    saveDraft(draft);
  }

  if (step === 3) {
    const box = form.querySelector('#service-options');
    const available = services.filter((service) => room.services.includes(service.id));
    if (available.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Для этого помещения дополнительные услуги недоступны.';
      box.append(empty);
    } else {
      for (const service of available) {
        const label = document.createElement('label');
        label.className = 'check';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.name = 'serviceIds';
        input.value = service.id;
        input.checked = draft.serviceIds.includes(service.id);
        const text = document.createElement('span');
        text.textContent = `${service.name} · ${service.price} ₽`;
        label.append(input, text);
        box.append(label);
      }
    }
  }

  if (step === 4) {
    const review = form.querySelector('#review');
    const price = calculatePrice(room, draft, services, tariffs);
    const lines = [
      `Помещение: ${room.name}`,
      `Тип: ${TYPE_LABELS[room.type] || room.type}`,
      `Дата: ${draft.date}`,
      `Время: ${draft.startHour}:00–${draft.startHour + draft.hours}:00 (${draft.hours} ч)`,
      `Участники: ${draft.people}`,
      `Услуги: ${
        draft.serviceIds.length
          ? services.filter((s) => draft.serviceIds.includes(s.id)).map((s) => s.name).join(', ')
          : 'нет'
      }`,
      `Итого: ${price.ok ? formatMoney(price.total) : '—'}`,
    ];
    for (const line of lines) {
      const p = document.createElement('p');
      p.textContent = line;
      review.append(p);
    }
    nextBtn.textContent = 'Подтвердить бронирование';
  } else {
    nextBtn.textContent = 'Продолжить';
  }

  const refreshPrice = () => {
    const price = calculatePrice(room, draft, services, tariffs);
    renderSummary(asideNodes, room, draft, price);
  };
  refreshPrice();

  const persistFromForm = async () => {
    const next = readFormDraft(form, draft);

    if (step === 1 && next.spaceId && next.spaceId !== room.id) {
      const newRoom = spaces.find((space) => space.id === next.spaceId);
      if (newRoom) {
        draft = alignDraftWithRoom(next, newRoom);
        saveDraft(draft);
        navigate(`/booking/${newRoom.id}/1`, {replace: true});
        return {navigated: true, draft};
      }
    }

    draft = alignDraftWithRoom(next, room);
    saveDraft(draft);
    refreshPrice();
    return {navigated: false, draft};
  };

  form.addEventListener('input', () => {
    void persistFromForm();
  });
  form.addEventListener('change', () => {
    void persistFromForm();
  });

  prevBtn.addEventListener('click', async () => {
    await persistFromForm();
    if (step > 1) navigate(`/booking/${room.id}/${step - 1}`);
    else navigate(`/spaces/${room.id}`);
  });

  cancelBtn.addEventListener('click', () => {
    const ok = window.confirm('Отменить оформление и удалить черновик?');
    if (!ok) return;
    resetDraft();
    navigate('/spaces');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    formError.textContent = '';
    const result = await persistFromForm();
    if (result.navigated) return;

    const checkStep = step === 4 ? 3 : step;
    const {valid, errors} = validateStep(checkStep, draft, room, meta, tariffs);
    showFieldErrors(form, errors);
    if (!valid) {
      formError.textContent = errors.form || errors.serviceIds || Object.values(errors)[0] || 'Исправьте ошибки формы';
      return;
    }

    if (step < 4) {
      navigate(`/booking/${room.id}/${step + 1}`);
      return;
    }

    const full = validateStep(3, draft, room, meta, tariffs);
    if (!full.valid) {
      formError.textContent = Object.values(full.errors)[0] || 'Проверьте данные';
      navigate(`/booking/${room.id}/${resolveGuardStep(draft, room, meta, tariffs)}`, {replace: true});
      return;
    }

    if (nextBtn.disabled) return;
    nextBtn.disabled = true;
    const previousLabel = nextBtn.textContent;
    nextBtn.textContent = 'Отправка…';

    try {
      const created = await api.createBooking(bookingPayload(draft));
      resetDraft();
      navigate(`/confirmation/${created.id}`);
    } catch (error) {
      saveDraft(draft);

      if (error.status === 409) {
        let busyText = error.message || 'Помещение уже занято на выбранное время';
        try {
          const busy = await api.bookings({spaceId: room.id, date: draft.date});
          const intervals = busy.map(formatInterval).join(', ') || 'нет данных';
          const suggestion = suggestFreeStart(busy, draft.hours, tariffs.openHour, tariffs.closeHour);
          busyText = `${error.message} Занято: ${intervals}.`;
          if (suggestion !== null) {
            draft.startHour = suggestion;
            saveDraft(draft);
            busyText += ` Предложено свободное начало: ${suggestion}:00.`;
          }
          sessionStorage.setItem('spacebook:lastConflict', busyText);
        } catch {
          sessionStorage.setItem('spacebook:lastConflict', busyText);
        }
        navigate(`/booking/${room.id}/2`, {replace: true});
        return;
      }

      if (error.status === 422) {
        formError.textContent = error.message || 'Сервер отклонил данные';
        const target = resolveGuardStep(draft, room, meta, tariffs);
        if (target !== 4) {
          sessionStorage.setItem('spacebook:lastConflict', formError.textContent);
          navigate(`/booking/${room.id}/${target}`, {replace: true});
        }
        return;
      }

      formError.textContent = error.message
        ? `${error.message} Черновик сохранён. Если ответ мог потеряться, проверьте «Мои бронирования».`
        : 'Сеть недоступна. Черновик сохранён — повторите позже или проверьте историю.';
    } finally {
      if (document.body.contains(nextBtn)) {
        nextBtn.disabled = false;
        nextBtn.textContent = previousLabel;
      }
    }
  });

  const conflictNote = sessionStorage.getItem('spacebook:lastConflict');
  if (conflictNote && step === 2) {
    formError.textContent = conflictNote;
    sessionStorage.removeItem('spacebook:lastConflict');
  }

  focusApp();
}
