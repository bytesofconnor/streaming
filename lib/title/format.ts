const QUALITY = ["4k", "2160", "1080", "hdrip", "720", "hd", "sd", "ts", "cam"];

export function qualityRank(value?: string | null): number {
  const key = (value || "").toLowerCase();
  const index = QUALITY.findIndex((item) => key.includes(item));
  return index === -1 ? QUALITY.length : index;
}

/** Badge text for a catalog quality string. Unknown values stay as stored. */
export function qualityLabel(value?: string | null): string | undefined {
  if (!value || !value.trim()) return undefined;
  const key = value.toLowerCase();
  if (key.includes("cam")) return "CAM";
  if (key.includes("4k") || key.includes("2160")) return "4K";
  if (key.includes("1080")) return "1080p";
  if (key.includes("hdrip") || key.includes("720") || key === "hd" || key.includes("hd")) return "HD";
  if (key === "sd" || key.includes("sd")) return "SD";
  return value.trim();
}

export function watchPhrase(title: string, year: number | null | undefined): string {
  const name = title.trim();
  return year ? `${name} ${year}` : name;
}

export function formatRelease(value?: string | null): string | undefined {
  if (!value) return undefined;
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (day) {
    const date = new Date(Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3])));
    return new Intl.DateTimeFormat("en", {
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  }
  const month = /^(\d{4})-(\d{2})$/.exec(value);
  if (month) {
    const date = new Date(Date.UTC(Number(month[1]), Number(month[2]) - 1, 1));
    return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
  }
  if (/^\d{4}$/.test(value)) return value;
  return undefined;
}

export function languageName(code?: string | null): string | undefined {
  if (!code || !code.trim()) return undefined;
  const trimmed = code.trim();
  if (trimmed.length > 3 && !/^[a-z]{2,3}(-[a-z0-9]+)*$/i.test(trimmed)) return trimmed;
  try {
    const name = new Intl.DisplayNames(["en"], { type: "language" }).of(trimmed);
    if (name && name.toLowerCase() !== trimmed.toLowerCase()) return name;
  } catch {
    return undefined;
  }
  return undefined;
}

export function formatVotes(votes?: number): string | undefined {
  if (typeof votes !== "number" || !Number.isFinite(votes) || votes <= 0) return undefined;
  return `${Math.round(votes).toLocaleString("en-US")} votes`;
}

export function ratingNumber(value?: number | null): string | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);
}
