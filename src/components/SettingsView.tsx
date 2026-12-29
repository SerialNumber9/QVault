import { useEffect, useState } from "react";
import {
  Clock,
  FolderOpen,
  FolderPlus,
  FolderTree,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { api } from "../api";
import type { AppSettings, QqDetectionResult } from "../types";
import { getClientVersionLabel } from "../utils/format";

interface SettingsViewProps {
  settings: AppSettings | null;
  detection: QqDetectionResult | null;
  onSaved: (settings: AppSettings) => void;
  onNotify: (msg: string, type?: "info" | "success" | "error") => void;
}

const TEMPLATE_OPTIONS: { id: string; label: string; preview: string }[] = [
  {
    id: "category_month",
    label: "按类型 / 年月（默认推荐）",
    preview: "D:\\QVaultArchive\\文档\\2026-10\\操作系统原理_课件.pdf",
  },
  {
    id: "month_category",
    label: "按年月 / 类型",
    preview: "D:\\QVaultArchive\\2026-10\\文档\\操作系统原理_课件.pdf",
  },
  {
    id: "account_category_month",
    label: "按 QQ 账号 / 类型 / 年月（多号办公推荐）",
    preview: "D:\\QVaultArchive\\工作QQ\\文档\\2026-10\\操作系统原理_课件.pdf",
  },
  {
    id: "source_month",
    label: "按来源分组 / 年月（按课程、群组或项目归类）",
    preview: "D:\\QVaultArchive\\学习_课件\\2026-10\\操作系统原理_课件.pdf",
  },
  {
    id: "month_only",
    label: "仅按年月扁平归档",
    preview: "D:\\QVaultArchive\\2026-10\\操作系统原理_课件.pdf",
  },
];

function QqToggleRow({
  label,
  sub,
  checked,
  onChange,
}: {
  label: string;
  sub?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div
      className="qq-switch-row"
      onClick={() => onChange(!checked)}
    >
      <div>
        <div className="qq-switch-text">{label}</div>
        {sub && <div className="qq-switch-sub">{sub}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`qq-switch ${checked ? "checked" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          onChange(!checked);
        }}
      />
    </div>
  );
}

export function SettingsView({
  settings,
  detection,
  onSaved,
  onNotify,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<AppSettings | null>(settings);
  const [newRoot, setNewRoot] = useState("");
  const [saving, setSaving] = useState(false);
  const [detecting, setDetecting] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  if (!draft) return null;

  const currentTpl =
    TEMPLATE_OPTIONS.find((t) => t.id === draft.archive_template) ??
    TEMPLATE_OPTIONS[0];

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await api.saveSettings(draft);
      onSaved(saved);
      onNotify("设置已保存并立即生效", "success");
    } catch (err) {
      onNotify(`保存设置失败：${String(err)}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const pickArchiveRoot = async () => {
    const dir = await api.pickDirectory("选择 QQ 归档文件库根目录");
    if (dir) setDraft({ ...draft, archive_root: dir });
  };

  const pickQuarantineRoot = async () => {
    const dir = await api.pickDirectory("选择安全隔离区目录");
    if (dir) setDraft({ ...draft, quarantine_root: dir });
  };

  const addCustomRoot = async () => {
    const picked = await api.pickDirectory(
      "选择 QQ / TIM 数据目录（如 Tencent Files 或某账号的 FileRecv）"
    );
    const val = (picked ?? newRoot).trim();
    if (!val) return;
    if (!draft.qq_roots.includes(val)) {
      setDraft({ ...draft, qq_roots: [...draft.qq_roots, val] });
    }
    setNewRoot("");
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      const defaults = await api.resetSettings();
      setDraft(defaults);
      onSaved(defaults);
      onNotify("已恢复 QVault 默认设置", "info");
    } catch (err) {
      onNotify(`重置设置失败：${String(err)}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRedetect = async () => {
    setDetecting(true);
    try {
      const saved = await api.saveSettings(draft);
      const res = await api.detectQq();
      onSaved(saved);
      onNotify(`重新探测完成：发现 ${res.accounts.length} 个 QQ / TIM 账号`, "success");
    } catch (err) {
      onNotify(`探测失败：${String(err)}`, "error");
    } finally {
      setDetecting(false);
    }
  };

  const removeCustomRoot = (root: string) => {
    setDraft({
      ...draft,
      qq_roots: draft.qq_roots.filter((r) => r !== root),
    });
  };

  return (
    <>
      <div className="page-header">
        <div>
          <p className="page-desc">
            配置归档目录模板、QQ / TIM 数据根目录、实时监听、定时自动归档与开机自启
          </p>
        </div>
        <div className="header-actions">
          <button
            className="btn"
            onClick={() =>
              api
                .openDataDir()
                .catch((e) => onNotify(`打开目录失败：${String(e)}`, "error"))
            }
          >
            <FolderOpen size={14} />
            打开数据库目录
          </button>
          <button
            className="btn"
            disabled={saving}
            onClick={handleReset}
          >
            <RotateCcw size={14} />
            恢复默认
          </button>
          <button
            className="btn btn-primary"
            disabled={saving}
            onClick={handleSave}
          >
            <Save size={15} />
            {saving ? "保存中..." : "保存设置"}
          </button>
        </div>
      </div>

      <div className="two-col">
        {/* Storage & Archive Template */}
        <div className="card form-grid">
          <h3 className="card-title">
            <FolderTree size={16} color="var(--accent)" />
            归档目录、命名模板与行为策略
          </h3>

          <div className="form-row">
            <label className="form-label">归档文件库根目录（建议放在 D 盘等非系统盘）</label>
            <div className="path-picker">
              <input
                className="input"
                value={draft.archive_root}
                onChange={(e) =>
                  setDraft({ ...draft, archive_root: e.target.value })
                }
              />
              <button className="btn" onClick={pickArchiveRoot}>
                选择目录
              </button>
            </div>
          </div>

          <div className="form-row">
            <label className="form-label">归档目录组织模板</label>
            <select
              className="select"
              value={draft.archive_template}
              onChange={(e) =>
                setDraft({ ...draft, archive_template: e.target.value })
              }
            >
              {TEMPLATE_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <div
              style={{
                marginTop: 4,
                padding: "7px 10px",
                borderRadius: 6,
                background: "var(--bg-subtle)",
                border: "1px solid var(--border)",
                fontSize: 11.5,
                fontFamily: "Consolas, monospace",
                color: "var(--accent-text)",
                wordBreak: "break-all",
              }}
            >
              路径预览：{currentTpl.preview.replace("D:\\QVaultArchive", draft.archive_root)}
            </div>
          </div>

          <div className="form-row">
            <label className="form-label">安全隔离区目录</label>
            <div className="path-picker">
              <input
                className="input"
                value={draft.quarantine_root}
                onChange={(e) =>
                  setDraft({ ...draft, quarantine_root: e.target.value })
                }
              />
              <button className="btn" onClick={pickQuarantineRoot}>
                选择目录
              </button>
            </div>
          </div>

          <div className="two-col" style={{ gap: 10 }}>
            <div className="form-row">
              <label className="form-label">超期归档天数</label>
              <input
                className="input"
                type="number"
                min={0}
                max={3650}
                value={draft.overdue_days}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    overdue_days: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>

            <div className="form-row">
              <label className="form-label">界面外观主题</label>
              <select
                className="select"
                value={draft.theme}
                onChange={(e) => setDraft({ ...draft, theme: e.target.value })}
              >
                <option value="light">浅色模式（QQNT 经典白）</option>
                <option value="dark">深色模式（QQNT 夜间黑）</option>
                <option value="system">跟随系统自动切换</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <label className="form-label">归档执行模式</label>
            <select
              className="select"
              value={draft.move_mode}
              onChange={(e) =>
                setDraft({ ...draft, move_mode: e.target.value })
              }
            >
              <option value="move">
                安全移出（先校验再删 QQ 原文件，真正为 C 盘瘦身）
              </option>
              <option value="copy">
                仅复制备份（保留 QQ 原文件，只做额外备份）
              </option>
            </select>
          </div>

          <div className="form-row">
            <label className="form-label">归档遇到重复文件时的处理策略</label>
            <select
              className="select"
              value={draft.duplicate_strategy}
              onChange={(e) =>
                setDraft({ ...draft, duplicate_strategy: e.target.value })
              }
            >
              <option value="skip_keep_source">跳过迁移，保留原文件（最稳妥）</option>
              <option value="dedup_quarantine_source">
                归档库已有时，将 QQ 重复原件移入安全隔离区
              </option>
              <option value="archive_anyway">仍然作为独立副本归档并重命名</option>
            </select>
          </div>

          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 6 }}>
            <QqToggleRow
              label="同时纳管 QQ 聊天视频目录 (nt_data\\Video)"
              sub="将 QQNT 接收的大体积聊天视频一并纳入索引与归档"
              checked={draft.include_videos}
              onChange={(v) => setDraft({ ...draft, include_videos: v })}
            />
            <QqToggleRow
              label="启用文档正文全文索引 (SQLite FTS5)"
              sub="纯 Rust 解析 PDF / Word / Excel / PPT / 文本内容，支持中文秒搜"
              checked={draft.enable_content_index}
              onChange={(v) => setDraft({ ...draft, enable_content_index: v })}
            />
            <QqToggleRow
              label="归档移出后自动清理空子目录"
              sub="自动保护 FileRecv、MobileFile、Video 等系统顶层目录不被删除"
              checked={draft.clean_empty_dirs}
              onChange={(v) => setDraft({ ...draft, clean_empty_dirs: v })}
            />
            <QqToggleRow
              label="启动 QVault 时自动执行一次增量扫描"
              checked={draft.auto_scan_on_startup}
              onChange={(v) => setDraft({ ...draft, auto_scan_on_startup: v })}
            />
          </div>
        </div>

        {/* Right Column: Live Watcher + Scheduler + Custom QQ Roots */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card form-grid">
            <h3 className="card-title">
              <Radio size={16} color="var(--accent)" />
              实时文件监听、定时归档与系统常驻
            </h3>

            <QqToggleRow
              label="开启 QQ 接收目录实时监听"
              sub="QQ / TIM 收到新文件或手机传文件后自动秒级入库并建立全文索引"
              checked={draft.enable_live_watcher}
              onChange={(v) => setDraft({ ...draft, enable_live_watcher: v })}
            />

            <div className="two-col" style={{ gap: 10 }}>
              <div className="form-row">
                <label className="form-label">
                  <Clock size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  定时自动归档频率
                </label>
                <select
                  className="select"
                  value={draft.auto_archive_schedule}
                  onChange={(e) =>
                    setDraft({ ...draft, auto_archive_schedule: e.target.value })
                  }
                >
                  <option value="off">关闭（仅手动执行）</option>
                  <option value="every_6h">每 6 小时检查一次</option>
                  <option value="daily">每天定时执行</option>
                  <option value="weekly">每周执行一次</option>
                </select>
              </div>
              <div className="form-row">
                <label className="form-label">每日触发小时 (0-23)</label>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={23}
                  value={draft.auto_archive_hour}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      auto_archive_hour: Math.min(
                        23,
                        Math.max(0, Number(e.target.value) || 0)
                      ),
                    })
                  }
                />
              </div>
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 6 }}>
              <QqToggleRow
                label="关闭主窗口时最小化到系统托盘"
                sub="在后台静默保持实时监听与定时归档运行"
                checked={draft.minimize_to_tray}
                onChange={(v) => setDraft({ ...draft, minimize_to_tray: v })}
              />
              <QqToggleRow
                label="随 Windows 开机自动启动（静默最小化到托盘）"
                checked={draft.launch_on_startup}
                onChange={(v) => setDraft({ ...draft, launch_on_startup: v })}
              />
            </div>
          </div>

          <div className="card form-grid">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h3 className="card-title">QQ / TIM 数据根目录与账号别名</h3>
              <button
                className="btn btn-sm"
                disabled={detecting}
                onClick={handleRedetect}
              >
                <RefreshCw size={13} className={detecting ? "spin" : ""} />
                {detecting ? "探测中..." : "重新探测"}
              </button>
            </div>

            <div className="form-row">
              <label className="form-label">自定义附加扫描目录</label>
              <div className="path-picker">
                <input
                  className="input"
                  value={newRoot}
                  onChange={(e) => setNewRoot(e.target.value)}
                  placeholder="可选：手动粘贴 Tencent Files 或某账号的 FileRecv 路径"
                />
                <button className="btn" onClick={addCustomRoot}>
                  <FolderPlus size={14} /> 添加
                </button>
              </div>
              {draft.qq_roots.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
                  {draft.qq_roots.map((r) => (
                    <div
                      key={r}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "6px 10px",
                        borderRadius: 6,
                        background: "var(--bg-subtle)",
                        fontSize: 12,
                      }}
                    >
                      <span style={{ wordBreak: "break-all" }}>{r}</span>
                      <button
                        className="btn btn-ghost"
                        onClick={() => removeCustomRoot(r)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {detection && detection.accounts.length > 0 && (
              <div className="form-row">
                <label className="form-label">QQ 账号显示别名</label>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {detection.accounts.map((acc) => {
                    const verBadge = getClientVersionLabel(acc.version);
                    return (
                      <div
                        key={acc.account_id}
                        style={{ display: "flex", alignItems: "center", gap: 8 }}
                      >
                        <span
                          className={`badge ${verBadge.className}`}
                          style={{ minWidth: 88, justifyContent: "center" }}
                        >
                          {acc.account_id}
                        </span>
                        <input
                          className="input"
                          style={{ flex: 1 }}
                          value={draft.account_aliases[acc.account_id] ?? ""}
                          placeholder={`别名（默认 ${acc.account_id}）`}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              account_aliases: {
                                ...draft.account_aliases,
                                [acc.account_id]: e.target.value,
                              },
                            })
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {detection && detection.detection_notes.length > 0 && (
              <div className="form-row">
                <label className="form-label">环境探测日志</label>
                <div
                  style={{
                    fontSize: 11.5,
                    color: "var(--text-muted)",
                    background: "var(--bg-subtle)",
                    padding: "8px 10px",
                    borderRadius: 6,
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  {detection.detection_notes.map((n, i) => (
                    <div key={i}>• {n}</div>
                  ))}
                </div>
              </div>
            )}

            <div className="form-hint">
              架构说明：当前版本严格遵循纯文件级非侵入架构（不读取 QQNT 加密{" "}
              <code>nt_msg.db</code>），后端已预留 <code>SourceResolver</code>{" "}
              扩展接口，未来可平滑接入可选的聊天来源解析插件。
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
