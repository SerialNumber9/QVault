import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { api, isTauriEnv } from "./api";
import { ArchiveView } from "./components/ArchiveView";
import { CommandPalette } from "./components/CommandPalette";
import { DashboardView } from "./components/DashboardView";
import { DedupView } from "./components/DedupView";
import { ExplorerView } from "./components/ExplorerView";
import { RulesView } from "./components/RulesView";
import { SettingsView } from "./components/SettingsView";
import { Sidebar } from "./components/Sidebar";
import type {
  AppSettings,
  DashboardStats,
  ExplorerPreset,
  LiveWatcherStatus,
  NavTab,
  QqDetectionResult,
  TaskProgress,
} from "./types";

interface ToastState {
  message: string;
  type: "info" | "success" | "error";
}

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: "存储总览",
  explorer: "文件检索",
  archive: "自动归档",
  dedup: "硬链接去重",
  rules: "智能规则",
  settings: "存储与设置",
};

function resolveTheme(theme: string): "light" | "dark" {
  if (theme === "dark") return "dark";
  if (theme === "light") return "light";
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [detection, setDetection] = useState<QqDetectionResult | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [watcher, setWatcher] = useState<LiveWatcherStatus | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<TaskProgress | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [explorerPreset, setExplorerPreset] = useState<ExplorerPreset | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);

  const effectiveTheme = resolveTheme(settings?.theme ?? "light");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", effectiveTheme);
  }, [effectiveTheme]);

  const notify = useCallback(
    (message: string, type: "info" | "success" | "error" = "info") => {
      setToast({ message, type });
      if (toastTimer.current) {
        window.clearTimeout(toastTimer.current);
      }
      toastTimer.current = window.setTimeout(() => setToast(null), 4200);
    },
    []
  );

  const refreshOverview = useCallback(async () => {
    try {
      const [s, d, st, w] = await Promise.all([
        api.getSettings(),
        api.detectQq(),
        api.getDashboardStats(),
        api.getWatcherStatus(),
      ]);
      setSettings(s);
      setDetection(d);
      setStats(st);
      setWatcher(w);
    } catch (err) {
      notify(`加载状态失败：${String(err)}`, "error");
    }
  }, [notify]);

  const handleScan = useCallback(async () => {
    setScanning(true);
    try {
      const res = await api.scanFiles();
      notify(
        `扫描完成：QQ ${res.scanned_qq_files} 个、归档 ${res.scanned_archived_files} 个，新增全文索引 ${res.content_indexed} 份（${(
          res.duration_ms / 1000
        ).toFixed(1)}s）`,
        "success"
      );
      await refreshOverview();
      setRefreshSignal((n) => n + 1);
    } catch (err) {
      notify(`扫描失败：${String(err)}`, "error");
    } finally {
      setScanning(false);
      setTimeout(() => setProgress(null), 900);
    }
  }, [notify, refreshOverview]);

  const handleToggleTheme = useCallback(async () => {
    if (!settings) return;
    const nextTheme = effectiveTheme === "dark" ? "light" : "dark";
    const updated: AppSettings = { ...settings, theme: nextTheme };
    setSettings(updated);
    try {
      const saved = await api.saveSettings(updated);
      setSettings(saved);
    } catch (err) {
      notify(`切换主题失败：${String(err)}`, "error");
    }
  }, [settings, effectiveTheme, notify]);

  // Initial load & optional auto-scan
  useEffect(() => {
    let mounted = true;
    (async () => {
      await refreshOverview();
      if (!mounted) return;
      if (isTauriEnv()) {
        const s = await api.getSettings();
        if (s.auto_scan_on_startup) {
          handleScan();
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshOverview, handleScan]);

  // Keyboard shortcuts: Ctrl+K (Command Palette), F5 (Quick Scan)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "F5") {
        e.preventDefault();
        if (!scanning) handleScan();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [scanning, handleScan]);

  // Tauri live progress, tray events, auto-archive, and live watcher events
  useEffect(() => {
    if (!isTauriEnv()) return;
    const unlisteners: (() => void)[] = [];
    api.onProgress((p) => {
      setProgress(p);
      if (p.phase === "done") {
        setTimeout(() => setProgress(null), 1200);
      }
    }).then((fn) => unlisteners.push(fn));

    api.onTrayAction((action) => {
      if (action === "scan") {
        handleScan();
      } else if (action === "archive") {
        setActiveTab("archive");
      }
    }).then((fn) => unlisteners.push(fn));

    api.onAutoArchiveCompleted((res) => {
      notify(
        `定时自动归档完成：移出 ${res.moved_count} 个文件，跳过重复 ${res.skipped_duplicate_count} 个`,
        "success"
      );
      refreshOverview();
      setRefreshSignal((n) => n + 1);
    }).then((fn) => unlisteners.push(fn));

    api.onLiveIndexed((fileName) => {
      notify(`实时监听已入库：${fileName}`, "info");
      refreshOverview();
      setRefreshSignal((n) => n + 1);
    }).then((fn) => unlisteners.push(fn));

    return () => {
      unlisteners.forEach((u) => u());
    };
  }, [handleScan, notify, refreshOverview]);

  const handleOpenExplorer = useCallback((preset: ExplorerPreset) => {
    setExplorerPreset(preset);
    setActiveTab("explorer");
  }, []);

  const handleClearPreset = useCallback(() => {
    setExplorerPreset(null);
  }, []);

  const handleDataChanged = useCallback(async () => {
    await refreshOverview();
    setRefreshSignal((n) => n + 1);
  }, [refreshOverview]);

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        stats={stats}
        scanning={scanning}
        effectiveTheme={effectiveTheme}
        onToggleTheme={handleToggleTheme}
        onScan={handleScan}
      />

      <div className="main-wrap">
        {/* QQNT Unified Top Header Bar */}
        <header className="qq-topbar">
          <div className="qq-topbar-left">
            <span className="qq-topbar-title">{TAB_TITLES[activeTab]}</span>
            <span
              className="watcher-chip"
              title="QQ / TIM 接收目录文件系统实时监听状态"
            >
              <span
                className={`pulse-dot ${watcher?.active ? "" : "off"}`}
              />
              {watcher?.active
                ? `实时监听 · ${watcher.watched_dirs} 目录`
                : "监听未开启"}
            </span>
          </div>

          <div className="qq-topbar-right">
            <button
              className="qq-search-pill"
              onClick={() => setPaletteOpen(true)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Search size={13} />
                搜索 QQ 文件、正文或命令...
              </span>
              <kbd className="palette-kbd">Ctrl K</kbd>
            </button>

            <button
              className="btn btn-sm"
              disabled={scanning}
              onClick={handleScan}
              title="扫描并增量刷新索引 (F5)"
            >
              <RefreshCw size={13} className={scanning ? "spin" : ""} />
              {scanning ? "扫描中" : "刷新"}
            </button>
          </div>
        </header>

        {progress && (
          <div className="progress-banner">
            <strong style={{ color: "var(--accent-text)" }}>
              {progress.task === "archive" ? "归档任务" : "扫描索引"}
            </strong>
            <span>{progress.detail}</span>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${Math.min(100, Math.max(4, progress.percent))}%` }}
              />
            </div>
            <span className="num" style={{ color: "var(--text-muted)" }}>
              {progress.percent}%
            </span>
          </div>
        )}

        <main className="main-content">
          {activeTab === "dashboard" && (
            <DashboardView
              stats={stats}
              detection={detection}
              settings={settings}
              scanning={scanning}
              onScan={handleScan}
              onNavigate={setActiveTab}
              onOpenExplorer={handleOpenExplorer}
              onRefresh={refreshOverview}
              onNotify={notify}
            />
          )}
          {activeTab === "explorer" && (
            <ExplorerView
              refreshSignal={refreshSignal}
              preset={explorerPreset}
              onClearPreset={handleClearPreset}
              onDataChanged={handleDataChanged}
              onNotify={notify}
            />
          )}
          {activeTab === "archive" && (
            <ArchiveView
              settings={settings}
              detection={detection}
              refreshSignal={refreshSignal}
              onDataChanged={handleDataChanged}
              onNotify={notify}
            />
          )}
          {activeTab === "dedup" && (
            <DedupView
              refreshSignal={refreshSignal}
              onDataChanged={handleDataChanged}
              onNotify={notify}
            />
          )}
          {activeTab === "rules" && (
            <RulesView
              onDataChanged={handleDataChanged}
              onNotify={notify}
            />
          )}
          {activeTab === "settings" && (
            <SettingsView
              settings={settings}
              detection={detection}
              onSaved={(saved) => {
                setSettings(saved);
                refreshOverview();
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        effectiveTheme={effectiveTheme}
        onNavigate={setActiveTab}
        onOpenExplorer={handleOpenExplorer}
        onScan={handleScan}
        onToggleTheme={handleToggleTheme}
        onNotify={notify}
      />

      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}

export default App;
