import { getReview } from './review-store.js?v=2';

export const seriesNote = 'These are separate original paintings of the same or a closely related composition. Brushstrokes, color and small details vary. Choose the exact painting by its photo, or ask us for full-resolution photos before ordering.';
export function skuFor(id) { return 'OW-' + id.toUpperCase(); }

export async function stockGroups(products, include) {
  const { groups } = await getReview();
  const byId = new Map(products.map((p) => [p.id, p]));
  const series = groups.map((group) => ({
    ...group,
    units: group.items.filter((id) => typeof id === 'string').map((id) => byId.get(id)).filter(Boolean),
  })).map((group) => ({ ...group, available: group.units.filter(include) }));
  const lookup = new Map();
  for (const group of series) for (const unit of group.units) lookup.set(unit.id, group);
  return { series, lookup };
}
