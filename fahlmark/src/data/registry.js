// Zentrale Registrierungen mit stabilen IDs.
const regs = new Map();

export function registry(name) {
  if (regs.has(name)) return regs.get(name);
  const map = new Map();
  const r = {
    name,
    add(id, def) {
      if (!/^[a-z0-9_]+$/.test(id)) throw new Error(`[${name}] ungültige ID "${id}"`);
      if (map.has(id)) throw new Error(`[${name}] doppelte ID "${id}"`);
      map.set(id, Object.freeze({ id, ...def }));
      return r;
    },
    get(id) {
      const d = map.get(id);
      if (!d) throw new Error(`[${name}] unbekannte ID "${id}"`);
      return d;
    },
    has: (id) => map.has(id),
    all: () => [...map.values()],
    ids: () => [...map.keys()],
  };
  regs.set(name, r);
  return r;
}
export const allRegistries = () => [...regs.values()];

export const Items = registry('items');
export const Enemies = registry('enemies');
export const Skills = registry('skills');
export const Statuses = registry('statuses');
export const LootTables = registry('loot');
export const Terrains = registry('terrains');
export const Props = registry('props');
export const Places = registry('places');
export const Encounters = registry('encounters');
export const Dialogs = registry('dialogs');
export const SideQuests = registry('sidequests');
export const AudioEvents = registry('audio');
