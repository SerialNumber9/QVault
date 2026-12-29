import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CopyCheck,
  Download,
  ExternalLink,
  Eye,
  FileSearch,
  FolderOpen,
  RotateCcw,
  Search,
  Tag,
  X,
} from "lucide-react";
import { api } from "../api";
import type {
  ExplorerPreset,
  FilePreviewData,
  FileRecord,
  SearchFilter,
  SearchResult,
  SourceFacets,
} from "../types";
import {
  CATEGORY_META,
  formatBytes,
  formatDate,
  formatDateTime,
  getCategoryMeta,
  getLocationBadge,
} from "../utils/format";

interface ExplorerViewProps {
  refreshSignal: number;
  preset: ExplorerPreset | null;
  onClearPreset: () => void;
  onDataChanged: () => void;
  onNotify: (msg: string, type?: "info" | "success" | "error") => void;
}

type TimeRangeKey = "all" | "7d" | "30d" | "overdue30" | "this_year";

const PAGE_SIZE = 50;

function highlightText(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const qLower = q.toLowerCase();
  const idx = lower.indexOf(qLower);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="hl-mark">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function ExplorerView({
  refreshSignal,
  preset,
  onClearPreset,
  onDataChanged,
  onNotify,
}: ExplorerViewProps) {
  const [query, setQuery] = useState("");
  const [searchContent, setSearchContent] = useState(true);
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [timeRange, setTimeRange] = useState<TimeRangeKey>("all");
  const [category, setCategory] = useState("");
  const [locationStatus, setLocationStatus] = useState("");
  const [sourceAccount, setSourceAccount] = useState("");
  const [sourceChannel, setSourceChannel] = useState("");
  const [sourceLabel, setSourceLabel] = useState("");
  const [tag, setTag] = useState("");
  const [sortBy, setSortBy] = useState<"modified_at" | "size_bytes" | "file_name">("modified_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(0);

  const [facets, setFacets] = useState<SourceFacets>({
    accounts: [],
    labels: [],
    tags: [],
  });
  const [result, setResult] = useState<SearchResult>({
    items: [],
    total: 0,
    total_size: 0,
  });
  const [loading, setLoading] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchSourceLabel, setBatchSourceLabel] = useState("");
  const [batchAddTags, setBatchAddTags] = useState("");
  const [batchRunning, setBatchRunning] = useState(false);

  const [inspectFile, setInspectFile] = useState<FileRecord | null>(null);
  const [previewData, setPreviewData] = useState<FilePreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [editSource, setEditSource] = useState("");
  const [editTags, setEditTags] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  // Apply cross-view preset from Dashboard or CommandPalette
  useEffect(() => {
    if (!preset) return;
    setQuery(preset.query ?? "");
    setCategory(preset.category ?? "");
    setLocationStatus(preset.location_status ?? "");
    setSourceChannel(preset.source_channel ?? "");
    setOnlyDuplicates(Boolean(preset.only_duplicates));
    setTimeRange("all");
    setSourceAccount("");
    setSourceLabel("");
    setTag("");
    setPage(0);
    onClearPreset();
  }, [preset, onClearPreset]);

  const buildFilter = useCallback(
    (overrideOffset?: number, overrideLimit?: number): SearchFilter => {
      const nowSec = Math.floor(Date.now() / 1000);
      let timeFrom: number | undefined;
      let timeTo: number | undefined;
      if (timeRange === "7d") {
        timeFrom = nowSec - 7 * 86400;
      } else if (timeRange === "30d") {
        timeFrom = nowSec - 30 * 86400;
      } else if (timeRange === "overdue30") {
        timeTo = nowSec - 30 * 86400;
      } else if (timeRange === "this_year") {
        const y = new Date().getFullYear();
        timeFrom = Math.floor(new Date(y, 0, 1).getTime() / 1000);
      }

      return {
        query: query.trim() || undefined,
        search_content: searchContent,
        only_duplicates: onlyDuplicates || undefined,
        category: category || undefined,
        location_status: locationStatus || undefined,
        source_account: sourceAccount || undefined,
        source_channel: sourceChannel || undefined,
        source_label: sourceLabel || undefined,
        tag: tag || undefined,
        time_from: timeFrom,
        time_to: timeTo,
        sort_by: sortBy,
        sort_dir: sortDir,
        limit: overrideLimit ?? PAGE_SIZE,
        offset: overrideOffset ?? page * PAGE_SIZE,
      };
    },
    [
      query,
      searchContent,
      onlyDuplicates,
      timeRange,
      category,
      locationStatus,
      sourceAccount,
      sourceChannel,
      sourceLabel,
      tag,
      sortBy,
      sortDir,
      page,
    ]
  );

  const runSearch = useCallback(async () => {
    setLoading(true);
    try {
      const [res, facetRes] = await Promise.all([
        api.searchFiles(buildFilter()),
        api.getSourceFacets(),
      ]);
      setResult(res);
      setFacets(facetRes);
    } catch (err) {
      onNotify(`检索失败：${String(err)}`, "error");
    } finally {
      setLoading(false);
    }
  }, [buildFilter, onNotify]);

  useEffect(() => {
    const timer = setTimeout(runSearch, 110);
    return () => clearTimeout(timer);
  }, [runSearch, refreshSignal]);

  useEffect(() => {
    setPage(0);
    setSelectedIds(new Set());
  }, [
    query,
    searchContent,
    onlyDuplicates,
    timeRange,
    category,
    locationStatus,
    sourceAccount,
    sourceChannel,
    sourceLabel,
    tag,
    sortBy,
    sortDir,
  ]);

  const hasActiveFilters = Boolean(
    query.trim() ||
      onlyDuplicates ||
      timeRange !== "all" ||
      category ||
      locationStatus ||
      sourceAccount ||
      sourceChannel ||
      sourceLabel ||
      tag
  );

  const resetAllFilters = () => {
    setQuery("");
    setOnlyDuplicates(false);
    setTimeRange("all");
    setCategory("");
    setLocationStatus("");
    setSourceAccount("");
    setSourceChannel("");
    setSourceLabel("");
    setTag("");
  };

  const openInspector = async (file: FileRecord) => {
    setInspectFile(file);
    setEditSource(file.source_label);
    setEditTags(file.tags.join(", "));
    setPreviewData(null);
    setPreviewLoading(true);
    try {
      const p = await api.getFilePreview(file.id);
      setPreviewData(p);
    } catch {
      setPreviewData(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSaveMeta = async () => {
    if (!inspectFile) return;
    setSavingMeta(true);
    try {
      const tagsList = editTags
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      await api.updateFileMetadata(
        inspectFile.id,
        editSource.trim() || inspectFile.source_label,
        tagsList
      );
      onNotify("已保存来源备注与标签", "success");
      setInspectFile({
        ...inspectFile,
        source_label: editSource.trim() || inspectFile.source_label,
        tags: tagsList,
      });
      await runSearch();
    } catch (err) {
      onNotify(`保存失败：${String(err)}`, "error");
    } finally {
      setSavingMeta(false);
    }
  };

  const handleArchiveSingle = async (file: FileRecord) => {
    setBatchRunning(true);
    try {
      const res = await api.executeArchive(0, undefined, [file.id]);
      onNotify(
        `已归档「${file.file_name}」（移出 ${res.moved_count}，跳过重复 ${res.skipped_duplicate_count}）`,
        res.failed_count > 0 ? "error" : "success"
      );
      setInspectFile(null);
      await runSearch();
      onDataChanged();
    } catch (err) {
      onNotify(`归档失败：${String(err)}`, "error");
    } finally {
      setBatchRunning(false);
    }
  };

  const handleCopyPath = async (p: string) => {
    try {
      await navigator.clipboard.writeText(p);
      onNotify("已复制文件路径到剪贴板", "info");
    } catch {
      onNotify("复制路径失败", "error");
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllPage = () => {
    const allIds = result.items.map((i) => i.id);
    const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.has(id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(allIds));
    }
  };

  const handleBatchUpdate = async () => {
    if (selectedIds.size === 0) return;
    setBatchRunning(true);
    try {
      const tagsList = batchAddTags
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const updated = await api.batchUpdateMetadata(
        Array.from(selectedIds),
        batchSourceLabel.trim() || undefined,
        tagsList
      );
      onNotify(`已批量更新 ${updated} 个文件的来源/标签`, "success");
      setBatchModalOpen(false);
      setBatchSourceLabel("");
      setBatchAddTags("");
      setSelectedIds(new Set());
      await runSearch();
    } catch (err) {
      onNotify(`批量更新失败：${String(err)}`, "error");
    } finally {
      setBatchRunning(false);
    }
  };

  const handleBatchArchiveSelected = async () => {
    const qqIds = result.items
      .filter((f) => selectedIds.has(f.id) && f.location_status === "qq")
      .map((f) => f.id);
    if (qqIds.length === 0) {
      onNotify("所选文件中没有处于「QQ 原目录」的文件可归档", "info");
      return;
    }
    setBatchRunning(true);
    try {
      const res = await api.executeArchive(0, undefined, qqIds);
      onNotify(
        `批量归档完成：移出 ${res.moved_count} 个，复制 ${res.copied_count} 个，跳过重复 ${res.skipped_duplicate_count} 个`,
        res.failed_count > 0 ? "error" : "success"
      );
      setSelectedIds(new Set());
      await runSearch();
      onDataChanged();
    } catch (err) {
      onNotify(`批量归档失败：${String(err)}`, "error");
    } finally {
      setBatchRunning(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const path = await api.pickSaveCsvPath();
      if (!path) return;
      const count = await api.exportCsv(buildFilter(0, 50000), path);
      onNotify(`已导出 ${count} 条记录到 CSV 文件`, "success");
    } catch (err) {
      onNotify(`导出失败：${String(err)}`, "error");
    }
  };

  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const selectedQqCount = result.items.filter(
    (f) => selectedIds.has(f.id) && f.location_status === "qq"
  ).length;

  return (
    <>
      <div className="page-header">
        <div>
          <p className="page-desc">
            支持文件名、来源备注、标签及 PDF / Word / Excel / PPT / 文本正文 FTS5 全文检索（命中 {result.total} 个，合计 {formatBytes(result.total_size)}）
          </p>
        </div>
        <div className="header-actions">
          <div className="segmented">
            {[
              { id: "", label: "全部" },
              { id: "qq", label: "QQ 原目录" },
              { id: "archived", label: "已归档" },
              { id: "quarantined", label: "隔离区" },
            ].map((s) => (
              <button
                key={s.id}
                className={locationStatus === s.id ? "active" : ""}
                onClick={() => setLocationStatus(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button className="btn btn-sm" onClick={handleExportCsv}>
            <Download size={14} />
            导出 CSV
          </button>
        </div>
      </div>

      {/* Filter Bar + Quick Time & Duplicate Chips */}
      <div className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="filter-bar">
          <div className="search-input-wrap">
            <Search size={15} />
            <input
              className="input"
              placeholder="搜文件名、标签或文档正文关键词（如：多级反馈队列、报销单、合同条款）..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <button
            className={`btn btn-sm ${searchContent ? "btn-primary" : ""}`}
            title="开启/关闭 FTS5 文档正文全文检索"
            onClick={() => setSearchContent((v) => !v)}
          >
            <FileSearch size={14} />
            正文全文：{searchContent ? "开" : "关"}
          </button>

          <select
            className="select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">全部类型</option>
            {Object.entries(CATEGORY_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={sourceChannel}
            onChange={(e) => setSourceChannel(e.target.value)}
          >
            <option value="">全部渠道</option>
            <option value="qq_file">QQ 接收文件</option>
            <option value="mobile_file">手机传文件 (MobileFile)</option>
            <option value="qq_video">QQ 聊天视频</option>
            <option value="archive">归档文件库</option>
          </select>

          <select
            className="select"
            value={sourceAccount}
            onChange={(e) => setSourceAccount(e.target.value)}
          >
            <option value="">全部 QQ 账号</option>
            {facets.accounts.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={sourceLabel}
            onChange={(e) => setSourceLabel(e.target.value)}
          >
            <option value="">全部来源</option>
            {facets.labels.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
          >
            <option value="">全部标签</option>
            {facets.tags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [by, dir] = e.target.value.split(":");
              setSortBy(by as "modified_at" | "size_bytes" | "file_name");
              setSortDir(dir as "asc" | "desc");
            }}
          >
            <option value="modified_at:desc">最新时间优先</option>
            <option value="modified_at:asc">最早时间优先</option>
            <option value="size_bytes:desc">文件最大优先</option>
            <option value="size_bytes:asc">文件最小优先</option>
            <option value="file_name:asc">文件名 A-Z</option>
          </select>
        </div>

        <div className="chip-row">
          <span style={{ fontSize: 11.5, color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Clock size={12} /> 时间快捷筛选：
          </span>
          {(
            [
              { id: "all", label: "全部时间" },
              { id: "7d", label: "近 7 天" },
              { id: "30d", label: "近 30 天" },
              { id: "overdue30", label: "30 天前（超期）" },
              { id: "this_year", label: "今年" },
            ] as { id: TimeRangeKey; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`filter-chip ${timeRange === item.id ? "active" : ""}`}
              onClick={() => setTimeRange(item.id)}
            >
              {item.label}
            </button>
          ))}

          <button
            type="button"
            className={`filter-chip ${onlyDuplicates ? "active" : ""}`}
            onClick={() => setOnlyDuplicates((v) => !v)}
          >
            <CopyCheck size={12} />
            仅看重复文件
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              className="filter-chip"
              onClick={resetAllFilters}
            >
              <RotateCcw size={12} />
              重置筛选
            </button>
          )}
        </div>
      </div>

      {/* Results Table */}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th style={{ width: 34 }}>
                <input
                  type="checkbox"
                  checked={
                    result.items.length > 0 &&
                    result.items.every((i) => selectedIds.has(i.id))
                  }
                  onChange={toggleSelectAllPage}
                />
              </th>
              <th>文件名 / 正文命中摘要</th>
              <th>类型</th>
              <th>大小</th>
              <th>修改时间</th>
              <th>状态</th>
              <th>来源与标签</th>
              <th style={{ textAlign: "right" }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((f) => {
              const cat = getCategoryMeta(f.category);
              const loc = getLocationBadge(f.location_status);
              const checked = selectedIds.has(f.id);
              return (
                <tr
                  key={f.id}
                  className={checked ? "selected-row" : ""}
                  onDoubleClick={() => openInspector(f)}
                >
                  <td>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(f.id)}
                    />
                  </td>
                  <td>
                    <div className="file-name-cell">
                      <span
                        className="file-name-main"
                        title={f.file_name}
                        style={{ cursor: "pointer" }}
                        onClick={() => openInspector(f)}
                      >
                        {highlightText(f.file_name, query)}
                      </span>
                      {f.match_snippet ? (
                        <span
                          className="match-snippet"
                          title={f.match_snippet}
                        >
                          正文命中：{highlightText(f.match_snippet, query)}
                        </span>
                      ) : (
                        <span className="file-path-sub" title={f.current_path}>
                          {f.current_path}
                        </span>
                      )}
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
                  <td className="num">{formatBytes(f.size_bytes)}</td>
                  <td className="num">{formatDate(f.modified_at)}</td>
                  <td>
                    <span className={`badge ${loc.className}`}>{loc.label}</span>
                  </td>
                  <td>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 500 }}>
                        {f.source_label}
                      </span>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {f.tags.map((t) => (
                          <span key={t} className="tag-pill">
                            #{t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <button
                      className="btn btn-ghost"
                      title="预览与详情"
                      onClick={() => openInspector(f)}
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      className="btn btn-ghost"
                      title="系统默认程序打开"
                      onClick={() =>
                        api
                          .openFile(f.current_path)
                          .catch((e) => onNotify(String(e), "error"))
                      }
                    >
                      <ExternalLink size={15} />
                    </button>
                    <button
                      className="btn btn-ghost"
                      title="在资源管理器中定位"
                      onClick={() =>
                        api
                          .revealInExplorer(f.current_path)
                          .catch((e) => onNotify(String(e), "error"))
                      }
                    >
                      <FolderOpen size={15} />
                    </button>
                  </td>
                </tr>
              );
            })}
            {!loading && result.items.length === 0 && (
              <tr>
                <td colSpan={8}>
                  <div className="empty-state">
                    <span>没有找到匹配的文件，请调整筛选条件或执行扫描</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {result.total > PAGE_SIZE && (
        <div className="pagination-bar">
          <span>
            第 {page + 1} / {totalPages} 页 · 共 {result.total} 个文件
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="btn btn-sm"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              <ChevronLeft size={14} /> 上一页
            </button>
            <button
              className="btn btn-sm"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            >
              下一页 <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Sticky Batch Bar */}
      {selectedIds.size > 0 && (
        <div className="batch-bar">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <strong>已选中 {selectedIds.size} 个文件</strong>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setSelectedIds(new Set())}
            >
              取消选择
            </button>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="btn btn-sm"
              onClick={() => setBatchModalOpen(true)}
            >
              <Tag size={14} /> 批量修改来源 / 追加标签
            </button>
            {selectedQqCount > 0 && (
              <button
                className="btn btn-primary btn-sm"
                disabled={batchRunning}
                onClick={handleBatchArchiveSelected}
              >
                <Archive size={14} /> 立即归档选中 ({selectedQqCount})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Right-Side File Preview & Inspector Drawer */}
      {inspectFile && (
        <div
          className="inspector-overlay"
          onClick={() => setInspectFile(null)}
        >
          <div
            className="inspector-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inspector-head">
              <strong
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={inspectFile.file_name}
              >
                {inspectFile.file_name}
              </strong>
              <button
                className="btn btn-ghost"
                onClick={() => setInspectFile(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="inspector-body">
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() =>
                    api
                      .openFile(inspectFile.current_path)
                      .catch((e) => onNotify(String(e), "error"))
                  }
                >
                  <ExternalLink size={14} /> 打开文件
                </button>
                <button
                  className="btn btn-sm"
                  style={{ flex: 1 }}
                  onClick={() =>
                    api
                      .revealInExplorer(inspectFile.current_path)
                      .catch((e) => onNotify(String(e), "error"))
                  }
                >
                  <FolderOpen size={14} /> 定位目录
                </button>
                <button
                  className="btn btn-sm"
                  title="复制完整路径"
                  onClick={() => handleCopyPath(inspectFile.current_path)}
                >
                  <Copy size={14} />
                </button>
              </div>

              {inspectFile.location_status === "qq" && (
                <button
                  className="btn btn-sm"
                  disabled={batchRunning}
                  onClick={() => handleArchiveSingle(inspectFile)}
                >
                  <Archive size={14} />
                  立即归档此文件到独立文件库
                </button>
              )}

              {/* Inline Preview Box */}
              <div className="form-row">
                <span className="form-label">文件预览</span>
                <div className="preview-box">
                  {previewLoading ? (
                    <span style={{ color: "var(--text-muted)", fontSize: 12 }}>
                      正在加载预览...
                    </span>
                  ) : previewData?.kind === "image" && previewData.content ? (
                    <img src={previewData.content} alt={inspectFile.file_name} />
                  ) : previewData?.kind === "text" && previewData.content ? (
                    <pre className="preview-text">
                      {previewData.content}
                      {previewData.truncated ? "\n\n...（预览已截断）" : ""}
                    </pre>
                  ) : (
                    <span style={{ color: "var(--text-muted)", fontSize: 12 }}>
                      该文件类型暂不支持内嵌预览，请点击上方「打开文件」查看。
                    </span>
                  )}
                </div>
              </div>

              {/* Metadata KV */}
              <div className="meta-kv">
                <span className="meta-k">文件大小</span>
                <span className="meta-v num">
                  {formatBytes(inspectFile.size_bytes)}
                </span>
                <span className="meta-k">修改时间</span>
                <span className="meta-v num">
                  {formatDateTime(inspectFile.modified_at)}
                </span>
                <span className="meta-k">所属账号</span>
                <span className="meta-v">{inspectFile.source_account}</span>
                <span className="meta-k">来源渠道</span>
                <span className="meta-v">{inspectFile.source_channel}</span>
                <span className="meta-k">重复副本</span>
                <span className="meta-v">
                  {previewData ? (
                    previewData.duplicate_count > 0 ? (
                      <span className="badge badge-dup">
                        额外存在 {previewData.duplicate_count} 份相同副本
                      </span>
                    ) : (
                      "唯一文件（无重复）"
                    )
                  ) : (
                    "—"
                  )}
                </span>
                <span className="meta-k">SHA-256</span>
                <span
                  className="meta-v"
                  style={{ fontFamily: "monospace", fontSize: 11 }}
                >
                  {inspectFile.sha256 ? `${inspectFile.sha256.slice(0, 24)}...` : "按需计算"}
                </span>
                <span className="meta-k">当前路径</span>
                <span className="meta-v" style={{ fontSize: 11.5 }}>
                  {inspectFile.current_path}
                </span>
              </div>

              {/* Editable Source & Tags */}
              <div
                style={{
                  borderTop: "1px solid var(--border)",
                  paddingTop: 14,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div className="form-row">
                  <label className="form-label">来源备注（群名 / 好友 / 课程）</label>
                  <input
                    className="input"
                    value={editSource}
                    onChange={(e) => setEditSource(e.target.value)}
                  />
                </div>
                <div className="form-row">
                  <label className="form-label">标签（逗号或空格分隔）</label>
                  <input
                    className="input"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    placeholder="如：课件, 发票, 重要"
                  />
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={savingMeta}
                  onClick={handleSaveMeta}
                >
                  {savingMeta ? "保存中..." : "保存来源与标签"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Batch Tagging Modal */}
      {batchModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setBatchModalOpen(false)}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>
              批量编辑 {selectedIds.size} 个文件
            </h3>
            <div className="form-row">
              <label className="form-label">统一修改来源备注（留空则不修改）</label>
              <input
                className="input"
                value={batchSourceLabel}
                onChange={(e) => setBatchSourceLabel(e.target.value)}
                placeholder="如：软件工程课群 / 项目A需求群"
              />
            </div>
            <div className="form-row">
              <label className="form-label">批量追加标签（逗号或空格分隔）</label>
              <input
                className="input"
                value={batchAddTags}
                onChange={(e) => setBatchAddTags(e.target.value)}
                placeholder="如：期末复习, 重点资料"
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button className="btn" onClick={() => setBatchModalOpen(false)}>
                取消
              </button>
              <button
                className="btn btn-primary"
                disabled={batchRunning}
                onClick={handleBatchUpdate}
              >
                {batchRunning ? "应用中..." : "确认应用"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
