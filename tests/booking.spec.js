import {test, expect} from '@playwright/test';

test.describe('SpaceBook booking flows', () => {
  test('T05: черновик восстанавливается после F5 на шаге 3', async ({page}) => {
    await page.goto('/booking/2/1');
    await expect(page.getByRole('heading', {name: 'Оформление бронирования'})).toBeVisible();
    await page.getByRole('button', {name: 'Продолжить'}).click();

    await expect(page).toHaveURL(/\/booking\/2\/2$/);
    const meta = await page.request.get('/api/meta').then((r) => r.json());
    await page.locator('input[name="date"]').fill(meta.today);
    await page.locator('input[name="startHour"]').fill('10');
    await page.locator('input[name="hours"]').fill('3');
    await page.locator('input[name="people"]').fill('2');
    await page.getByRole('button', {name: 'Продолжить'}).click();

    await expect(page).toHaveURL(/\/booking\/2\/3$/);
    await expect(page.getByText('3600 ₽')).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/booking\/2\/3$/);
    await expect(page.getByText('3600 ₽')).toBeVisible();

    const draftRaw = await page.evaluate(() => localStorage.getItem('spacebook:draft:v1'));
    const draft = JSON.parse(draftRaw).draft;
    expect(draft.spaceId).toBe(2);
    expect(draft.startHour).toBe(10);
    expect(draft.hours).toBe(3);
    expect(draft.people).toBe(2);
  });

  test('T07: вчерашняя дата и выход за 20:00 блокируют переход', async ({page}) => {
    await page.goto('/booking/2/2');
    await expect(page.getByRole('heading', {name: 'Дата и время'})).toBeVisible();

    const yesterday = await page.evaluate(() => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });

    await page.locator('input[name="date"]').fill(yesterday);
    await page.locator('input[name="startHour"]').fill('9');
    await page.locator('input[name="hours"]').fill('1');
    await page.locator('input[name="people"]').fill('1');
    await page.getByRole('button', {name: 'Продолжить'}).click();
    await expect(page).toHaveURL(/\/booking\/2\/2$/);
    await expect(page.locator('#form-error')).not.toBeEmpty();

    const meta = await page.request.get('/api/meta').then((r) => r.json());
    await page.locator('input[name="date"]').fill(meta.today);
    await page.locator('input[name="startHour"]').fill('19');
    await page.locator('input[name="hours"]').fill('2');
    await page.locator('input[name="people"]').fill('1');
    await page.getByRole('button', {name: 'Продолжить'}).click();
    await expect(page).toHaveURL(/\/booking\/2\/2$/);
    await expect(page.locator('#form-error')).toContainText(/20:00|Окончание/i);
  });

  test('T10: конфликт 12–14 на fixture weekday возвращает на шаг 2', async ({page}) => {
    const meta = await page.request.get('/api/meta').then((r) => r.json());
    const weekday = meta.fixtureDates.weekday;

    await page.addInitScript((draft) => {
      localStorage.setItem('spacebook:draft:v1', JSON.stringify({version: 1, draft}));
    }, {
      spaceId: 2,
      date: weekday,
      startHour: 12,
      hours: 2,
      people: 2,
      serviceIds: [],
    });

    await page.goto('/booking/2/4');
    await expect(page.getByRole('button', {name: 'Подтвердить бронирование'})).toBeVisible();
    await page.getByRole('button', {name: 'Подтвердить бронирование'}).click();

    await expect(page).toHaveURL(/\/booking\/2\/2$/);
    await expect(page.locator('#form-error')).toContainText(/занято/i);
    await expect(page.locator('#form-error')).toContainText('12:00–14:00');
    const draftRaw = await page.evaluate(() => localStorage.getItem('spacebook:draft:v1'));
    expect(draftRaw).toBeTruthy();
  });
});
