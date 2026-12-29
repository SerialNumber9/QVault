use crate::archiver::{resolve_unique_path, safe_move_file};
use crate::db::Database;
use crate::detector::normalize_windows_path;
use crate::models::{
    AppSettings, DedupActionResult, DedupSummary, DuplicateGroup, DuplicateItem, FileRecord,
};
use chrono::Utc;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct PhysicalFileId {
    pub volume: u64,
    pub index: u64,
}

#[cfg(windows)]
pub fn get_physical_file_id(path: &Path) -> Option<PhysicalFileId> {
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::Foundation::HANDLE;
    use windows_sys::Win32::Storage::FileSystem::{
        GetFileInformationByHandle, BY_HANDLE_FILE_INFORMATION,
    };

    let file = fs::File::open(path).ok()?;
    let handle = file.as_raw_handle() as HANDLE;
    let mut info: BY_HANDLE_FILE_INFORMATION = unsafe { std::mem::zeroed() };
    let ok = unsafe { GetFileInformationByHandle(handle, &mut info) };
    if ok != 0 {
        let index = ((info.nFileIndexHigh as u64) << 32) | (info.nFileIndexLow as u64);
        Some(PhysicalFileId {
            volume: info.dwVolumeSerialNumber as u64,
            index,
        })
    } else {
        None
    }
}

#[cfg(unix)]
pub fn get_physical_file_id(path: &Path) -> Option<PhysicalFileId> {
    use std::os::unix::fs::MetadataExt;
    let meta = fs::metadata(path).ok()?;
    Some(PhysicalFileId {
        volume: meta.dev(),
        index: meta.ino(),
    })
}

pub fn replace_with_hardlink(target_keep_path: &Path, duplicate_path: &Path) -> Result<(), String> {
    if let (Some(id_keep), Some(id_dup)) = (
        get_physical_file_id(target_keep_path),
        get_physical_file_id(duplicate_path),
    ) {
        if id_keep == id_dup {
            return Ok(());
        }
        if id_keep.volume != id_dup.volume {
            return Err(
                "两个文件位于不同磁盘分区（跨盘无法建立硬链接，请改用「移入隔离区」）".to_string(),
            );
        }
    }

    let suffix = Uuid::new_v4().to_string().chars().take(6).collect::<String>();
    let orig_name = duplicate_path
        .file_name()
        .unwrap_or_default()
        .to_string_lossy();
    let tmp_link = duplicate_path.with_file_name(format!("{}.{}.qvault.hl", orig_name, suffix));
    let tmp_bak = duplicate_path.with_file_name(format!("{}.{}.qvault.bak", orig_name, suffix));

    fs::hard_link(target_keep_path, &tmp_link)
        .map_err(|e| format!("创建硬链接失败（可能跨盘或文件系统不支持）: {}", e))?;

    if let Err(e) = fs::rename(duplicate_path, &tmp_bak) {
        let _ = fs::remove_file(&tmp_link);
        return Err(format!("源文件被占用，无法替换为硬链接: {}", e));
    }

    if let Err(e) = fs::rename(&tmp_link, duplicate_path) {
        let _ = fs::rename(&tmp_bak, duplicate_path);
        let _ = fs::remove_file(&tmp_link);
        return Err(format!("替换硬链接落盘失败，已自动回滚: {}", e));
    }

    let _ = fs::remove_file(&tmp_bak);
    Ok(())
}

pub fn find_duplicates(db: &Database, scope: &str) -> Result<DedupSummary, String> {
    let files = db.list_active_hashed_files(scope)?;

    let mut by_hash: HashMap<String, Vec<FileRecord>> = HashMap::new();
    for f in files {
        if let Some(ref h) = f.sha256 {
            if Path::new(&f.current_path).exists() {
                by_hash.entry(h.clone()).or_default().push(f);
            }
        }
    }

    let mut groups: Vec<DuplicateGroup> = Vec::new();
    let mut total_duplicate_files = 0usize;
    let mut reclaimable_bytes = 0u64;

    for (sha256, mut records) in by_hash {
        if records.len() < 2 {
            continue;
        }

        records.sort_by(|a, b| {
            let status_rank = |s: &str| if s == "archived" { 0 } else { 1 };
            status_rank(&a.location_status)
                .cmp(&status_rank(&b.location_status))
                .then_with(|| has_dup_suffix(&a.file_name).cmp(&has_dup_suffix(&b.file_name)))
                .then_with(|| a.modified_at.cmp(&b.modified_at))
                .then_with(|| a.current_path.len().cmp(&b.current_path.len()))
        });

        let mut seen_phys: HashSet<PhysicalFileId> = HashSet::new();
        let mut seen_volumes: HashSet<u64> = HashSet::new();
        let mut distinct_phys_count = 0usize;
        let mut items: Vec<DuplicateItem> = Vec::with_capacity(records.len());

        for (idx, r) in records.into_iter().enumerate() {
            let phys = get_physical_file_id(Path::new(&r.current_path));
            let already_hardlinked = match phys {
                Some(pid) => {
                    seen_volumes.insert(pid.volume);
                    if seen_phys.insert(pid) {
                        distinct_phys_count += 1;
                        false
                    } else {
                        true
                    }
                }
                None => {
                    distinct_phys_count += 1;
                    false
                }
            };

            items.push(DuplicateItem {
                file_id: r.id,
                file_name: r.file_name,
                current_path: r.current_path,
                location_status: r.location_status,
                source_label: r.source_label,
                modified_at: r.modified_at,
                size_bytes: r.size_bytes,
                recommended_keep: idx == 0,
                already_hardlinked,
            });
        }

        if distinct_phys_count <= 1 {
            continue;
        }

        let size_bytes = items[0].size_bytes;
        let category = db
            .get_file_by_id(items[0].file_id)
            .ok()
            .flatten()
            .map(|r| r.category)
            .unwrap_or_else(|| "other".to_string());
        let extra_physical = distinct_phys_count.saturating_sub(1);
        let group_reclaimable = size_bytes.saturating_mul(extra_physical as u64);

        total_duplicate_files += extra_physical;
        reclaimable_bytes += group_reclaimable;

        groups.push(DuplicateGroup {
            sha256,
            size_bytes,
            reclaimable_bytes: group_reclaimable,
            category,
            is_cross_volume: seen_volumes.len() > 1,
            items,
        });
    }

    groups.sort_by_key(|a| std::cmp::Reverse(a.reclaimable_bytes));

    Ok(DedupSummary {
        group_count: groups.len(),
        total_duplicate_files,
        reclaimable_bytes,
        groups,
    })
}

fn has_dup_suffix(file_name: &str) -> bool {
    let stem = Path::new(file_name)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or(file_name);

    if let Some(open_idx) = stem.rfind('(') {
        if stem.ends_with(')') && open_idx + 1 < stem.len() - 1 {
            let inside = &stem[open_idx + 1..stem.len() - 1];
            if !inside.is_empty() && inside.chars().all(|c| c.is_ascii_digit()) {
                return true;
            }
        }
    }
    false
}

/// Safely deduplicates selected file IDs using `"hardlink"`, `"quarantine"`, or `"trash"`.
///
/// Enforces a strict safety invariant: refuses to process all copies of any SHA-256 group.
pub fn cleanup_duplicates(
    db: &Database,
    settings: &AppSettings,
    file_ids: &[i64],
    action: &str,
) -> Result<DedupActionResult, String> {
    let requested: HashSet<i64> = file_ids.iter().copied().collect();
    if requested.is_empty() {
        return Ok(DedupActionResult {
            processed_count: 0,
            freed_bytes: 0,
            failed_count: 0,
            action: action.to_string(),
            errors: Vec::new(),
        });
    }

    let all_active = db.list_active_hashed_files("all")?;
    let mut survivors_by_hash: HashMap<String, Vec<FileRecord>> = HashMap::new();
    let mut record_map: HashMap<i64, FileRecord> = HashMap::new();

    for rec in all_active {
        if let Some(ref h) = rec.sha256 {
            if !requested.contains(&rec.id) && Path::new(&rec.current_path).exists() {
                survivors_by_hash
                    .entry(h.clone())
                    .or_default()
                    .push(rec.clone());
            }
        }
        record_map.insert(rec.id, rec);
    }

    let mut processed_count = 0usize;
    let mut freed_bytes = 0u64;
    let mut failed_count = 0usize;
    let mut errors = Vec::new();

    let quarantine_batch_dir = PathBuf::from(&settings.quarantine_root)
        .join(format!("dedup_{}", Utc::now().format("%Y%m%d_%H%M%S")));

    for &fid in file_ids {
        let Some(rec) = record_map.get(&fid) else {
            continue;
        };

        let src = Path::new(&rec.current_path);
        let src_volume = get_physical_file_id(src).map(|p| p.volume);
        let survivor_path = rec.sha256.as_ref().and_then(|h| {
            survivors_by_hash.get(h).and_then(|v| {
                if action == "hardlink" {
                    if let Some(sv) = src_volume {
                        if let Some(same_vol) = v.iter().find(|cand| {
                            get_physical_file_id(Path::new(&cand.current_path))
                                .map(|p| p.volume == sv)
                                .unwrap_or(false)
                        }) {
                            return Some(PathBuf::from(&same_vol.current_path));
                        }
                    }
                }
                v.first().map(|r| PathBuf::from(&r.current_path))
            })
        });

        let Some(keep_path) = survivor_path else {
            errors.push(format!(
                "安全保护：已阻止处理「{}」，每组重复文件必须至少保留 1 份副本",
                rec.file_name
            ));
            failed_count += 1;
            continue;
        };

        if !src.exists() {
            let _ = db.delete_file_record(rec.id);
            continue;
        }

        if action == "hardlink" {
            let already_linked = matches!(
                (get_physical_file_id(&keep_path), get_physical_file_id(src)),
                (Some(a), Some(b)) if a == b
            );
            if already_linked {
                continue;
            }
            match replace_with_hardlink(&keep_path, src) {
                Ok(()) => {
                    processed_count += 1;
                    freed_bytes += rec.size_bytes;
                }
                Err(e) => {
                    errors.push(format!("硬链接去重失败 {}: {}", rec.file_name, e));
                    failed_count += 1;
                }
            }
        } else if action == "trash" {
            match trash::delete(src) {
                Ok(()) => {
                    db.delete_file_record(rec.id)?;
                    processed_count += 1;
                    freed_bytes += rec.size_bytes;
                }
                Err(e) => {
                    errors.push(format!("移入回收站失败 {}: {}", rec.file_name, e));
                    failed_count += 1;
                }
            }
        } else {
            let dst = resolve_unique_path(&quarantine_batch_dir.join(&rec.file_name));
            let dst_str = normalize_windows_path(&dst);
            match safe_move_file(src, &dst, rec.sha256.as_deref()) {
                Ok(()) => {
                    db.mark_file_quarantined(rec.id, &dst_str)?;
                    processed_count += 1;
                    freed_bytes += rec.size_bytes;
                }
                Err(e) => {
                    errors.push(format!("移入隔离区失败 {}: {}", rec.file_name, e));
                    failed_count += 1;
                }
            }
        }
    }

    Ok(DedupActionResult {
        processed_count,
        freed_bytes,
        failed_count,
        action: action.to_string(),
        errors,
    })
}
