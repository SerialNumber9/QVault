use crate::models::{DetectedAccount, QqDetectionResult};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

const IGNORED_SUBDIRS: &[&str] = &[
    "all users",
    "nt_qq",
    "qqnt",
    "temp",
    "log",
    "logs",
    "cache",
    "misc",
    "install",
    "upgrade",
    "global",
    "plugin",
    "plugins",
    "wmpf",
    "backup",
];

/// Returns the true Windows "Documents" folder by checking Windows Registry
/// User Shell Folders first, falling back to `dirs::document_dir()`.
pub fn get_documents_dir() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        use winreg::enums::HKEY_CURRENT_USER;
        use winreg::RegKey;

        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        if let Ok(key) = hkcu.open_subkey(
            "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders",
        ) {
            if let Ok(raw) = key.get_value::<String, _>("Personal") {
                let expanded = expand_windows_env_vars(&raw);
                let path = PathBuf::from(expanded);
                if path.exists() {
                    return Some(path);
                }
            }
        }
        if let Ok(key) =
            hkcu.open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Shell Folders")
        {
            if let Ok(raw) = key.get_value::<String, _>("Personal") {
                let path = PathBuf::from(raw);
                if path.exists() {
                    return Some(path);
                }
            }
        }
    }

    dirs::document_dir()
}

#[cfg(windows)]
fn expand_windows_env_vars(input: &str) -> String {
    let mut out = input.to_string();
    if let Ok(profile) = std::env::var("USERPROFILE") {
        out = out.replace("%USERPROFILE%", &profile);
        out = out.replace("%userprofile%", &profile);
    }
    if let Ok(home) = std::env::var("HOMEPATH") {
        if let Ok(drive) = std::env::var("HOMEDRIVE") {
            let full = format!("{}{}", drive, home);
            out = out.replace("%HOMEDRIVE%%HOMEPATH%", &full);
        }
    }
    out
}

/// Parses QQ / TIM `UserDataInfo.ini` to extract custom `Tencent Files` storage root.
pub fn parse_user_data_info_ini(content: &str, docs_dir: Option<&Path>) -> Option<PathBuf> {
    let mut path_type: Option<String> = None;
    let mut save_path: Option<String> = None;

    for raw_line in content.lines() {
        let line = raw_line.trim().trim_matches('\0').trim();
        if line.is_empty() || line.starts_with('#') || line.starts_with(';') || line.starts_with('[') {
            continue;
        }
        if let Some((k, v)) = line.split_once('=') {
            let key = k.trim();
            let val = v.trim();
            if key.eq_ignore_ascii_case("UserDataSavePathType") {
                path_type = Some(val.to_string());
            } else if key.eq_ignore_ascii_case("UserDataSavePath") && !val.is_empty() {
                save_path = Some(val.to_string());
            }
        }
    }

    if path_type.as_deref() == Some("1") && save_path.is_none() {
        return docs_dir.map(|d| d.join("Tencent Files"));
    }

    if let Some(raw) = save_path {
        let base = PathBuf::from(raw.trim_end_matches(['\\', '/']));
        let lower = base
            .file_name()
            .and_then(|n| n.to_str())
            .map(|s| s.to_ascii_lowercase())
            .unwrap_or_default();
        if lower == "tencent files" || lower == "qq files" {
            return Some(base);
        }
        let with_tf = base.join("Tencent Files");
        if with_tf.is_dir() {
            return Some(with_tf);
        }
        return Some(base);
    }

    None
}

/// Automatically detects Windows QQNT (QQ 9.9+), Legacy PC QQ, TIM, and macOS QQ storage roots.
pub fn detect_qq_storage(
    custom_roots: &[String],
    account_aliases: &HashMap<String, String>,
) -> QqDetectionResult {
    let mut candidates: Vec<(PathBuf, String)> = Vec::new();
    let mut notes: Vec<String> = Vec::new();

    // 1. User-configured custom roots
    for root in custom_roots {
        let trimmed = root.trim();
        if !trimmed.is_empty() {
            candidates.push((PathBuf::from(trimmed), "用户手动配置".to_string()));
        }
    }

    let docs_dir = get_documents_dir();

    // 2. Parse UserDataInfo.ini (QQNT / Legacy QQ / TIM)
    let mut ini_paths: Vec<(PathBuf, &str)> = Vec::new();
    if let Ok(public_dir) = std::env::var("PUBLIC") {
        ini_paths.push((
            PathBuf::from(&public_dir)
                .join("Documents")
                .join("Tencent")
                .join("QQ")
                .join("UserDataInfo.ini"),
            "QQ UserDataInfo.ini",
        ));
        ini_paths.push((
            PathBuf::from(&public_dir)
                .join("Documents")
                .join("Tencent")
                .join("TIM")
                .join("UserDataInfo.ini"),
            "TIM UserDataInfo.ini",
        ));
    }
    if let Ok(appdata) = std::env::var("APPDATA") {
        ini_paths.push((
            PathBuf::from(&appdata)
                .join("Tencent")
                .join("QQ")
                .join("UserDataInfo.ini"),
            "AppData QQ 配置",
        ));
        ini_paths.push((
            PathBuf::from(&appdata)
                .join("Tencent")
                .join("QQNT")
                .join("UserDataInfo.ini"),
            "AppData QQNT 配置",
        ));
        candidates.push((
            PathBuf::from(&appdata).join("Tencent").join("QQNT").join("Data"),
            "AppData QQNT 数据目录".to_string(),
        ));
    }

    for (ini_path, label) in ini_paths {
        if ini_path.is_file() {
            if let Ok(bytes) = fs::read(&ini_path) {
                // UserDataInfo.ini on Windows can be UTF-8 or GB18030
                let content = match std::str::from_utf8(&bytes) {
                    Ok(s) => s.to_string(),
                    Err(_) => encoding_rs::GB18030.decode(&bytes).0.into_owned(),
                };
                if let Some(parsed) = parse_user_data_info_ini(&content, docs_dir.as_deref()) {
                    notes.push(format!("从 {} 解析到存储目录: {}", label, parsed.display()));
                    candidates.push((parsed, label.to_string()));
                }
            }
        }
    }

    if let Ok(local_appdata) = std::env::var("LOCALAPPDATA") {
        candidates.push((
            PathBuf::from(&local_appdata)
                .join("Tencent")
                .join("QQNT")
                .join("Data"),
            "LocalAppData QQNT 数据目录".to_string(),
        ));
    }

    // 3. macOS QQNT / QQ container paths
    #[cfg(target_os = "macos")]
    {
        if let Some(home) = dirs::home_dir() {
            candidates.push((
                home.join("Library")
                    .join("Containers")
                    .join("com.tencent.qq")
                    .join("Data")
                    .join("Library")
                    .join("Application Support")
                    .join("QQ"),
                "macOS QQNT 容器目录".to_string(),
            ));
        }
    }

    // 4. Standard Documents locations
    if let Some(ref docs) = docs_dir {
        candidates.push((docs.join("Tencent Files"), "系统文档默认路径 (Tencent Files)".to_string()));
        candidates.push((docs.join("QQ Files"), "系统文档路径 (QQ Files)".to_string()));
    }

    // 5. Common non-C drives on Windows
    #[cfg(windows)]
    {
        for drive in ["D", "E", "F"] {
            candidates.push((
                PathBuf::from(format!("{}:\\Tencent Files", drive)),
                format!("{} 盘常见路径 (Tencent Files)", drive),
            ));
            candidates.push((
                PathBuf::from(format!("{}:\\Documents\\Tencent Files", drive)),
                format!("{} 盘文档路径 (Tencent Files)", drive),
            ));
            candidates.push((
                PathBuf::from(format!("{}:\\QQFiles", drive)),
                format!("{} 盘常见路径 (QQFiles)", drive),
            ));
        }
    }

    let mut seen_roots: HashSet<String> = HashSet::new();
    let mut detected_roots: Vec<String> = Vec::new();
    let mut accounts: Vec<DetectedAccount> = Vec::new();
    let mut seen_account_roots: HashSet<String> = HashSet::new();

    for (cand, source_note) in candidates {
        if !cand.is_dir() {
            continue;
        }
        let canonical = fs::canonicalize(&cand).unwrap_or_else(|_| cand.clone());
        let normalized = normalize_windows_path(&canonical);
        let key = normalized.to_ascii_lowercase();
        if !seen_roots.insert(key) {
            continue;
        }

        let found = discover_accounts_under_root(&canonical, account_aliases);
        if !found.is_empty() {
            detected_roots.push(normalized.clone());
            notes.push(format!(
                "发现有效 QQ 目录 [{}]: {}（{} 个账号）",
                source_note,
                normalized,
                found.len()
            ));
            for acc in found {
                let acc_key = acc.root_path.to_ascii_lowercase();
                if seen_account_roots.insert(acc_key) {
                    accounts.push(acc);
                }
            }
        }
    }

    if accounts.is_empty() {
        notes.push(
            "未自动检测到 QQ / TIM 文件目录，你可以在设置中手动选择 Tencent Files 或具体 QQ 号目录。"
                .to_string(),
        );
    }

    QqDetectionResult {
        detected_roots,
        accounts,
        detection_notes: notes,
    }
}

/// Discovers QQ accounts inside `Tencent Files` (or treats `root` directly as an account dir).
pub fn discover_accounts_under_root(
    root: &Path,
    account_aliases: &HashMap<String, String>,
) -> Vec<DetectedAccount> {
    let mut accounts = Vec::new();

    if let Some(acc) = inspect_account_dir(root, account_aliases) {
        accounts.push(acc);
        return accounts;
    }

    if let Ok(entries) = fs::read_dir(root) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().to_string();
            if IGNORED_SUBDIRS.contains(&name.to_ascii_lowercase().as_str()) {
                continue;
            }
            if let Some(acc) = inspect_account_dir(&path, account_aliases) {
                accounts.push(acc);
            }
        }
    }

    accounts.sort_by_key(|a| std::cmp::Reverse(a.total_size));
    accounts
}

fn infer_account_id_from_direct_leaf(dir: &Path) -> String {
    let skip_names = [
        "filerecv",
        "mobilefile",
        "video",
        "nt_data",
        "nt_qq",
        "tencent files",
        "qq files",
    ];
    for ancestor in dir.ancestors().skip(1) {
        if let Some(name) = ancestor.file_name().and_then(|n| n.to_str()) {
            let lower = name.to_ascii_lowercase();
            if !skip_names.contains(&lower.as_str()) {
                return name.to_string();
            }
        }
    }
    dir.file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "custom".to_string())
}

fn inspect_account_dir(
    dir: &Path,
    account_aliases: &HashMap<String, String>,
) -> Option<DetectedAccount> {
    let dir_name = dir
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "unknown".to_string());
    let dir_name_lower = dir_name.to_ascii_lowercase();

    let mut file_dirs: Vec<String> = Vec::new();
    let mut video_dirs: Vec<String> = Vec::new();
    let mut seen_paths: HashSet<String> = HashSet::new();

    // Handle users directly pointing a custom root at FileRecv / MobileFile / Video
    let (account_id, root_dir, is_direct_leaf) =
        if dir_name_lower == "filerecv" || dir_name_lower == "mobilefile" {
            let norm = normalize_windows_path(dir);
            seen_paths.insert(norm.to_ascii_lowercase());
            file_dirs.push(norm);
            (
                infer_account_id_from_direct_leaf(dir),
                dir.to_path_buf(),
                true,
            )
        } else if dir_name_lower == "video" {
            let norm = normalize_windows_path(dir);
            seen_paths.insert(norm.to_ascii_lowercase());
            video_dirs.push(norm);
            (
                infer_account_id_from_direct_leaf(dir),
                dir.to_path_buf(),
                true,
            )
        } else {
            (dir_name, dir.to_path_buf(), false)
        };

    let nt_root = root_dir.join("nt_qq");
    if !is_direct_leaf {
        let nt_file_recv = nt_root.join("nt_data").join("FileRecv");
        let nt_video = nt_root.join("nt_data").join("Video");
        let legacy_file_recv = root_dir.join("FileRecv");
        let legacy_video = root_dir.join("Video");

        for fcand in [&nt_file_recv, &legacy_file_recv] {
            if fcand.is_dir() {
                let norm = normalize_windows_path(fcand);
                if seen_paths.insert(norm.to_ascii_lowercase()) {
                    file_dirs.push(norm);
                }
            }
        }

        for vcand in [&nt_video, &legacy_video] {
            if vcand.is_dir() {
                let norm = normalize_windows_path(vcand);
                if seen_paths.insert(norm.to_ascii_lowercase()) {
                    video_dirs.push(norm);
                }
            }
        }
    }

    if file_dirs.is_empty() && video_dirs.is_empty() {
        return None;
    }

    let full_lower = root_dir.to_string_lossy().to_ascii_lowercase();
    let version = if nt_root.is_dir() || full_lower.contains("nt_qq") {
        "qqnt".to_string()
    } else if full_lower.contains("\\tim\\") || full_lower.contains("/tim/") {
        "tim".to_string()
    } else if is_direct_leaf {
        "custom".to_string()
    } else {
        "legacy".to_string()
    };

    let mut file_count = 0usize;
    let mut file_size = 0u64;
    for fd in &file_dirs {
        let (c, s) = quick_dir_stats(Path::new(fd));
        file_count += c;
        file_size += s;
    }

    let mut video_count = 0usize;
    let mut video_size = 0u64;
    for vd in &video_dirs {
        let (c, s) = quick_dir_stats(Path::new(vd));
        video_count += c;
        video_size += s;
    }

    let display_name = account_aliases
        .get(&account_id)
        .filter(|s| !s.trim().is_empty())
        .cloned()
        .unwrap_or_else(|| {
            if account_id.chars().all(|c| c.is_ascii_digit()) {
                format!("QQ {}", account_id)
            } else {
                account_id.clone()
            }
        });

    Some(DetectedAccount {
        account_id,
        display_name,
        version,
        root_path: normalize_windows_path(dir),
        file_dirs,
        video_dirs,
        file_count,
        video_count,
        total_size: file_size + video_size,
    })
}

fn quick_dir_stats(dir: &Path) -> (usize, u64) {
    let mut count = 0usize;
    let mut size = 0u64;
    for entry in WalkDir::new(dir).into_iter().filter_map(Result::ok) {
        if entry.file_type().is_file() {
            if let Ok(meta) = entry.metadata() {
                count += 1;
                size += meta.len();
            }
        }
    }
    (count, size)
}

pub fn normalize_windows_path(path: &Path) -> String {
    let s = path.to_string_lossy().to_string();
    if let Some(stripped) = s.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{}", stripped)
    } else if let Some(stripped) = s.strip_prefix(r"\\?\") {
        stripped.to_string()
    } else {
        s
    }
}
