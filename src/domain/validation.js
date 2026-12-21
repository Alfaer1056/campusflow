function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00`);
  return !Number.isNaN(+d) && toDateKey(d) === value;
}

function toDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function todayKey(meta) {
  if (meta?.today && isValidDateString(meta.today)) return meta.today;
  return toDateKey(new Date());
}

/**
 * @returns {{valid:boolean, errors:Record<string,string>}}
 */
export function validateStep(step, draft, room, meta, tariffs = {
  openHour: 9,
  closeHour: 20,
  minHours: 1,
  maxHours: 8,
}) {
  const errors = {};
  if (!draft) return {valid: false, errors: {form: 'Нет данных черновика'}};

  if (step >= 1) {
    if (!room || draft.spaceId !== room.id) {
      errors.spaceId = 'Выберите помещение';
    }
  }

  if (step >= 2) {
    if (!isValidDateString(draft.date)) {
      errors.date = 'Укажите корректную дату';
    } else if (draft.date < todayKey(meta)) {
      errors.date = 'Дата не может быть раньше сегодняшнего дня';
    }

    if (!Number.isInteger(draft.startHour) || draft.startHour < tariffs.openHour || draft.startHour > 19) {
      errors.startHour = 'Начало: целое число часов с 9 до 19';
    }

    if (!Number.isInteger(draft.hours) || draft.hours < tariffs.minHours || draft.hours > tariffs.maxHours) {
      errors.hours = `Длительность: от ${tariffs.minHours} до ${tariffs.maxHours} часов`;
    } else if (Number.isInteger(draft.startHour) && draft.startHour + draft.hours > tariffs.closeHour) {
      errors.hours = 'Окончание не позже 20:00';
    }

    if (!room) {
      errors.people = 'Сначала выберите помещение';
    } else if (!Number.isInteger(draft.people) || draft.people < 1 || draft.people > room.capacity) {
      errors.people = `Участники: целое число от 1 до ${room.capacity}`;
    }
  }

  if (step >= 3) {
    if (!Array.isArray(draft.serviceIds)) {
      errors.serviceIds = 'Некорректный список услуг';
    } else {
      const unique = new Set(draft.serviceIds);
      if (unique.size !== draft.serviceIds.length) {
        errors.serviceIds = 'Услуги не должны повторяться';
      } else if (room && draft.serviceIds.some((id) => !room.services.includes(id))) {
        errors.serviceIds = 'Выбраны услуги, недоступные для помещения';
      }
    }
  }

  return {valid: Object.keys(errors).length === 0, errors};
}

/** Earliest step (1–3) that still fails; 4 means draft is ready for review. */
export function resolveGuardStep(draft, room, meta, tariffs) {
  for (const step of [1, 2, 3]) {
    const {valid} = validateStep(step, draft, room, meta, tariffs);
    if (!valid) return step;
  }
  return 4;
}
