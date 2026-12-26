import type { Preferences } from "./contracts";
import { BUDGETS, FITS, GOALS, OCCASIONS, SEASONS, STYLES } from "./labels";

/** 使用者自己帶去 AI 用的提示詞；規則取自 docs/04，改寫成對話用語。 */
export function buildPrompt(preferences: Preferences): string {
  return `請當我的個人穿搭顧問，用台灣繁體中文回答。我會附上一張全身照；照片中的人已成年，而且是我本人，或已同意我這樣使用。

【我的偏好】
${preferenceLines(preferences).join("\n")}

如果我還沒附上照片，請先請我附上。如果有多個人、沒拍到全身，或衣服被擋住看不清楚，請告訴我怎麼重拍，先不要給建議。

【第一步：三套搭配】
1. 用兩三句話說明照片裡看得到的衣服、版型和顏色，再給我 2 到 5 個馬上能做的調整。
2. 給我三套明顯不同的完整搭配。每套列出上衣加下身（或洋裝）、鞋、配件，需要時加外套，並寫出顏色、版型或材質、怎麼穿、為什麼這樣搭，以及一個替代方案。
3. 推薦 3 到 5 個好搭的顏色，附色名和色碼。這是衣服配色，不是個人色彩診斷。
4. 列出 3 到 6 項衣櫃與購物清單，每項附上可以直接拿去搜尋的關鍵字，並先告訴我衣櫃裡有什麼可以代替。
最後問我想看哪一套穿上後的樣子，等我選好再做第二步。

【第二步：穿上後的示意圖】
我選好後，請用我附的照片生成一張圖片：
- 只把衣服、鞋子和配件換成我選的那一套。
- 臉、髮型、膚色、體型、姿勢和背景都維持原樣，不要美化、變瘦或變年輕。
- 只穿一般日常服裝，不要泳裝、內衣或暴露的款式。
- 從頭到鞋子都要入鏡。
- 附上一句說明：這是 AI 示意圖，不代表實際合身度。
如果無法確定照片中的人已成年，請不要生成圖片。如果你不能生成圖片，請直接說，並改成詳細描述這套穿起來的樣子，不要假裝已經生成。

【請遵守】
- 只談衣服和搭配。不要評論身材，也不要猜測體重、尺寸、年齡、健康、族裔或其他個人特徵。
- 不要用「顯瘦」「遮缺點」這類說法，也不要給減重建議。
- 直線、波浪、自然等骨架分類只能當成剪裁試穿的參考；看不出來就說看不出來。
- 不要編造品牌、商品、網址、庫存或實際售價。`;
}

type Options = readonly (readonly [string, string])[];

function preferenceLines(preferences: Preferences): string[] {
  const line = (name: string, options: Options, values: string[]) => {
    const labels = options.filter(([value]) => value !== "no_preference" && values.includes(value)).map(([, label]) => label);
    return labels.length ? [`- ${name}：${labels.join("、")}`] : [];
  };
  const notes = preferences.notes.trim();
  const lines = [
    ...line("場合", OCCASIONS, [preferences.occasion]),
    ...line("風格", STYLES, preferences.styles),
    ...line("版型", FITS, [preferences.fit]),
    ...line("季節", SEASONS, [preferences.season]),
    ...(preferences.budget === "closet_first"
      ? ["- 預算：優先用我現有的衣服重新搭配，不要估價"]
      : line("每套新購的總預算", BUDGETS, [preferences.budget])),
    ...line("想改善的地方", GOALS, preferences.goals),
    ...(notes ? [`- 穿著限制或其他需求：${notes}`] : []),
  ];
  return lines.length ? lines : ["- 沒有特別指定，請給我三個不同方向比較"];
}
