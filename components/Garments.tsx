import type { OutfitItem, PaletteColor } from "@/lib/shared/contracts";

// 依文字找不到對應顏色時，畫成虛線輪廓，不猜顏色。
const COLOR_WORDS: [RegExp, string][] = [
  [/奶油|米|杏|象牙/, "#F1E8D6"], [/白/, "#FBFBF8"], [/黑/, "#2E302F"], [/灰/, "#9C9B96"],
  [/深藍|海軍|藏青|丹寧/, "#2F4058"], [/藍/, "#6F8FAF"], [/橄欖|軍綠|卡其綠/, "#68715B"], [/綠/, "#5F8068"],
  [/酒紅/, "#6E2F38"], [/紅/, "#A8453F"], [/粉/, "#DDB3AF"], [/駝|卡其|焦糖/, "#B08B62"], [/棕|咖|褐/, "#6F5240"],
  [/深色/, "#4A504B"], [/黃|芥末/, "#D0A548"], [/橘|橙/, "#C9763F"], [/紫/, "#7D6A8C"],
];

export function colorFor(text: string, palette: PaletteColor[]): string | null {
  const exact = palette.find((color) => text.includes(color.colorName));
  if (exact) return exact.hex;
  // 「深藍或黑」取最先寫到的顏色。
  let best: { index: number; hex: string } | null = null;
  for (const [pattern, hex] of COLOR_WORDS) {
    const index = text.search(pattern);
    if (index !== -1 && (!best || index < best.index)) best = { index, hex };
  }
  return best?.hex ?? null;
}

const PATHS = {
  top: "M36 6 L12 18 L0 66 L19 71 L26 46 L25 104 H85 L84 46 L91 71 L110 66 L98 18 L74 6 Q55 24 36 6Z",
  pants: "M6 0 H64 L71 152 H42 L35 48 L28 152 H-1Z",
  skirt: "M12 0 H58 L78 118 Q35 128 -8 118Z",
  onepiece: "M38 4 L20 14 L6 58 L24 64 L32 44 L35 98 L8 238 Q55 250 102 238 L75 98 L78 44 L86 64 L104 58 L90 14 L72 4 Q55 24 38 4Z",
  outer: "M34 4 L12 16 L0 92 L18 96 L24 52 L22 132 H52 V34 L34 4Z M70 4 L92 16 L104 92 L86 96 L80 52 L82 132 H52 V34 L70 4Z",
  shoe: "M14 0 Q27 2 25 22 Q23 34 26 44 Q26 58 14 58 Q2 58 2 44 Q5 34 3 22 Q1 2 14 0Z M14 24 Q21 26 20 40 Q20 52 14 52 Q8 52 8 40 Q7 26 14 24Z",
  bag: "M4 24 H64 L70 78 H-2Z M18 24 V14 Q34 -8 50 14 V24",
  scarf: "M10 0 H46 V72 H10Z M28 0 V72 M14 72 V82 M21 72 V82 M28 72 V82 M35 72 V82 M42 72 V82",
  hat: "M14 30 Q14 4 34 4 Q54 4 54 30 Q70 34 70 40 H-2 Q-2 34 14 30Z",
};

function accessoryPath(name: string): string | null {
  if (/包|袋/.test(name)) return PATHS.bag;
  if (/巾/.test(name)) return PATHS.scarf;
  if (/帽/.test(name)) return PATHS.hat;
  return null;
}

/** 平鋪示意圖：只表達單品種類與配色，不是商品圖，也不是試穿結果。 */
export function Garments({ items, palette, label }: { items: OutfitItem[]; palette: PaletteColor[]; label: string }) {
  const find = (category: OutfitItem["category"]) => items.find((item) => item.category === category);
  const piece = (item: OutfitItem | undefined, d: string | null, x: number, y: number) => {
    if (!item || !d) return null;
    const fill = colorFor(item.color, palette);
    return (
      <path d={d} transform={`translate(${x} ${y})`} fill={fill ?? "none"} strokeDasharray={fill ? undefined : "4 4"} />
    );
  };
  const bottom = find("bottom");
  const accessory = find("accessory");
  const outer = find("outer");
  const lower = outer ? 178 : 100;

  return (
    <svg className="garments" viewBox="0 0 284 292" role="img" aria-label={label}>
      {piece(find("onepiece"), PATHS.onepiece, 18, 22)}
      {piece(bottom, bottom && /裙/.test(bottom.name) ? PATHS.skirt : PATHS.pants, 38, 126)}
      {piece(find("top"), PATHS.top, 18, 14)}
      {piece(outer, PATHS.outer, 160, 14)}
      {piece(accessory, accessory ? accessoryPath(accessory.name) : null, 142, lower)}
      {piece(find("shoes"), PATHS.shoe, 222, lower + 26)}
      {piece(find("shoes"), PATHS.shoe, 252, lower + 26)}
    </svg>
  );
}
