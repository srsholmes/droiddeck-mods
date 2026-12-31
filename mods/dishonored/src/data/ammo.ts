/** What is shot, thrown or set. `key` is its name in the game's RPG.int, `icon` its picture in UI_ItemIcons_Large.upk. */
export const AMMO: Record<string, { name: string; key: string; icon: string }> = {
  bullet: { name: "Bullets", key: "Bullet", icon: "RegularBullets" },
  explosiveBullet: { name: "Explosive bullets", key: "Bullet_Explosive", icon: "ExplosiveBullets" },
  bolt: { name: "Bolts", key: "Arrow", icon: "CrossbowRegularBolt" },
  sleepDart: { name: "Sleep darts", key: "Arrow_Sleep", icon: "CrossbowSleepDart" },
  incendiaryBolt: { name: "Incendiary bolts", key: "Arrow_Flare", icon: "CrossbowFlareBolt" },
  explosiveBolt: { name: "Explosive bolts", key: "Arrow_Explosive", icon: "CrossbowFlareBolt" },
  springrazor: { name: "Springrazors", key: "SpringRazor", icon: "SpringRazor" },
  grenade: { name: "Grenades", key: "Grenade", icon: "CorvoGrenade" },
  stickyGrenade: { name: "Sticky grenades", key: "StickyGrenade", icon: "CorvoStickyGrenade" },
  arcMine: { name: "Arc mines", key: "ArcMine", icon: "SpringRazor" },
  chokedust: { name: "Chokedust", key: "FlashSmoke", icon: "CorvoGrenade" },
  stunMine: { name: "Stun mines", key: "ArcMineStun", icon: "SpringRazor" },
};
