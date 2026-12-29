use crate::detector::{detect_qq_storage, normalize_windows_path};
use crate::models::{AppSettings, CacheCleanResult, CacheFolderItem};
use std::path::Path;
use walkdir::WalkDir;

/// Scans strictly safe, non-essential cache subdirectories inside detected QQNT / Legacy QQ / TIM accounts.
/// NEVER touches `nt_db`, `nt_msg.db`, `Msg3.0.db`, `FileRecv`, or chat images.
pub fn scan_safe_caches(settings: &AppSettings) -> Vec<CacheFolderItem> {
    let detection = detect_qq_storage(&settings.qq_roots, &settings.account_aliases);
    let mut items = Vec::new();

    for acc in detection.accounts {
        let root = Path::new(&acc.root_path);
        let candidates: Vec<(&str, std::path::PathBuf, &str)> = vec![
            (
                "QQNT 临时目录 (nt_temp)",
                root.join("nt_qq").join("nt_temp"),
                "QQNT 下载临时缓存与运行残留，清理不影响聊天记录与已接收文件",
            ),
            (
                "QQNT 运行缓存 (nt_data\\Cache)",
                root.join("nt_qq").join("nt_data").join("Cache"),
                "QQNT 界面与缩略图缓存，可安全释放",
            ),
            (
                "QQNT 日志目录 (nt_data\\Log)",
                root.join("nt_qq").join("nt_data").join("Log"),
                "QQNT 运行日志，可安全清理",
            ),
            (
                "内置网页缓存 (AppWebCache)",
                root.join("AppWebCache"),
                "QQ 内置浏览器/小程序网页缓存，清理不影响聊天记录",
            ),
            (
                "通用临时目录 (Temp)",
                root.join("Temp"),
                "临时传输残留文件，可安全清理",
            ),
            (
                "QQNT 崩溃转储日志 (CrashDump)",
                root.join("nt_qq").join("nt_data").join("CrashDump"),
                "QQNT 异常崩溃生成的转储文件 (.dmp)，可安全释放",
            ),
            (
                "QQNT 更新安装包缓存 (Upgrade)",
                root.join("nt_qq").join("nt_data").join("Upgrade"),
                "QQNT 自动更新残留安装包，清理不影响正常使用",
            ),
            (
                "杂项缓存 (Misc\\Cache)",
                root.join("Misc").join("Cache"),
                "头像/主题等杂项缓存，清理后可自动重新加载",
            ),
        ];

        for (label, dir, note) in candidates {
            if !dir.is_dir() {
                continue;
            }
            let (file_count, size_bytes) = measure_dir(&dir);
            if file_count == 0 && size_bytes == 0 {
                continue;
            }
            let norm = normalize_windows_path(&dir);
            items.push(CacheFolderItem {
                id: format!("{}:{}", acc.account_id, norm),
                account_name: acc.display_name.clone(),
                category_label: label.to_string(),
                path: norm,
                file_count,
                size_bytes,
                safety_note: note.to_string(),
            });
        }
    }

    items.sort_by_key(|i| std::cmp::Reverse(i.size_bytes));
    items
}

fn measure_dir(dir: &Path) -> (usize, u64) {
    let mut count = 0usize;
    let mut size = 0u64;
    for entry in WalkDir::new(dir).into_iter().filter_map(Result::ok) {
        if entry.file_type().is_file() {
            if let Ok(m) = entry.metadata() {
                count += 1;
                size += m.len();
            }
        }
    }
    (count, size)
}

/// Safely cleans files inside selected cache folders via OS Recycle Bin.
/// Hard-blocks core QQ databases (`nt_db`, `nt_msg`, `msg3.0`) and `FileRecv`.
pub fn clean_safe_cache_paths(paths: &[String]) -> CacheCleanResult {
    let mut cleaned_files = 0usize;
    let mut freed_bytes = 0u64;
    let mut failed_count = 0usize;
    let mut errors = Vec::new();

    for p_str in paths {
        let dir = Path::new(p_str);
        if !dir.is_dir() {
            continue;
        }
        let canonical_str = std::fs::canonicalize(dir)
            .map(|c| normalize_windows_path(&c))
            .unwrap_or_else(|_| p_str.clone());
        let lower = canonical_str.to_ascii_lowercase();
        let raw_lower = p_str.to_ascii_lowercase();
        if [lower.as_str(), raw_lower.as_str()].iter().any(|s| {
            s.contains("nt_db")
                || s.contains("filerecv")
                || s.contains("mobilefile")
                || s.contains("nt_msg")
                || s.contains("msg3.0")
        }) {
            errors.push(format!("安全拦截：拒绝清理 QQ 核心目录 {}", p_str));
            failed_count += 1;
            continue;
        }

        for entry in WalkDir::new(dir).into_iter().filter_map(Result::ok) {
            if !entry.file_type().is_file() {
                continue;
            }
            let file_path = entry.path();
            let sz = entry.metadata().map(|m| m.len()).unwrap_or(0);
            match trash::delete(file_path) {
                Ok(()) => {
                    cleaned_files += 1;
                    freed_bytes += sz;
                }
                Err(e) => {
                    failed_count += 1;
                    if errors.len() < 8 {
                        errors.push(format!(
                            "文件可能正在被 QQ 占用 {}: {}",
                            file_path.file_name().unwrap_or_default().to_string_lossy(),
                            e
                        ));
                    }
                }
            }
        }
    }

    CacheCleanResult {
        cleaned_files,
        freed_bytes,
        failed_count,
        errors,
    }
}
