import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Eye,
  History,
  Play,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { api } from "../api";
import type {
  AppSettings,
  ArchivePreview,
  MigrationBatch,
  MigrationItemDetail,
  QqDetectionResult,
} from "../types";
import {
  formatBytes,
  formatDate,
  formatDateTime,
  getCategoryMeta,
} from "../utils/format";

interface ArchiveViewProps {
  settings: AppSettings | null;
  detection: QqDetectionResult | null;
  refreshSignal: number;
  onDataChanged: () => void;
  onNotify: (msg: string, type?: "info" | "success" | "error") => void;
}

export function ArchiveView({
  settings,
  detection,
  refreshSignal,
  onDataChanged,
  onNotify,
}: ArchiveViewProps) {
  const [overdueDays, setOverdueDays] = useState<number>(
    settings?.overdue_days ?? 30
  );
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [preview, setPreview] = useState<ArchivePreview | null>(null);
  const [batches, setBatches] = useState<MigrationBatch[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);

  const [detailBatch, setDetailBatch] = useState<MigrationBatch | null>(null);
  const [detailItems, setDetailItems] = useState<MigrationItemDetail[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    if (settings) {
      setOverdueDays(settings.overdue_days);
    }
  }, [settings]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [p, b] = await Promise.all([
        api.previewArchive(overdueDays, accountFilter, channelFilter),
        api.listMigrationBatches(),
      ]);
      setPreview(p);
      setBatches(b);
      setSelectedIds(new Set(p.items.map((i) => i.file_id)));
    } catch (err) {
      onNotify(`加载归档预览失败：${String(err)}`, "error");
    } finally {
      setLoading(false);
    }
  }, [overdueDays, accountFilter, channelFilter, onNotify]);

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

  const handleExecute = async () => {
    if (!preview || selectedIds.size === 0) return;
    setExecuting(true);
    try {
      const res = await api.executeArchive(
        overdueDays,
        accountFilter,
        Array.from(selectedIds),
        channelFilter
      );
      onNotify(
        `归档完成：移出 ${res.moved_count} 个，复制 ${res.copied_count} 个，跳过重复 ${res.skipped_duplicate_count} 个，清理空目录 ${res.cleaned_empty_dirs} 个`,
        res.failed_count > 0 ? "error" : "success"
      );
      await loadData();
      onDataChanged();
    } catch (err) {
      onNotify(`归档执行失败：${String(err)}`, "error");
    } finally {
      setExecuting(false);
    }
  };

  const handleRollback = async (batchId: string) => {
    setRollingBackId(batchId);
    try {
      const res = await api.rollbackBatch(batchId);
      onNotify(
        `已回滚批次 ${batchId}：恢复 ${res.restored_count} 个文件，失败 ${res.failed_count} 个`,
        res.failed_count > 0 ? "error" : "success"
      );
      await loadData();
      onDataChanged();
    } catch (err) {
      onNotify(`回滚失败：${String(err)}`, "error");
    } finally {
      setRollingBackId(null);
    }
  };

  const handleOpenBatchDetails = async (batch: MigrationBatch) => {
    setDetailBatch(batch);
    setDetailItems([]);
    setLoadingDetails(true);
    try {
      const items = await api.listBatchItemDetails(batch.batch_id);
      setDetailItems(items);
    } catch (err) {
      onNotify(`读取批次明细失败：${String(err)}`, "error");
    } finally {
      setLoadingDetails(false);
    }
  };

  const selectedSize =
    preview?.items
      .filter((i) => selectedIds.has(i.file_id))
      .reduce((acc, i) => acc + i.size_bytes, 0) ?? 0;

  return (
    <>
      <div className="page-header">
        <div>
          <p className="page-desc">
            将 QQ / TIM 接收目录中超期文件安全迁移至独立归档库，支持按账号与渠道精确筛选，跨盘 SHA-256 校验，每批支持明细审计与一键回滚
          </p>
        </div>
        <div className="header-actions">
          <select
            className="select"
            value={overdueDays}
            onChange={(e) => setOverdueDays(Number(e.target.value))}
          >
            <option value={0}>全部 QQ 文件（不限天数）</option>
            <option value={7}>超过 7 天</option>
            <option value={15}>超过 15 天</option>
            <option value={30}>超过 30 天（推荐）</option>
            <option value={60}>超过 60 天</option>
            <option value={90}>超过 90 天</option>
          </select>

          <select
            className="select"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
          >
            <option value="all">全部 QQ 账号</option>
            {detection?.accounts.map((a) => (
              <option key={a.account_id} value={a.account_id}>
                {a.display_name} ({a.account_id})
              </option>
            ))}
          </select>

          <select
            className="select"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
          >
            <option value="all">全部渠道</option>
            <option value="qq_file">QQ 接收文件</option>
            <option value="mobile_file">手机传文件 (MobileFile)</option>
            <option value="qq_video">QQ 聊天视频</option>
          </select>

          <button className="btn" onClick={loadData} disabled={loading}>
            <RefreshCw size={14} className={loading ? "spin" : ""} />
            刷新预览
          </button>

          <button
            className="btn btn-primary"
            disabled={executing || selectedIds.size === 0}
            onClick={handleExecute}
          >
            <Play size={14} />
            {executing
              ? "归档执行中..."
              : `执行归档 (${selectedIds.size} 个 · ${formatBytes(selectedSize)})`}
          </button>
        </div>
      </div>

      {/* Preview Summary */}
      {preview && (
        <div className="card" style={{ padding: 14 }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 18,
              alignItems: "center",
              fontSize: 13,
            }}
          >
            <span>
              目标归档库：<code>{preview.target_root}</code>
            </span>
            <span>
              模式：
              <strong>
                {preview.move_mode === "copy"
                  ? "仅复制备份（保留 QQ 原件）"
                  : "安全移出（释放 QQ 空间）"}
              </strong>
            </span>
            <span>
              命中候选：<strong>{preview.total_candidates}</strong> 个（
              {formatBytes(preview.total_size)}）
            </span>
            {preview.duplicate_count > 0 && (
              <span className="badge badge-dup">
                其中 {preview.duplicate_count} 个归档库已存在相同文件（
                {formatBytes(preview.duplicate_size)}）
              </span>
            )}
          </div>
        </div>
      )}

      {/* Dry-run Preview Table */}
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
            <Archive size={16} color="var(--accent)" />
            待归档文件清单（Dry-Run 预览）
          </h3>
          {preview && preview.items.length > 0 && (
            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn btn-sm"
                onClick={() =>
                  setSelectedIds(new Set(preview.items.map((i) => i.file_id)))
                }
              >
                全选
              </button>
              <button
                className="btn btn-sm"
                onClick={() =>
                  setSelectedIds(
                    new Set(
                      preview.items
                        .filter((i) => !i.is_duplicate_in_archive)
                        .map((i) => i.file_id)
                    )
                  )
                }
              >
                仅勾选非重复项
              </button>
              <button
                className="btn btn-sm"
                onClick={() => setSelectedIds(new Set())}
              >
                清空
              </button>
            </div>
          )}
        </div>

        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th style={{ width: 34 }} />
                <th>文件与源路径</th>
                <th>类型</th>
                <th>大小</th>
                <th>修改时间</th>
                <th>目标归档路径</th>
              </tr>
            </thead>
            <tbody>
              {preview?.items.map((item) => {
                const cat = getCategoryMeta(item.category);
                return (
                  <tr key={item.file_id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.file_id)}
                        onChange={() => toggleItem(item.file_id)}
                      />
                    </td>
                    <td>
                      <div className="file-name-cell">
                        <span className="file-name-main">
                          {item.file_name}
                          {item.is_duplicate_in_archive && (
                            <span
                              className="badge badge-dup"
                              style={{ marginLeft: 6 }}
                            >
                              归档库已存在
                            </span>
                          )}
                        </span>
                        <span className="file-path-sub" title={item.src_path}>
                          {item.src_path}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span
                        className="badge"
                        style={{ background: cat.bg, color: cat.color }}
                      >
                        {cat.label}
                      </span>
                    </td>
                    <td className="num">{formatBytes(item.size_bytes)}</td>
                    <td className="num">{formatDate(item.modified_at)}</td>
                    <td>
                      <div
                        className="file-path-sub"
                        style={{ maxWidth: 320 }}
                        title={item.dst_path}
                      >
                        {item.dst_path}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {(!preview || preview.items.length === 0) && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      <CheckCircle2 size={28} color="var(--qq-teal)" />
                      <span>当前筛选条件下没有需要归档的 QQ 文件</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Migration Batch History & Rollback */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <History size={16} color="var(--text-secondary)" />
            历史归档批次（支持明细审计与一键回滚）
          </h3>
        </div>
        {batches.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>批次 ID</th>
                  <th>执行时间</th>
                  <th>触发方式</th>
                  <th>模式</th>
                  <th>结果</th>
                  <th>总大小</th>
                  <th>状态</th>
                  <th style={{ textAlign: "right" }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.batch_id}>
                    <td style={{ fontFamily: "monospace", fontSize: 12 }}>
                      {b.batch_id.slice(0, 14)}
                    </td>
                    <td className="num">{formatDateTime(b.created_at)}</td>
                    <td>
                      <span className="tag-pill">
                        {b.trigger_source === "scheduled" ||
                        b.trigger_source === "auto"
                          ? "定时自动"
                          : "手动"}
                      </span>
                    </td>
                    <td>{b.mode === "copy" ? "复制备份" : "安全移出"}</td>
                    <td>
                      移出 {b.moved_count} · 跳过重复 {b.skipped_duplicate_count}
                      {b.failed_count > 0 ? ` · 失败 ${b.failed_count}` : ""}
                    </td>
                    <td className="num">{formatBytes(b.total_bytes)}</td>
                    <td>
                      <span
                        className={`badge ${
                          b.status === "rolled_back"
                            ? "badge-neutral"
                            : "badge-archived"
                        }`}
                      >
                        {b.status === "rolled_back" ? "已回滚" : "已完成"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        className="btn btn-sm"
                        style={{ marginRight: 6 }}
                        onClick={() => handleOpenBatchDetails(b)}
                      >
                        <Eye size={13} /> 明细
                      </button>
                      <button
                        className="btn btn-sm"
                        disabled={
                          b.status === "rolled_back" ||
                          b.mode === "copy" ||
                          rollingBackId === b.batch_id
                        }
                        onClick={() => handleRollback(b.batch_id)}
                      >
                        <RotateCcw size={13} />
                        {rollingBackId === b.batch_id ? "回滚中..." : "一键回滚"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <span>尚未产生归档历史记录</span>
          </div>
        )}
      </div>

      {/* Batch Detail Audit Modal */}
      {detailBatch && (
        <div
          className="modal-backdrop"
          onClick={() => setDetailBatch(null)}
        >
          <div
            className="modal-box"
            style={{ maxWidth: 740, maxHeight: "82vh" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15 }}>
                  归档批次明细审计 · <code>{detailBatch.batch_id}</code>
                </h3>
                <div className="form-hint" style={{ marginTop: 3 }}>
                  执行时间 {formatDateTime(detailBatch.created_at)} · 总计{" "}
                  {formatBytes(detailBatch.total_bytes)}
                </div>
              </div>
              <button
                className="btn btn-ghost"
                onClick={() => setDetailBatch(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ overflowY: "auto", maxHeight: "56vh" }}>
              {loadingDetails ? (
                <div className="empty-state">正在加载迁移明细...</div>
              ) : detailItems.length === 0 ? (
                <div className="empty-state">暂无明细记录</div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>动作</th>
                        <th>大小</th>
                        <th>源路径 → 目标路径</th>
                        <th>备注</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailItems.map((it) => (
                        <tr key={it.id}>
                          <td>
                            <span
                              className={`badge ${
                                it.action === "moved"
                                  ? "badge-archived"
                                  : it.action === "skipped"
                                  ? "badge-neutral"
                                  : it.status === "failed"
                                  ? "badge-dup"
                                  : "badge-quarantine"
                              }`}
                            >
                              {it.action}
                            </span>
                          </td>
                          <td className="num">{formatBytes(it.size_bytes)}</td>
                          <td>
                            <div className="file-path-sub" style={{ maxWidth: 340 }} title={it.src_path}>
                              源：{it.src_path}
                            </div>
                            {it.dst_path && (
                              <div className="file-path-sub" style={{ maxWidth: 340, color: "var(--accent-text)" }} title={it.dst_path}>
                                至：{it.dst_path}
                              </div>
                            )}
                          </td>
                          <td style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                            {it.error_msg ?? it.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
