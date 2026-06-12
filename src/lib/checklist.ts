/** Safety inspection checklist items (1.3 / 1.7). Shared by wizard + forms. */
export const CHECKLIST_ITEMS = [
  'tires',
  'brakes',
  'lights',
  'fluids',
  'wipers',
  'horn',
  'seatbelts',
  'registration_present',
] as const;

export type ChecklistItem = (typeof CHECKLIST_ITEMS)[number];

export function checklistLabel(item: string): string {
  return item.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}
