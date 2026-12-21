# Отчёт. Практическая работа № 8
ФИО: Шидловский Альберт Дмитриевич
Группа: 2024-ФГИиБ-ИС-1б
Дата: 2026-12-21
Репозиторий / commit: https://github.com/Alfaer1056/campusflow pr8

## 1. Архитектура

### Дерево проекта
```
Pr8new/
  data/                 # seed JSON (spaces, tariffs, services, bookings)
  server/index.js       # учебный API (не менять ради обхода правил)
  src/
    main.js             # точка входа: старт роутера и делегирование кликов
    router.js           # match / navigate / popstate / 404
    views/
      templates.js      # HTML-шаблоны экранов (дано)
      pages.js          # каталог, карточка, confirmation, history
      booking.js        # мастер 1–4, POST, 409
    state/draft.js      # черновик + localStorage spacebook:draft:v1
    domain/
      pricing.js        # чистый расчёт стоимости
      validation.js     # проверка шагов и guard
    services/api.js     # HTTP-адаптер (дан)
    styles/             # токены и UI
  tests/booking.spec.js # самостоятельные E2E
  screenshots/          # 320.png, 1440.png (+ Network 201/409)
  API.md, TEST-CASES.md, REPORT.md
```

### Таблица маршрутов
| URL | Экран | Источник данных |
|---|---|---|
| `/` | Главная | шаблон `home` |
| `/spaces` | Каталог | `GET /api/spaces` |
| `/spaces/:id` | Карточка | `GET /api/spaces/:id` |
| `/booking/:id/:step` | Мастер 1–4 | space + draft + services + tariffs + meta |
| `/confirmation/:id` | Успех | `GET /api/bookings/:id` |
| `/my-bookings` | История стенда | `GET /api/bookings` → `seed:false` |
| иное / неизвестный id | 404 | шаблон `notFound` |

### Где что хранится
| Сущность | Место |
|---|---|
| Черновик | `state/draft.js` + `localStorage` (`spacebook:draft:v1`, JSON + `version`) |
| Стоимость | только в памяти через `calculatePrice` |
| Ошибки шага | `validateStep` → `#form-error` / поля |
| Запрос POST | `disabled` на кнопке до завершения |
| Авторитетный total / занятость | сервер |

### Успешный сценарий
Каталог → карточка → мастер 1→2→3→4 → `POST` 201 → `/confirmation/:id` → черновик очищен → «Мои бронирования».

### Альтернатива: конфликт
Шаг 4 → `POST` 409 → черновик сохранён → шаг 2 → занятые интервалы + предложение свободного старта → повторный `POST` 201.

## 2. Пользовательский сценарий

- Черновик хранит параметры, не цену; F5 на шаге 3 восстанавливает данные.
- Прямой заход на шаг 4 без валидных шагов → `replaceState` на первый неполный.
- Смена помещения: новый id в URL, услуги фильтруются, `people` ограничивается по `capacity`.
- Отмена с `confirm` удаляет только черновик.

## 3. Бизнес-логика

`rent = rate × hours × (weekend ? 1.2 : 1)`; скидка 10% от `rent` при `hours ≥ 4`; `total = round(rent − discount + services)`.

Проверки (1200 ₽/ч): будни 3 ч → 3600; будни 4 ч → 4320; выходной 4 ч + проектор → 5684.

Конфликт полуоткрытых интервалов на сервере; клиент показывает 409 и не теряет черновик.

## 4. Тестирование

- `TEST-CASES.md`: T01–T16 отмечены OK.
- Скриншоты: `screenshots/320.png`, `screenshots/1440.png`.
- Network: 409 на комнате 2 / 12–14 fixture weekday; 201 на свободном слоте.
- E2E: `tests/booking.spec.js` — T05, T07, T10 → **3 passed** (`npm run test:e2e -- tests/booking.spec.js`).
- Сборка: `npm run build` → OK (`dist/` не коммитить).

## 5. Индивидуальное задание (если выдано)
Не выдавалось.

## 6. Вывод

Разделение на `router` / `state` / `domain` / `services` и односторонний поток «событие → state → render» упрощают поддержку и тестирование. В следующей версии я бы вынес занятые слоты в отдельный виджет и добавил `AbortController` для отмены устаревших `fetch`-запросов при быстром переключении экранов.