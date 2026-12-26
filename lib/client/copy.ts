/** 複製文字；回傳 false 表示瀏覽器不允許，呼叫端要提供可手動選取的文字。 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 手機用區網 http 連線時沒有 Clipboard API，只剩這個舊方法可用。
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  }
}
