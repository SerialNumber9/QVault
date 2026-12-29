import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CopyCheck,
  FolderOpen,
  Link2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { api } from "../api";
import type { DedupSummary, FileRecord } from "../types";
import {
  formatBytes,
  formatDateTime,
  getCategoryMeta,
  getLocationBadge,
} from "../utils/format";

interface DedupViewProps {
  refreshSignal: number;
  onDataChanged: () => void;
  onNotify: (msg: string, type?: "info" | "success" | "error") => void;
}

export function DedupView({
  refreshSignal,
  onDataChanged,
  onNotify,
}: DedupViewProps) {
  const [subTab, setSubTab] = useState<"duplicates" | "quarantine">("duplicates");
  const [scope, setScope] = useState<"all" | "qq" | "archived">("all");
  const [summary, setSummary] = useState<DedupSummary | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);

  const [quarantined, setQuarantined] = useState<FileRecord[]>([]);
  const [qSelectedIds, setQSelectedIds] = useState<Set<number>>(new Set());

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, qFiles] = await Promise.all([
        api.findDuplicates(scope),
        api.listQuarantinedFiles(),
      ]);
      setSummary(res);
      setQuarantined(qFiles);
      const defaults = new Set<number>();
      for (const g of res.groups) {
        for (const item of g.items) {
          if (!item.recommended_keep && !item.already_hardlinked) {
            defaults.add(item.file_id);
          }
        }
      }
      setSelectedIds(defaults);
      setQSelectedIds(new Set());
    } catch (err) {
      onNotify(`加载重复文件失败：${String(err)}`, "error");
    } finally {
      setLoading(false);
    }
  }, [scope, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshSignal]);

  const toggleItem = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCleanup = async (action: "hardlink" | "quarantine" | "trash") => {
    if (selectedIds.size === 0) return;
    setActing(true);
    try {
      const res = await api.cleanupDuplicates(Array.from(selectedIds), action);
      const label =
        action === "hardlink"
          ? "硬链接无损去重"
          : action === "quarantine"
          ? "移入隔离区"
          : "移入回收站";
      onNotify(
        `${label}完成：处理 ${res.processed_count} 个副本，释放 ${formatBytes(res.freed_bytes)}${
          res.failed_count > 0 ? `，失败 ${res.failed_count} 个` : ""
        }`,
        res.failed_count > 0 ? "error" : "success"
      );
      await loadData();
      onDataChanged();
    } catch (err) {
      onNotify(`去重失败：${String(err)}`, "error");
    } finally {
      setActing(false);
    }
  };

  const handleRestoreQuarantine = async () => {
    if (qSelectedIds.size === 0) return;
    setActing(true);
    try {
      const res = await api.restoreQuarantined(Array.from(qSelectedIds));
      onNotify(
        `已恢复 ${res.processed_count} 个隔离文件到原路径`,
        res.failed_count > 0 ? "error" : "success"
      );
      await loadData();
      onDataChanged();
    } catch (err) {
      onNotify(`恢复失败：${String(err)}`, "error");
    } finally {
      setActing(false);
    }
  };

  const handlePurgeQuarantine = async () => {
    if (qSelectedIds.size === 0) return;
    setActing(true);
    try {
      const res = await api.purgeQuarantined(Array.from(qSelectedIds));
      onNotify(
        `已彻底清理 ${res.processed_count} 个隔离文件至回收站，释放 ${formatBytes(res.bytes)}`,
        res.failed_count > 0 ? "error" : "success"
      );
      await loadData();
      onDataChanged();
    } catch (err) {
      onNotify(`清理失败：${String(err)}`, "error");
    } finally {
      setActing(false);
    }
  };

  const selectedBytes =
    summary?.groups
      .flatMap((g) => g.items)
      .filter((i) => selectedIds.has(i.file_id))
      .reduce((acc, i) => acc + i.size_bytes, 0) ?? 0;

  return (
    <>
      <div className="page-header">
        <div>
          <p className="page-desc">
            基于 SHA-256 精确识别 QQ 群转发及跨号重复文件，支持 NTFS 硬链接无损去重（保留聊天窗口可打开）与安全隔离区管理
          </p>
        </div>
        <div className="header-actions">
          <div className="segmented">
            <button
              className={subTab === "duplicates" ? "active" : ""}
              onClick={() => setSubTab("duplicates")}
            >
              重复文件分组 ({summary?.group_count ?? 0})
            </button>
            <button
              className={subTab === "quarantine" ? "active" : ""}
              onClick={() => setSubTab("quarantine")}
            >
              安全隔离区 ({quarantined.length})
            </button>
          </div>
          <button className="btn" onClick={loadData} disabled={loading}>
            <RefreshCw size={14} className={loading ? "spin" : ""} />
            刷新
          </button>
        </div>
      </div>

      {subTab === "duplicates" ? (
        <>
          <div className="card" style={{ padding: 14 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div className="segmented">
                  {[
                    { id: "all", label: "全部联合" },
                    { id: "qq", label: "仅 QQ 目录" },
                    { id: "archived", label: "仅归档库" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      className={scope === s.id ? "active" : ""}
                      onClick={() => setScope(s.id as "all" | "qq" | "archived")}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                  已勾选 {selectedIds.size} 个副本 · 预计释放{" "}
                  <strong style={{ color: "var(--danger)" }}>
                    {formatBytes(selectedBytes)}
                  </strong>
                </span>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={acting || selectedIds.size === 0}
                  title="同盘符下使用 NTFS 硬链接共享物理数据块，QQ 聊天内点击仍可打开且释放空间"
                  onClick={() => handleCleanup("hardlink")}
                >
                  <Link2 size={14} />
                  硬链接无损去重（推荐）
                </button>
                <button
                  className="btn btn-warning btn-sm"
                  disabled={acting || selectedIds.size === 0}
                  onClick={() => handleCleanup("quarantine")}
                >
                  <ShieldAlert size={14} />
                  移入安全隔离区
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  disabled={acting || selectedIds.size === 0}
                  onClick={() => handleCleanup("trash")}
                >
                  <Trash2 size={14} />
                  移入回收站
                </button>
              </div>
            </div>
          </div>

          {summary && summary.groups.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {summary.groups.map((g) => {
                const cat = getCategoryMeta(g.category);
                return (
                  <div key={g.sha256} className="dup-group">
                    <div className="dup-group-head">
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <CopyCheck size={15} color="var(--danger)" />
                        <span
                          className="badge"
                          style={{ background: cat.bg, color: cat.color }}
                        >
                          {cat.label}
                        </span>
                        <strong>{g.items.length} 份完全相同</strong>
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          单份 {formatBytes(g.size_bytes)} · SHA-256{" "}
                          {g.sha256.slice(0, 12)}
                        </span>
                      </div>
                      <span
                        className="num"
                        style={{ color: "var(--danger)", fontWeight: 600 }}
                      >
                        可省 {formatBytes(g.reclaimable_bytes)}
                      </span>
                    </div>

                    {g.items.map((item) => {
                      const loc = getLocationBadge(item.location_status);
                      const checked = selectedIds.has(item.file_id);
                      return (
                        <div
                          key={item.file_id}
                          className={`dup-item-row ${
                            item.recommended_keep ? "keep-row" : ""
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={item.already_hardlinked}
                            onChange={() => toggleItem(item.file_id)}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <strong style={{ fontSize: 13 }}>
                                {item.file_name}
                              </strong>
                              {item.recommended_keep && (
                                <span className="badge badge-archived">
                                  建议保留主本
                                </span>
                              )}
                              {item.already_hardlinked && (
                                <span className="badge badge-qq">
                                  已硬链接（零额外占用）
                                </span>
                              )}
                              <span className={`badge ${loc.className}`}>
                                {loc.label}
                              </span>
                            </div>
                            <div
                              className="file-path-sub"
                              title={item.current_path}
                            >
                              {item.current_path}
                            </div>
                          </div>
                          <span
                            className="num"
                            style={{ fontSize: 12, color: "var(--text-muted)" }}
                          >
                            {formatDateTime(item.modified_at)}
                          </span>
                          <button
                            className="btn btn-ghost"
                            title="在资源管理器中定位"
                            onClick={() =>
                              api
                                .revealInExplorer(item.current_path)
                                .catch((e) => onNotify(String(e), "error"))
                            }
                          >
                            <FolderOpen size={15} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card">
              <div className="empty-state">
                <CheckCircle2 size={32} color="var(--qq-teal)" />
                <strong>当前范围未发现重复文件</strong>
                <span>所有纳管文件均已去重或处于 NTFS 物理共享状态</span>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div
            className="card-header"
            style={{
              padding: "14px 18px",
              marginBottom: 0,
              borderBottom: "1px solid var(--border)",
            }}
          >
            <h3 className="card-title">
              <ShieldAlert size={16} color="var(--warning)" />
              安全隔离区（可随时还原到原路径，或彻底清空至回收站）
            </h3>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn btn-sm"
                disabled={acting || qSelectedIds.size === 0}
                onClick={handleRestoreQuarantine}
              >
                <RotateCcw size={14} />
                还原选中 ({qSelectedIds.size})
              </button>
              <button
                className="btn btn-danger btn-sm"
                disabled={acting || qSelectedIds.size === 0}
                onClick={handlePurgeQuarantine}
              >
                <Trash2 size={14} />
                彻底移入回收站
              </button>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style={{ width: 34 }}>
                  <input
                    type="checkbox"
                    checked={
                      quarantined.length > 0 &&
                      quarantined.every((f) => qSelectedIds.has(f.id))
                    }
                    onChange={() => {
                      if (qSelectedIds.size === quarantined.length) {
                        setQSelectedIds(new Set());
                      } else {
                        setQSelectedIds(new Set(quarantined.map((f) => f.id)));
                      }
                    }}
                  />
                </th>
                <th>文件名与原路径</th>
                <th>大小</th>
                <th>原来源</th>
                <th>修改时间</th>
              </tr>
            </thead>
            <tbody>
              {quarantined.map((f) => (
                <tr key={f.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={qSelectedIds.has(f.id)}
                      onChange={() => {
                        setQSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(f.id)) next.delete(f.id);
                          else next.add(f.id);
                          return next;
                        });
                      }}
                    />
                  </td>
                  <td>
                    <div className="file-name-cell">
                      <span className="file-name-main">{f.file_name}</span>
                      <span className="file-path-sub" title={f.original_path}>
                        原路径：{f.original_path}
                      </span>
                    </div>
                  </td>
                  <td className="num">{formatBytes(f.size_bytes)}</td>
                  <td>{f.source_label}</td>
                  <td className="num">{formatDateTime(f.modified_at)}</td>
                </tr>
              ))}
              {quarantined.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <div className="empty-state">
                      <span>安全隔离区目前为空</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
