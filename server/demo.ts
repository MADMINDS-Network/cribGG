import type { InventoryItem, SlotAssignment } from '../shared/types';
import { DEFAULT_STYLE } from '../shared/room';
import { getRoomByOwner, saveRoom, upsertUser } from './db';

export const DEMO_STEAMID = '00000000000000000';

const R = {
  covert: { rarity: 'Covert', color: 'eb4b4b' },
  classified: { rarity: 'Classified', color: 'd32ce6' },
  restricted: { rarity: 'Restricted', color: '8847ff' },
  milspec: { rarity: 'Mil-Spec Grade', color: '4b69ff' },
  industrial: { rarity: 'Industrial Grade', color: '5e98d9' },
  gold: { rarity: 'Extraordinary', color: 'e4ae39' },
};

const raw: [string, keyof typeof R, string | null, string][] = [
  ['AK-47 | Redline', 'classified', 'Field-Tested', 'Rifle'],
  ['AWP | Asiimov', 'covert', 'Battle-Scarred', 'Sniper Rifle'],
  ['M4A1-S | Hyper Beast', 'covert', 'Minimal Wear', 'Rifle'],
  ['Desert Eagle | Blaze', 'restricted', 'Factory New', 'Pistol'],
  ['Glock-18 | Water Elemental', 'classified', 'Minimal Wear', 'Pistol'],
  ['USP-S | Kill Confirmed', 'covert', 'Field-Tested', 'Pistol'],
  ['★ Karambit | Doppler', 'gold', 'Factory New', 'Knife'],
  ['★ Sport Gloves | Vice', 'gold', 'Field-Tested', 'Gloves'],
  ['P90 | Asiimov', 'covert', 'Field-Tested', 'SMG'],
  ['MP9 | Starlight Protector', 'covert', 'Minimal Wear', 'SMG'],
  ['M4A4 | Neo-Noir', 'covert', 'Field-Tested', 'Rifle'],
  ['AWP | Neo-Noir', 'covert', 'Minimal Wear', 'Sniper Rifle'],
  ['Five-SeveN | Monkey Business', 'restricted', 'Factory New', 'Pistol'],
  ['Nova | Antique', 'restricted', 'Field-Tested', 'Shotgun'],
  ['SSG 08 | Dragonfire', 'covert', 'Field-Tested', 'Sniper Rifle'],
  ['FAMAS | Commemoration', 'classified', 'Minimal Wear', 'Rifle'],
  ['Galil AR | Chatterbox', 'covert', 'Well-Worn', 'Rifle'],
  ['Tec-9 | Fuel Injector', 'classified', 'Field-Tested', 'Pistol'],
  ['UMP-45 | Primal Saber', 'classified', 'Field-Tested', 'SMG'],
  ['MAC-10 | Neon Rider', 'covert', 'Minimal Wear', 'SMG'],
  ['P250 | See Ya Later', 'classified', 'Factory New', 'Pistol'],
  ['Sawed-Off | Kiss♥Love', 'milspec', 'Field-Tested', 'Shotgun'],
  ['Negev | Power Loader', 'restricted', 'Minimal Wear', 'Machinegun'],
  ['SG 553 | Integrale', 'classified', 'Field-Tested', 'Rifle'],
  ['CZ75-Auto | Victoria', 'classified', 'Minimal Wear', 'Pistol'],
  ['MP7 | Bloodsport', 'covert', 'Factory New', 'SMG'],
  ['XM1014 | Tranquility', 'restricted', 'Field-Tested', 'Shotgun'],
  ['Dual Berettas | Melondrama', 'restricted', 'Minimal Wear', 'Pistol'],
  ['R8 Revolver | Fade', 'restricted', 'Factory New', 'Pistol'],
  ['Sticker | Crown (Foil)', 'gold', null, 'Sticker'],
];

export const DEMO_ITEMS: InventoryItem[] = raw.map(([name, r, exterior, type], i) => ({
  id: `demo-${i + 1}`,
  name,
  marketName: exterior ? `${name} (${exterior})` : name,
  icon: `demo:${i + 1}`,
  ...R[r],
  exterior,
  type,
}));

/** Makes sure the demo user and a filled demo room exist, so /r/demo always works. */
export function seedDemo() {
  upsertUser({ steamid: DEMO_STEAMID, name: 'Demo Player', avatar: null });
  if (getRoomByOwner(DEMO_STEAMID)) return;
  const picks: [string, number][] = [
    ['back-1', 2], ['back-2', 1], ['back-3', 11], ['left-1', 0], ['left-2', 10], ['left-3', 3],
    ['right-1', 9], ['right-2', 19], ['right-3', 5], ['ped-1', 7], ['ped-2', 6], ['ped-3', 4],
  ];
  const slots: SlotAssignment[] = picks.map(([slot, i]) => ({ slot, item: DEMO_ITEMS[i] }));
  saveRoom(DEMO_STEAMID, 'demo', "Demo Player's crib", DEFAULT_STYLE, slots);
}
