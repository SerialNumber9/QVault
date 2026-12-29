export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDateTime(unixSec: number | null | undefined): string {
  if (!unixSec) return "—";
  const d = new Date(unixSec * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export function formatDate(unixSec: number | null | undefined): string {
  if (!unixSec) return "—";
  const d = new Date(unixSec * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Harmonized with QQNT 9.9+ brand functional palette
export const CATEGORY_META: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  document: { label: "文档", color: "#0099ff", bg: "rgba(0, 153, 255, 0.12)" },
  spreadsheet: { label: "表格", color: "#00b8a9", bg: "rgba(0, 184, 169, 0.13)" },
  presentation: { label: "演示文稿", color: "#ff9f1c", bg: "rgba(255, 159, 28, 0.14)" },
  archive: { label: "压缩包", color: "#6366f1", bg: "rgba(99, 102, 241, 0.13)" },
  video: { label: "视频", color: "#ff4d4f", bg: "rgba(255, 77, 79, 0.12)" },
  image: { label: "图片", color: "#06b6d4", bg: "rgba(6, 182, 212, 0.13)" },
  audio: { label: "音频", color: "#f97316", bg: "rgba(249, 115, 22, 0.13)" },
  code_or_installer: {
    label: "代码与安装包",
    color: "#3b82f6",
    bg: "rgba(59, 130, 246, 0.13)",
  },
  other: { label: "其他", color: "#8c8c8c", bg: "rgba(140, 140, 140, 0.13)" },
};

export function getCategoryMeta(key: string) {
  return CATEGORY_META[key] ?? CATEGORY_META.other;
}

export function getLocationBadge(status: string): {
  label: string;
  className: string;
} {
  switch (status) {
    case "qq":
      return { label: "QQ 原目录", className: "badge-qq" };
    case "archived":
      return { label: "已归档", className: "badge-archived" };
    case "quarantined":
      return { label: "隔离区", className: "badge-quarantine" };
    default:
      return { label: status, className: "badge-neutral" };
  }
}

export function getClientVersionLabel(version: string): {
  label: string;
  className: string;
} {
  switch (version) {
    case "qqnt":
      return { label: "QQNT 9.9+", className: "badge-qq" };
    case "tim":
      return { label: "TIM 办公版", className: "badge-tim" };
    default:
      return { label: "经典 QQ", className: "badge-neutral" };
  }
}
