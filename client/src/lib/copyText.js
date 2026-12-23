/** Copies text and says whether it worked. Falls back to the older method where the clipboard API is blocked. */
export async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const back = document.activeElement;
    const box = document.createElement('textarea');
    box.value = value;
    box.setAttribute('readonly', '');
    box.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(box);
    box.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    box.remove();
    back?.focus?.({ preventScroll: true });
    if (!ok) window.dispatchEvent(new CustomEvent('briefcraft:copy-failed'));
    return ok;
  }
}
