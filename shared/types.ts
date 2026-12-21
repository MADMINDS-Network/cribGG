export interface InventoryItem {
  /** Steam asset id (unique per copy of an item). */
  id: string;
  name: string;
  marketName: string;
  /** Steam economy icon path, or "demo:<seed>" for demo items. */
  icon: string;
  /** Rarity colour as hex without '#'. */
  color: string;
  rarity: string;
  exterior: string | null;
  type: string;
}

export interface SlotAssignment {
  slot: string;
  item: InventoryItem;
}

export interface RoomStyle {
  theme: string;
  wall: string;
  floor: 'wood' | 'concrete' | 'checker' | 'carpet';
  accent: string;
}

export interface Room {
  slug: string;
  ownerName: string;
  ownerAvatar: string | null;
  title: string;
  style: RoomStyle;
  slots: SlotAssignment[];
  updatedAt: number;
}

export interface Me {
  steamid: string;
  name: string;
  avatar: string | null;
  demo: boolean;
}
