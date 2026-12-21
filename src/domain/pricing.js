/**
 * Pure price breakdown. Does not touch DOM or storage.
 * rent = rate * hours * dayFactor
 * discount = 10% of rent when hours >= discountFromHours (after weekend markup)
 * total = round(rent - discount + services)
 */
export function calculatePrice(room, draft, services, tariffs) {
  if (!room || !draft || !tariffs) {
    return {ok: false, rent: 0, discount: 0, extras: 0, total: null};
  }

  const hours = Number(draft.hours);
  const date = draft.date;
  if (!Number.isInteger(hours) || hours < 1 || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return {ok: false, rent: 0, discount: 0, extras: 0, total: null};
  }

  const day = new Date(`${date}T12:00:00`);
  if (Number.isNaN(+day)) {
    return {ok: false, rent: 0, discount: 0, extras: 0, total: null};
  }

  const weekend = [0, 6].includes(day.getDay());
  const factor = weekend ? tariffs.weekendFactor : 1;
  const rent = room.hourlyRate * hours * factor;
  const discount = hours >= tariffs.discountFromHours ? rent * tariffs.discountRate : 0;
  const selected = Array.isArray(draft.serviceIds) ? draft.serviceIds : [];
  const catalog = Array.isArray(services) ? services : [];
  const extras = catalog
    .filter((service) => selected.includes(service.id))
    .reduce((sum, service) => sum + service.price, 0);
  const total = Math.round(rent - discount + extras);

  return {
    ok: true,
    rent,
    discount,
    extras,
    total,
    weekend,
  };
}
