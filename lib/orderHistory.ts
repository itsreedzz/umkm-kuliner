const STORAGE_KEY = "umkm-kuliner-orders";

export function getSavedInvoices(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function saveInvoiceToHistory(invoice: string): void {
  if (typeof window === "undefined") return;
  const current = getSavedInvoices().filter((i) => i !== invoice);
  const updated = [invoice, ...current].slice(0, 30);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}
