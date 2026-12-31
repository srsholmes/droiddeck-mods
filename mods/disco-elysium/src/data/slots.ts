/** The game's names of the places on the body, from head to hand. An unknown one goes last, under its own name. */
const names: Record<string, string> = {
  HAT: "Hat",
  GLASSES: "Glasses",
  NECK: "Neck",
  COAT: "Coat",
  JACKET: "Jacket",
  ARMOR: "Armour",
  SHIRT: "Shirt",
  GLOVES: "Gloves",
  PANTS: "Trousers",
  SHOES: "Shoes",
  HELDLEFT: "Left hand",
  HELDRIGHT: "Right hand",
};
const order = Object.keys(names);

export const slotName = (slot: string) => names[slot] ?? slot.charAt(0) + slot.slice(1).toLowerCase();
export const slotOrder = (slot: string) => (order.includes(slot) ? order.indexOf(slot) : order.length);
