use crate::archiver::{
    build_archive_destination_with_template, cleanup_empty_parent_dirs, execute_archive,
    export_files_csv, preview_overdue_archive, rollback_batch,
};
use crate::cleaner::clean_safe_cache_paths;
use crate::db::Database;
use crate::dedup::{cleanup_duplicates, find_duplicates, get_physical_file_id};
use crate::detector::{discover_accounts_under_root, parse_user_data_info_ini};
use crate::extractor::extract_text_for_index;
use crate::models::{AppSettings, SearchFilter};
use crate::quarantine::restore_quarantined_files;
use crate::rules::default_rules;
use crate::scanner::{index_single_file_path, scan_accounts_and_archive};
use crate::scheduler::is_auto_archive_due;
use encoding_rs::GB18030;
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::Write;
use std::path::Path;
use tempfile::TempDir;
use zip::write::SimpleFileOptions;
use zip::ZipWriter;

fn write_zip_file(path: &Path, entries: &[(&str, &str)]) {
    let f = File::create(path).unwrap();
    let mut zip = ZipWriter::new(f);
    let opts = SimpleFileOptions::default();
    for (name, body) in entries {
        zip.start_file(*name, opts).unwrap();
        zip.write_all(body.as_bytes()).unwrap();
    }
    zip.finish().unwrap();
}

fn create_mock_qqnt_root(root: &Path) -> std::path::PathBuf {
    let tf = root.join("Tencent Files");
    let acc = tf.join("123456789");
    let file_recv = acc.join("FileRecv");
    let mobile_file = file_recv.join("MobileFile");
    let nt_file_recv = acc.join("nt_qq").join("nt_data").join("FileRecv").join("2026-11");
    let nt_video = acc.join("nt_qq").join("nt_data").join("Video").join("2026-11");
    let nt_db = acc.join("nt_qq").join("nt_db");

    fs::create_dir_all(&mobile_file).unwrap();
    fs::create_dir_all(&nt_file_recv).unwrap();
    fs::create_dir_all(&nt_video).unwrap();
    fs::create_dir_all(&nt_db).unwrap();
    fs::create_dir_all(tf.join("All Users")).unwrap();

    // Critical QQNT DB that must NEVER be touched
    fs::write(nt_db.join("nt_msg.db"), b"DO_NOT_TOUCH_QQNT_DB").unwrap();

    // GB18030 text + duplicate inside FileRecv and MobileFile
    let (gbk_bytes, _, _) = GB18030.encode("计算机组成原理期末复习重点：流水线冲突与高速缓存映射。");
    fs::write(file_recv.join("复习笔记.txt"), &gbk_bytes).unwrap();
    fs::write(mobile_file.join("复习笔记(1).txt"), &gbk_bytes).unwrap();

    // DOCX inside nt_data/FileRecv
    write_zip_file(
        &nt_file_recv.join("操作系统实验报告.docx"),
        &[(
            "word/document.xml",
            r#"<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>本实验实现多级反馈队列调度算法</w:t></w:r></w:p></w:body></w:document>"#,
        )],
    );

    // Video + thumbnail (thumbnail ignored)
    fs::write(nt_video.join("录屏演示.mp4"), b"MP4_QQ_VIDEO_BYTES").unwrap();
    fs::write(nt_video.join("录屏演示.jpg"), b"COVER_THUMB_SKIP").unwrap();

    tf
}

#[test]
fn test_parse_user_data_info_ini() {
    let docs = Path::new(r"C:\Users\Alice\Documents");
    let ini1 = "[UserDataSet]\nUserDataSavePathType=1\n";
    assert_eq!(
        parse_user_data_info_ini(ini1, Some(docs)).unwrap(),
        docs.join("Tencent Files")
    );

    let ini2 = "[UserDataSet]\nUserDataSavePathType=2\nUserDataSavePath=D:\\Tencent Files\\\n";
    assert_eq!(
        parse_user_data_info_ini(ini2, Some(docs)).unwrap(),
        Path::new(r"D:\Tencent Files")
    );
}

#[test]
fn test_qqnt_full_pipeline_mobilefile_fts5_hardlink_archive_rollback_and_cache_guard() {
    let tmp = TempDir::new().unwrap();
    let tf = create_mock_qqnt_root(tmp.path());
    let archive_root = tmp.path().join("QVaultArchive");
    let quarantine_root = archive_root.join(".qvault_quarantine");
    let db = Database::open(&tmp.path().join("qvault.db")).unwrap();

    // 1. Detect QQNT account with BOTH FileRecv and nt_data/FileRecv
    let mut aliases = HashMap::new();
    aliases.insert("123456789".to_string(), "主 QQ 号".to_string());
    let accounts = discover_accounts_under_root(&tf, &aliases);
    assert_eq!(accounts.len(), 1);
    assert_eq!(accounts[0].version, "qqnt");
    assert_eq!(accounts[0].display_name, "主 QQ 号");
    assert_eq!(accounts[0].file_dirs.len(), 2);
    assert_eq!(accounts[0].video_dirs.len(), 1);

    // 2. Scan + FTS5 + Auto Rules
    let mut settings = AppSettings::default_with_dirs(
        archive_root.to_string_lossy().to_string(),
        quarantine_root.to_string_lossy().to_string(),
    );
    settings.qq_roots = vec![tf.to_string_lossy().to_string()];
    settings.account_aliases = aliases;
    settings.overdue_days = 0;
    settings.clean_empty_dirs = true;

    let rules = default_rules();
    let scan = scan_accounts_and_archive(&db, &settings, &rules, &accounts, |_| {}).unwrap();
    assert_eq!(scan.scanned_qq_files, 4); // 2 txt + 1 docx + 1 mp4 (jpg & nt_msg.db ignored)
    assert_eq!(scan.content_indexed, 3);
    assert!(scan.rules_applied >= 2);

    // Verify MobileFile channel detected cleanly
    let mobile = db
        .search_files(&SearchFilter {
            source_channel: Some("mobile_file".into()),
            ..Default::default()
        })
        .unwrap();
    assert_eq!(mobile.total, 1);
    assert_eq!(mobile.items[0].file_name, "复习笔记(1).txt");

    // 3. FTS5 Chinese full-text search
    let fts_res = db
        .search_files(&SearchFilter {
            query: Some("多级反馈队列".into()),
            search_content: Some(true),
            ..Default::default()
        })
        .unwrap();
    assert_eq!(fts_res.total, 1);
    assert_eq!(fts_res.items[0].file_name, "操作系统实验报告.docx");
    assert_eq!(fts_res.items[0].source_label, "学习/课件");
    assert!(fts_res.items[0].tags.contains(&"学习资料".to_string()));

    // GB18030 text check
    let gbk_text = extract_text_for_index(
        &tf.join("123456789").join("FileRecv").join("复习笔记.txt"),
        "txt",
        500,
    )
    .unwrap();
    assert!(gbk_text.contains("流水线冲突"));

    // 4. Hard-link zero-loss dedup & physical identity verification
    let dup = find_duplicates(&db, "all").unwrap();
    assert_eq!(dup.group_count, 1);
    let keep = dup.groups[0].items.iter().find(|i| i.recommended_keep).unwrap();
    let redundant = dup.groups[0].items.iter().find(|i| !i.recommended_keep).unwrap();

    let hl = cleanup_duplicates(&db, &settings, &[redundant.file_id], "hardlink").unwrap();
    assert_eq!(hl.processed_count, 1);
    assert_eq!(
        get_physical_file_id(Path::new(&keep.current_path)),
        get_physical_file_id(Path::new(&redundant.current_path))
    );
    assert_eq!(find_duplicates(&db, "all").unwrap().group_count, 0);

    // 5. Overdue Archive + Manifest + Rollback
    let preview = preview_overdue_archive(&db, &settings, Some(0), None, None).unwrap();
    assert_eq!(preview.total_candidates, 4);
    let arch =
        execute_archive(&db, &settings, Some(0), None, None, None, "manual", |_| {}).unwrap();
    assert_eq!(arch.moved_count, 3);
    assert_eq!(arch.skipped_duplicate_count, 1);
    assert!(archive_root.join("qvault_manifest.json").exists());
    assert!(tf.join("123456789").join("nt_qq").join("nt_db").join("nt_msg.db").exists());

    // Batch item details inspection
    let batch_items = db.list_batch_item_details(&arch.batch_id).unwrap();
    assert_eq!(batch_items.len(), 4);
    assert!(batch_items.iter().any(|i| i.action == "moved"));
    assert!(batch_items.iter().any(|i| i.action == "skipped"));

    // CSV export
    let csv_path = tmp.path().join("qq_export.csv");
    assert_eq!(export_files_csv(&db, &SearchFilter::default(), &csv_path).unwrap(), 4);

    // Rollback
    let rb = rollback_batch(&db, &arch.batch_id).unwrap();
    assert_eq!(rb.restored_count, 3);

    // Quarantine & restore
    let q_res = cleanup_duplicates(&db, &settings, &[redundant.file_id], "quarantine").unwrap();
    assert_eq!(q_res.processed_count, 1);
    let restored = restore_quarantined_files(&db, &[redundant.file_id]).unwrap();
    assert_eq!(restored.processed_count, 1);

    // Safe cache cleaner refuses `nt_db` & `FileRecv`
    let bad_clean = clean_safe_cache_paths(&[
        tf.join("123456789").join("nt_qq").join("nt_db").to_string_lossy().to_string(),
        tf.join("123456789").join("FileRecv").to_string_lossy().to_string(),
    ]);
    assert_eq!(bad_clean.cleaned_files, 0);
    assert_eq!(bad_clean.failed_count, 2);
}

#[test]
fn test_templates_scheduler_and_empty_dir_protection() {
    let dst = build_archive_destination_with_template(
        Path::new(r"D:\QVaultArchive"),
        "source_month",
        "document",
        1767225600,
        "QQ 12345",
        "学习/课件",
        "实验.docx",
    );
    assert!(dst.to_string_lossy().contains("学习_课件"));

    let mut s = AppSettings::default_with_dirs("D:\\Vault".into(), "D:\\Vault\\.q".into());
    s.auto_archive_schedule = "daily".into();
    s.auto_archive_hour = 22;
    assert!(is_auto_archive_due(&s, None, 1_770_000_000, 22));
    assert!(!is_auto_archive_due(&s, None, 1_770_000_000, 21));

    let tmp = TempDir::new().unwrap();
    let fr = tmp.path().join("FileRecv");
    let nested = fr.join("2026-10");
    fs::create_dir_all(&nested).unwrap();
    let removed = cleanup_empty_parent_dirs(&[nested.join("a.pdf")]);
    assert_eq!(removed, 1);
    assert!(fr.exists());
}

#[test]
fn test_direct_filerecv_root_detection_and_single_file_live_indexer() {
    let tmp = TempDir::new().unwrap();
    let tf = create_mock_qqnt_root(tmp.path());
    let direct_file_recv = tf.join("123456789").join("FileRecv");

    // User picks FileRecv directly as custom root
    let aliases = HashMap::new();
    let detected = discover_accounts_under_root(&direct_file_recv, &aliases);
    assert_eq!(detected.len(), 1);
    assert_eq!(detected[0].account_id, "123456789");
    assert_eq!(detected[0].file_dirs.len(), 1);

    // Fast single-file live watcher indexing
    let archive_root = tmp.path().join("Vault");
    let db = Database::open(&tmp.path().join("live.db")).unwrap();
    let settings = AppSettings::default_with_dirs(
        archive_root.to_string_lossy().to_string(),
        archive_root.join(".q").to_string_lossy().to_string(),
    );
    let rules = default_rules();

    let new_file = direct_file_recv.join("2026_差旅报销发票.txt");
    fs::write(&new_file, "北京出差高铁电子发票金额860元").unwrap();
    let indexed = index_single_file_path(&db, &settings, &rules, &new_file, &detected).unwrap();
    assert!(indexed);

    // Second call without modification should be a fast no-op
    let indexed_again =
        index_single_file_path(&db, &settings, &rules, &new_file, &detected).unwrap();
    assert!(!indexed_again);

    // Verify FTS5 content and auto-applied invoice rule
    let res = db
        .search_files(&SearchFilter {
            query: Some("高铁电子发票".into()),
            search_content: Some(true),
            ..Default::default()
        })
        .unwrap();
    assert_eq!(res.total, 1);
    assert_eq!(res.items[0].source_label, "财务/发票");
    assert!(res.items[0].tags.contains(&"发票".to_string()));
}

#[test]
fn test_channel_filter_only_duplicates_channels_stats_and_mobilefile_guard() {
    let tmp = TempDir::new().unwrap();
    let tf = create_mock_qqnt_root(tmp.path());
    let archive_root = tmp.path().join("Vault");
    let db = Database::open(&tmp.path().join("v2.db")).unwrap();

    let aliases = HashMap::new();
    let accounts = discover_accounts_under_root(&tf, &aliases);
    let mut settings = AppSettings::default_with_dirs(
        archive_root.to_string_lossy().to_string(),
        archive_root.join(".q").to_string_lossy().to_string(),
    );
    settings.overdue_days = 0;

    let rules = default_rules();
    scan_accounts_and_archive(&db, &settings, &rules, &accounts, |_| {}).unwrap();

    // only_duplicates filter returns the 2 identical copies
    let dup_only = db
        .search_files(&SearchFilter {
            only_duplicates: Some(true),
            ..Default::default()
        })
        .unwrap();
    assert_eq!(dup_only.total, 2);

    // Dashboard stats includes channels breakdown
    let stats = db.get_dashboard_stats(0, true).unwrap();
    assert!(stats.channels.iter().any(|c| c.channel == "qq_file"));
    assert!(stats.channels.iter().any(|c| c.channel == "mobile_file"));
    assert!(stats.channels.iter().any(|c| c.channel == "qq_video"));

    // DuplicateGroup carries is_cross_volume (false inside same TempDir)
    let dup_summary = find_duplicates(&db, "all").unwrap();
    assert_eq!(dup_summary.group_count, 1);
    assert!(!dup_summary.groups[0].is_cross_volume);

    // Channel-filtered archive preview for ONLY mobile_file
    let mobile_preview =
        preview_overdue_archive(&db, &settings, Some(0), Some("123456789"), Some("mobile_file"))
            .unwrap();
    assert_eq!(mobile_preview.total_candidates, 1);
    assert_eq!(mobile_preview.items[0].file_name, "复习笔记(1).txt");

    // MobileFile directory is also hard-blocked by cache cleaner
    let mobile_dir = tf.join("123456789").join("FileRecv").join("MobileFile");
    let blocked = clean_safe_cache_paths(&[mobile_dir.to_string_lossy().to_string()]);
    assert_eq!(blocked.cleaned_files, 0);
    assert_eq!(blocked.failed_count, 1);
}
