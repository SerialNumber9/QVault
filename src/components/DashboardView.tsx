import { useState } from "react";
import {
  Archive,
  BarChart3,
  Clock,
  CopyCheck,
  Database,
  ExternalLink,
  Flame,
  FolderOpen,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "../api";
import type {
  AppSettings,
  CacheFolderItem,
  DashboardStats,
  ExplorerPreset,
  NavTab,
  QqDetectionResult,
} from "../types";
import {
  formatBytes,
  formatDateTime,
  getCategoryMeta,
  getClientVersionLabel,
} from "../utils/format";

interface DashboardViewProps {
  stats: DashboardStats | null;
  detection: QqDetectionResult | null;
  settings: AppSettings | null;
  scanning: boolean;
  onScan: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenExplorer: (preset: ExplorerPreset) => void;
  onRefresh: () => void;
  onNotify: (msg: string, type?: "info" | "success" | "error") => void;
}

export function DashboardView({
  stats,
  detection,
  settings,
  scanning,
  onScan,
  onNavigate,
  onOpenExplorer,
  onRefresh,
  onNotify,
}: DashboardViewProps) {
  const [cacheItems, setCacheItems] = useState<CacheFolderItem[] | null>(null);
  const [selectedCaches, setSelectedCaches] = useState<Set<string>>(new Set());
  const [scanningCache, setScanningCache] = useState(false);
  const [cleaningCache, setCleaningCache] = useState(false);

  const totalCatSize =
    stats?.categories.reduce((acc, c) => acc + c.total_size, 0) ?? 0;

  const monthly = stats?.monthly_trend ?? [];
  const maxMonthBytes = Math.max(
    1,
    ...monthly.map((m) => m.qq_bytes + m.archived_bytes)
  );

  // Storage Health Donut Ring
  const archivedBytes = stats?.archived_size ?? 0;
  const qqBytes = stats?.qq_size ?? 0;
  const quarantineBytes = stats?.quarantined_size ?? 0;
  const totalRingBytes = Math.max(1, archivedBytes + qqBytes + quarantineBytes);
  const archivedPct = Math.round((archivedBytes / totalRingBytes) * 100);
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const segArchived = (archivedBytes / totalRingBytes) * circumference;
  const segQq = (qqBytes / totalRingBytes) * circumference;
  const segQuarantine = (quarantineBytes / totalRingBytes) * circumference;

  const handleScanCaches = async () => {
    setScanningCache(true);
    try {
      const items = await api.scanQqCaches();
      setCacheItems(items);
      setSelectedCaches(new Set(items.map((i) => i.path)));
      if (items.length === 0) {
        onNotify("当前 QQ / QQNT 目录非常干净，没有可清理的临时缓存", "info");
      }
    } catch (err) {
      onNotify(`扫描缓存失败：${String(err)}`, "error");
    } finally {
      setScanningCache(false);
    }
  };

  const toggleCache = (path: string) => {
    setSelectedCaches((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleCleanCaches = async () => {
    if (selectedCaches.size === 0) return;
    setCleaningCache(true);
    try {
      const res = await api.cleanQqCaches(Array.from(selectedCaches));
      onNotify(
        `缓存清理完成：释放 ${formatBytes(res.freed_bytes)}（清理 ${res.cleaned_files} 个临时缓存文件）`,
        "success"
      );
      await handleScanCaches();
      onRefresh();
    } catch (err) {
      onNotify(`缓存清理失败：${String(err)}`, "error");
    } finally {
      setCleaningCache(false);
    }
  };

  const selectedCacheTotal = (cacheItems ?? [])
    .filter((c) => selectedCaches.has(c.path))
    .reduce((acc, c) => acc + c.size_bytes, 0);

  return (
    <>
      <div className="page-header">
        <div>
          <p className="page-desc">
            统一索引 QQNT 9.9+ / 经典 QQ / TIM 接收文件、手机传文件与归档文件库
            {stats?.last_scan_at
              ? ` · 上次扫描 ${formatDateTime(stats.last_scan_at)}`
              : " · 尚未执行扫描"}
            {stats?.last_auto_archive_at
              ? ` · 上次自动归档 ${formatDateTime(stats.last_auto_archive_at)}`
              : ""}
          </p>
        </div>
        <div className="header-actions">
          <button
            className="btn"
            onClick={() => onNavigate("archive")}
            disabled={!stats || stats.overdue_files === 0}
          >
            <Archive size={15} />
            立即归档 ({stats?.overdue_files ?? 0})
          </button>
          <button
            className="btn btn-primary"
            onClick={onScan}
            disabled={scanning}
          >
            <RefreshCw size={15} className={scanning ? "spin" : ""} />
            {scanning ? "扫描中..." : "立即扫描"}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards (Interactive Drill-Down) */}
      <div className="stats-grid">
        <div
          className="stat-card"
          title="点击查看全部 QQ 原目录文件"
          onClick={() => onOpenExplorer({ location_status: "qq" })}
        >
          <div className="stat-top">
            <span>QQ 原目录文件</span>
            <HardDrive size={16} color="#0099ff" />
          </div>
          <div className="stat-value">
            {formatBytes(stats?.qq_size ?? 0)}
          </div>
          <div className="stat-sub">
            {stats?.qq_files ?? 0} 个文件 · 已建全文索引{" "}
            {stats?.content_indexed_files ?? 0} 份
          </div>
        </div>

        <div
          className="stat-card"
          title="点击前往超期文件自动归档"
          onClick={() => onNavigate("archive")}
        >
          <div className="stat-top">
            <span>
              超期待移出 (&gt;{settings?.overdue_days ?? 30}天)
            </span>
            <Clock size={16} color="#ff9f1c" />
          </div>
          <div className="stat-value" style={{ color: "var(--warning-text)" }}>
            {formatBytes(stats?.overdue_size ?? 0)}
          </div>
          <div className="stat-sub">
            {stats?.overdue_files ?? 0} 个文件建议移出 QQ 瘦身
          </div>
        </div>

        <div
          className="stat-card"
          title="点击查看全部已归档文件"
          onClick={() => onOpenExplorer({ location_status: "archived" })}
        >
          <div className="stat-top">
            <span>已归档文件库</span>
            <Database size={16} color="#00b8a9" />
          </div>
          <div className="stat-value" style={{ color: "var(--qq-teal)" }}>
            {formatBytes(stats?.archived_size ?? 0)}
          </div>
          <div className="stat-sub">
            {stats?.archived_files ?? 0} 个安全归档 · 永久脱离 QQ 清理风险
          </div>
        </div>

        <div
          className="stat-card"
          title="点击前往硬链接无损去重中心"
          onClick={() => onNavigate("dedup")}
        >
          <div className="stat-top">
            <span>可无损去重空间</span>
            <CopyCheck size={16} color="#ff4d4f" />
          </div>
          <div className="stat-value" style={{ color: "var(--danger)" }}>
            {formatBytes(stats?.duplicate_reclaimable_size ?? 0)}
          </div>
          <div className="stat-sub">
            {stats?.duplicate_groups ?? 0} 组完全相同文件（支持 NTFS 硬链接）
          </div>
        </div>
      </div>

      {/* Visual Analytics Row: Monthly Trend + Storage Health Ring */}
      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <BarChart3 size={16} color="var(--accent)" />
              近 {Math.max(1, monthly.length)} 个月 QQ 文件增长趋势
            </h3>
            <div style={{ display: "flex", gap: 12, fontSize: 11.5, color: "var(--text-muted)" }}>
              <span>
                <span className="legend-dot" style={{ background: "#0099ff" }} />
                QQ 原目录
              </span>
              <span>
                <span className="legend-dot" style={{ background: "#00b8a9" }} />
                已归档
              </span>
            </div>
          </div>

          {monthly.length > 0 ? (
            <div style={{ width: "100%", overflowX: "auto" }}>
              <svg
                viewBox={`0 0 ${Math.max(420, monthly.length * 40 + 24)} 185`}
                style={{ width: "100%", height: 185, display: "block" }}
              >
                {[0.25, 0.5, 0.75, 1].map((ratio) => (
                  <line
                    key={ratio}
                    x1={8}
                    x2={Math.max(420, monthly.length * 40 + 24) - 8}
                    y1={150 - ratio * 124}
                    y2={150 - ratio * 124}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                ))}
                {monthly.map((m, idx) => {
                  const total = m.qq_bytes + m.archived_bytes;
                  const totalH = Math.max(4, (total / maxMonthBytes) * 122);
                  const archH = total > 0 ? (m.archived_bytes / total) * totalH : 0;
                  const qqH = totalH - archH;
                  const x = 16 + idx * 40;
                  const barW = 20;
                  return (
                    <g key={m.month}>
                      <title>
                        {`${m.month}\n共 ${m.file_count} 个文件 · ${formatBytes(total)}\nQQ 原目录：${formatBytes(m.qq_bytes)}\n已归档：${formatBytes(m.archived_bytes)}`}
                      </title>
                      {archH > 0 && (
                        <rect
                          x={x}
                          y={150 - archH}
                          width={barW}
                          height={archH}
                          rx={3}
                          fill="#00b8a9"
                        />
                      )}
                      {qqH > 0 && (
                        <rect
                          x={x}
                          y={150 - archH - qqH}
                          width={barW}
                          height={qqH}
                          rx={3}
                          fill="#0099ff"
                        />
                      )}
                      <text
                        x={x + barW / 2}
                        y={170}
                        textAnchor="middle"
                        fontSize="10"
                        fill="var(--text-muted)"
                      >
                        {m.month.slice(2)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <div className="empty-state">
              <span>扫描后即可呈现近 12 个月文件体积趋势图</span>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <ShieldCheck size={16} color="var(--qq-teal)" />
              存储归档健康度 & 渠道分布
            </h3>
            <span className="tag-pill">
              总纳管 {formatBytes(stats?.total_size ?? 0)}
            </span>
          </div>

          <div className="ring-layout">
            <svg width="124" height="124" viewBox="0 0 132 132">
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="var(--bg-subtle)"
                strokeWidth="14"
              />
              {stats && stats.total_size > 0 && (
                <>
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="#00b8a9"
                    strokeWidth="14"
                    strokeDasharray={`${segArchived} ${circumference}`}
                    strokeDashoffset={0}
                    transform="rotate(-90 66 66)"
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="#0099ff"
                    strokeWidth="14"
                    strokeDasharray={`${segQq} ${circumference}`}
                    strokeDashoffset={-segArchived}
                    transform="rotate(-90 66 66)"
                  />
                  {segQuarantine > 0.5 && (
                    <circle
                      cx="66"
                      cy="66"
                      r={radius}
                      fill="none"
                      stroke="#ff9f1c"
                      strokeWidth="14"
                      strokeDasharray={`${segQuarantine} ${circumference}`}
                      strokeDashoffset={-(segArchived + segQq)}
                      transform="rotate(-90 66 66)"
                    />
                  )}
                </>
              )}
              <text
                x="66"
                y="62"
                textAnchor="middle"
                fontSize="20"
                fontWeight="700"
                fill="var(--text-primary)"
              >
                {archivedPct}%
              </text>
              <text
                x="66"
                y="80"
                textAnchor="middle"
                fontSize="11"
                fill="var(--text-muted)"
              >
                已归档占比
              </text>
            </svg>

            <div className="ring-legend">
              <div className="ring-legend-row">
                <span>
                  <span className="legend-dot" style={{ background: "#00b8a9" }} />
                  已归档文件库
                </span>
                <strong className="num">{formatBytes(archivedBytes)}</strong>
              </div>
              <div className="ring-legend-row">
                <span>
                  <span className="legend-dot" style={{ background: "#0099ff" }} />
                  QQ 原目录留存
                </span>
                <strong className="num">{formatBytes(qqBytes)}</strong>
              </div>
              <div className="ring-legend-row">
                <span>
                  <span className="legend-dot" style={{ background: "#ff9f1c" }} />
                  安全隔离区
                </span>
                <strong className="num">{formatBytes(quarantineBytes)}</strong>
              </div>

              {stats && stats.channels && stats.channels.length > 0 && (
                <div className="channel-grid" style={{ marginTop: 4 }}>
                  {stats.channels.slice(0, 4).map((ch) => (
                    <button
                      key={ch.channel}
                      type="button"
                      className="channel-tile"
                      title={`点击按「${ch.label}」筛选检索`}
                      onClick={() =>
                        onOpenExplorer({ source_channel: ch.channel })
                      }
                    >
                      <span
                        style={{
                          fontSize: 11,
                          color: "var(--text-muted)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {ch.label}
                      </span>
                      <span
                        className="num"
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: "var(--text-primary)",
                        }}
                      >
                        {formatBytes(ch.total_size)} · {ch.count}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Big Files Hunter + QQ Safe Cache Cleaner */}
      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Flame size={16} color="var(--danger)" />
              大文件空间猎手（Top 8）
            </h3>
            <button
              className="btn btn-sm"
              onClick={() => onOpenExplorer({})}
            >
              全部文件
            </button>
          </div>
          {stats && stats.top_largest_files.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {stats.top_largest_files.map((f) => {
                const cat = getCategoryMeta(f.category);
                return (
                  <div key={f.id} className="big-file-row">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="file-name-main" title={f.file_name}>
                        {f.file_name}
                      </div>
                      <div className="file-path-sub">
                        <span style={{ color: cat.color }}>{cat.label}</span>
                        {" · "}
                        {f.source_label}
                        {" · "}
                        {f.location_status === "qq" ? "QQ 原目录" : "已归档"}
                      </div>
                    </div>
                    <strong className="num" style={{ fontSize: 12.5 }}>
                      {formatBytes(f.size_bytes)}
                    </strong>
                    <div style={{ display: "flex", gap: 2 }}>
                      <button
                        className="btn btn-ghost"
                        title="打开文件"
                        onClick={() =>
                          api
                            .openFile(f.current_path)
                            .catch((e) => onNotify(String(e), "error"))
                        }
                      >
                        <ExternalLink size={14} />
                      </button>
                      <button
                        className="btn btn-ghost"
                        title="定位目录"
                        onClick={() =>
                          api
                            .revealInExplorer(f.current_path)
                            .catch((e) => onNotify(String(e), "error"))
                        }
                      >
                        <FolderOpen size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <span>暂无大文件记录</span>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Sparkles size={16} color="var(--warning)" />
              QQ / QQNT 安全缓存瘦身
            </h3>
            <button
              className="btn btn-sm"
              onClick={handleScanCaches}
              disabled={scanningCache}
            >
              <RefreshCw size={13} className={scanningCache ? "spin" : ""} />
              {scanningCache ? "扫描中..." : "扫描可清理缓存"}
            </button>
          </div>
          <p className="form-hint" style={{ marginTop: 0, marginBottom: 10 }}>
            仅扫描 <code>nt_temp</code>、<code>nt_data\Cache</code>、
            <code>CrashDump</code>、<code>Upgrade</code>、
            <code>AppWebCache</code>{" "}
            等可安全重建的临时目录，绝不触碰 <code>nt_db</code>、
            <code>FileRecv</code> 与 <code>MobileFile</code>。
          </p>

          {cacheItems === null ? (
            <div className="empty-state" style={{ padding: "24px 12px" }}>
              <Sparkles size={26} />
              <span>点击右上角「扫描可清理缓存」评估 C 盘可释放空间</span>
            </div>
          ) : cacheItems.length === 0 ? (
            <div className="empty-state" style={{ padding: "24px 12px" }}>
              <ShieldCheck size={26} color="var(--qq-teal)" />
              <span>当前 QQ 缓存目录很干净，暂无需要清理的冗余缓存</span>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {cacheItems.map((c) => (
                <label
                  key={c.path}
                  className="big-file-row"
                  style={{ cursor: "pointer" }}
                >
                  <input
                    type="checkbox"
                    checked={selectedCaches.has(c.path)}
                    onChange={() => toggleCache(c.path)}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="file-name-main">
                      {c.category_label} · {c.account_name}
                    </div>
                    <div className="file-path-sub" title={c.path}>
                      {c.file_count} 个缓存项 · {c.safety_note}
                    </div>
                  </div>
                  <strong className="num" style={{ color: "var(--warning-text)" }}>
                    {formatBytes(c.size_bytes)}
                  </strong>
                </label>
              ))}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: 6,
                }}
              >
                <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                  已选释放：<strong>{formatBytes(selectedCacheTotal)}</strong>
                </span>
                <button
                  className="btn btn-warning btn-sm"
                  disabled={cleaningCache || selectedCaches.size === 0}
                  onClick={handleCleanCaches}
                >
                  <Trash2 size={14} />
                  {cleaningCache ? "清理中..." : "安全清理选中缓存"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Detected QQ Accounts + Category Distribution */}
      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">已识别 QQ / TIM 账号与目录</h3>
            <span className="tag-pill">
              {detection?.accounts.length ?? 0} 个账号
            </span>
          </div>

          {detection && detection.accounts.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {detection.accounts.map((acc) => {
                const verBadge = getClientVersionLabel(acc.version);
                return (
                  <div key={acc.root_path} className="account-item">
                    <div className="account-top">
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <strong>{acc.display_name}</strong>
                        <span className={`badge ${verBadge.className}`}>
                          {verBadge.label}
                        </span>
                      </div>
                      <span className="num" style={{ fontWeight: 600 }}>
                        {formatBytes(acc.total_size)}
                      </span>
                    </div>
                    <div className="file-path-sub" title={acc.root_path}>
                      {acc.root_path}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: 14,
                        fontSize: 12,
                        color: "var(--text-secondary)",
                      }}
                    >
                      <span>接收文件：{acc.file_count} 个</span>
                      <span>聊天视频：{acc.video_count} 个</span>
                      <span>纳管目录：{acc.file_dirs.length} 个</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <FolderOpen size={30} />
              <div>未自动检测到 QQ / TIM 聊天文件目录</div>
              <button
                className="btn btn-sm"
                onClick={() => onNavigate("settings")}
              >
                前往设置手动添加目录
              </button>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">文件类型空间分布（点击直达筛选）</h3>
            <span className="tag-pill">
              总计 {stats?.total_files ?? 0} 个文件
            </span>
          </div>

          {stats && stats.categories.length > 0 ? (
            <div className="cat-list">
              {stats.categories.map((c) => {
                const meta = getCategoryMeta(c.category);
                const pct =
                  totalCatSize > 0
                    ? Math.max(2, Math.round((c.total_size / totalCatSize) * 100))
                    : 0;
                return (
                  <div
                    key={c.category}
                    className="cat-row clickable"
                    title={`点击检索全部「${meta.label}」文件`}
                    onClick={() => onOpenExplorer({ category: c.category })}
                  >
                    <div className="cat-row-top">
                      <span style={{ fontWeight: 500 }}>
                        {meta.label} ({c.count})
                      </span>
                      <span className="num" style={{ color: "var(--text-secondary)" }}>
                        {formatBytes(c.total_size)} · {pct}%
                      </span>
                    </div>
                    <div className="cat-bar-bg">
                      <div
                        className="cat-bar-fill"
                        style={{ width: `${pct}%`, background: meta.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <span>暂无分类数据</span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
