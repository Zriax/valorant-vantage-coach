const LOCALE = "pt-BR";

export function fmtNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
export function fmtPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${fmtNumber(value, digits)}%`;
}
export function fmtDate(value: string | Date): string {
  return new Date(value).toLocaleDateString(LOCALE, { day: "2-digit", month: "2-digit", year: "numeric" });
}
export function fmtDateTime(value: string | Date): string {
  return new Date(value).toLocaleString(LOCALE, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function fmtShortDate(value: string | Date): string {
  return new Date(value).toLocaleDateString(LOCALE, { day: "2-digit", month: "2-digit" });
}
export function fmtDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
export function fmtFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${fmtNumber(bytes / 1024, 0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${fmtNumber(bytes / (1024 * 1024), 1)} MB`;
  return `${fmtNumber(bytes / (1024 * 1024 * 1024), 2)} GB`;
}
/** Converte uma data ISO para o valor aceito por <input type="datetime-local">. */
export function toDateTimeLocal(value: string | Date): string {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function errorMessage(error: unknown, fallback = "Algo deu errado. Tente novamente."): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const m = (error as { message?: unknown }).message;
    if (typeof m === "string" && m) return m;
  }
  return fallback;
}
