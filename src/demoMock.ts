import type {
  AppSettings,
  ArchivePreview,
  CacheFolderItem,
  DashboardStats,
  DedupSummary,
  FilePreviewData,
  FileRecord,
  FileRule,
  LiveWatcherStatus,
  MigrationBatch,
  MigrationItemDetail,
  QqDetectionResult,
  SearchFilter,
  SearchResult,
  SourceFacets,
} from "./types";

const now = Math.floor(Date.now() / 1000);
const day = 86400;

let demoSettings: AppSettings = {
  qq_roots: [],
  archive_root: "D:\\QVaultArchive",
  quarantine_root: "D:\\QVaultArchive\\.qvault_quarantine",
  overdue_days: 30,
  include_videos: true,
  move_mode: "move",
  duplicate_strategy: "skip_keep_source",
  account_aliases: { "100861234": "主 QQ 号" },
  auto_scan_on_startup: true,
  enable_content_index: true,
  clean_empty_dirs: true,
  auto_archive_schedule: "daily",
  auto_archive_hour: 21,
  minimize_to_tray: true,
  theme: "light",
  archive_template: "category_month",
  enable_live_watcher: true,
  launch_on_startup: true,
};

const demoFiles: FileRecord[] = [
  {
    id: 1,
    current_path: "D:\\QVaultArchive\\文档\\2026-10\\操作系统多级反馈队列实验报告.docx",
    original_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\nt_qq\\nt_data\\FileRecv\\2026-10\\操作系统多级反馈队列实验报告.docx",
    file_name: "操作系统多级反馈队列实验报告.docx",
    extension: "docx",
    category: "document",
    size_bytes: 4_215_800,
    quick_hash: "q11290ab",
    sha256: "q11290ab7c104c92a47d1d6b8f8c44e99e5b88ab1234567890abcdef11223344",
    modified_at: now - 54 * day,
    created_at: now - 54 * day,
    location_status: "archived",
    source_account: "100861234",
    source_channel: "qq_file",
    source_label: "学习/课件",
    source_contact: null,
    source_chat_name: null,
    source_chat_type: null,
    tags: ["学习资料", "实验"],
    content_snippet: "本实验基于 Linux 内核进程调度模型，实现了三级时间片轮转与多级反馈队列调度算法，并对比了平均周转时间……",
    match_snippet: null,
    archived_at: now - 10 * day,
    batch_id: "qq-batch-1",
  },
  {
    id: 2,
    current_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\nt_qq\\nt_data\\Video\\2026-09\\社团晚会高清剪辑_终版.mp4",
    original_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\nt_qq\\nt_data\\Video\\2026-09\\社团晚会高清剪辑_终版.mp4",
    file_name: "社团晚会高清剪辑_终版.mp4",
    extension: "mp4",
    category: "video",
    size_bytes: 842_110_400,
    quick_hash: "q8821acc",
    sha256: "q8821acc81123492a47d1d6b8f8c44e99e5b88ab9876543210abcdef55667788",
    modified_at: now - 88 * day,
    created_at: now - 88 * day,
    location_status: "qq",
    source_account: "100861234",
    source_channel: "qq_video",
    source_label: "主 QQ 号 · QQ 聊天视频",
    source_contact: null,
    source_chat_name: null,
    source_chat_type: null,
    tags: ["视频素材"],
    content_snippet: null,
    match_snippet: null,
    archived_at: null,
    batch_id: null,
  },
  {
    id: 3,
    current_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\FileRecv\\MobileFile\\2026期末复习重点梳理.pdf",
    original_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\FileRecv\\MobileFile\\2026期末复习重点梳理.pdf",
    file_name: "2026期末复习重点梳理.pdf",
    extension: "pdf",
    category: "document",
    size_bytes: 12_840_200,
    quick_hash: "q33199dd",
    sha256: "q33199dd81123492a47d1d6b8f8c44e99e5b88ab111122223333444455556666",
    modified_at: now - 39 * day,
    created_at: now - 39 * day,
    location_status: "qq",
    source_account: "100861234",
    source_channel: "mobile_file",
    source_label: "主 QQ 号 · 手机传文件",
    source_contact: null,
    source_chat_name: null,
    source_chat_type: null,
    tags: ["学习资料"],
    content_snippet: "计算机网络 TCP 拥塞控制、慢启动、快重传与 HTTP/3 QUIC 协议核心考点整理",
    match_snippet: null,
    archived_at: null,
    batch_id: null,
  },
  {
    id: 4,
    current_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\FileRecv\\设计资源整合包_v4.zip",
    original_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\FileRecv\\设计资源整合包_v4.zip",
    file_name: "设计资源整合包_v4.zip",
    extension: "zip",
    category: "archive",
    size_bytes: 468_210_000,
    quick_hash: "q77122ee",
    sha256: "q77122ee81123492a47d1d6b8f8c44e99e5b88abccccddddeeeeffff11112222",
    modified_at: now - 63 * day,
    created_at: now - 63 * day,
    location_status: "qq",
    source_account: "100861234",
    source_channel: "qq_file",
    source_label: "主 QQ 号 · QQ 接收文件",
    source_contact: null,
    source_chat_name: null,
    source_chat_type: null,
    tags: ["安装包"],
    content_snippet: null,
    match_snippet: null,
    archived_at: null,
    batch_id: null,
  },
  {
    id: 5,
    current_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\FileRecv\\设计资源整合包_v4(1).zip",
    original_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\FileRecv\\设计资源整合包_v4(1).zip",
    file_name: "设计资源整合包_v4(1).zip",
    extension: "zip",
    category: "archive",
    size_bytes: 468_210_000,
    quick_hash: "q77122ee",
    sha256: "q77122ee81123492a47d1d6b8f8c44e99e5b88abccccddddeeeeffff11112222",
    modified_at: now - 59 * day,
    created_at: now - 59 * day,
    location_status: "qq",
    source_account: "100861234",
    source_channel: "qq_file",
    source_label: "主 QQ 号 · QQ 接收文件",
    source_contact: null,
    source_chat_name: null,
    source_chat_type: null,
    tags: ["安装包"],
    content_snippet: null,
    match_snippet: null,
    archived_at: null,
    batch_id: null,
  },
];

let demoRules: FileRule[] = [
  {
    id: "rule_study",
    name: "课程课件与学习资料",
    enabled: true,
    name_keywords: ["课件", "讲义", "实验", "作业", "复习", "试卷", "论文"],
    extensions: [],
    assign_source_label: "学习/课件",
    assign_tags: ["学习资料"],
  },
  {
    id: "rule_finance",
    name: "财务与发票自动归类",
    enabled: true,
    name_keywords: ["发票", "报销", "对账", "财务", "税", "invoice"],
    extensions: [],
    assign_source_label: "财务/发票",
    assign_tags: ["财务", "发票"],
  },
  {
    id: "rule_contract",
    name: "合同与项目方案",
    enabled: true,
    name_keywords: ["合同", "协议", "报价", "需求", "方案"],
    extensions: [],
    assign_source_label: "项目/合同",
    assign_tags: ["合同方案"],
  },
  {
    id: "rule_packages",
    name: "压缩包与软件安装包",
    enabled: true,
    name_keywords: ["setup", "安装包", "整合包"],
    extensions: ["exe", "msi", "apk"],
    assign_source_label: null,
    assign_tags: ["安装包"],
  },
];

export const demoMock = {
  getSettings: async (): Promise<AppSettings> => ({ ...demoSettings }),
  saveSettings: async (s: AppSettings): Promise<AppSettings> => {
    demoSettings = { ...s };
    return { ...demoSettings };
  },
  resetSettings: async (): Promise<AppSettings> => {
    demoSettings = {
      ...demoSettings,
      overdue_days: 30,
      move_mode: "move",
      duplicate_strategy: "skip_keep_source",
      archive_template: "category_month",
      enable_content_index: true,
      enable_live_watcher: true,
    };
    return { ...demoSettings };
  },
  getWatcherStatus: async (): Promise<LiveWatcherStatus> => ({
    active: demoSettings.enable_live_watcher,
    watched_dirs: 3,
    last_event_file: "2026期末复习重点梳理.pdf",
  }),
  getRules: async (): Promise<FileRule[]> => [...demoRules],
  saveRules: async (r: FileRule[]): Promise<FileRule[]> => {
    demoRules = [...r];
    return [...demoRules];
  },
  applyRulesAll: async () => ({ matched_files: 4, updated_files: 2 }),
  detectQq: async (): Promise<QqDetectionResult> => ({
    detected_roots: ["C:\\Users\\Demo\\Documents\\Tencent Files"],
    accounts: [
      {
        account_id: "100861234",
        display_name: "主 QQ 号",
        version: "qqnt",
        root_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234",
        file_dirs: [
          "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\nt_qq\\nt_data\\FileRecv",
          "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\FileRecv",
        ],
        video_dirs: [
          "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\nt_qq\\nt_data\\Video",
        ],
        file_count: 1846,
        video_count: 238,
        total_size: 8_420_000_000,
      },
      {
        account_id: "900128899",
        display_name: "QQ 900128899",
        version: "tim",
        root_path: "C:\\Users\\Demo\\Documents\\Tencent Files\\TIM\\900128899",
        file_dirs: ["C:\\Users\\Demo\\Documents\\Tencent Files\\TIM\\900128899\\FileRecv"],
        video_dirs: [],
        file_count: 412,
        video_count: 14,
        total_size: 1_360_000_000,
      },
    ],
    detection_notes: [
      "从 QQ UserDataInfo.ini 解析到存储目录: C:\\Users\\Demo\\Documents\\Tencent Files",
    ],
  }),
  scanFiles: async () => ({
    scanned_qq_files: 2510,
    scanned_archived_files: 1920,
    newly_indexed: 14,
    updated: 2496,
    removed_missing: 1,
    hashed_files: 14,
    content_indexed: 11,
    rules_applied: 6,
    duration_ms: 720,
  }),
  getDashboardStats: async (): Promise<DashboardStats> => ({
    total_files: 4430,
    total_size: 18_420_000_000,
    qq_files: 2510,
    qq_size: 9_780_000_000,
    archived_files: 1920,
    archived_size: 8_640_000_000,
    quarantined_files: 9,
    quarantined_size: 380_000_000,
    overdue_files: 1420,
    overdue_size: 5_920_000_000,
    duplicate_groups: 42,
    duplicate_reclaimable_size: 2_380_000_000,
    content_indexed_files: 2180,
    categories: [
      { category: "archive", label: "压缩包", count: 312, total_size: 6_920_000_000 },
      { category: "video", label: "视频", count: 252, total_size: 5_480_000_000 },
      { category: "document", label: "文档", count: 2140, total_size: 3_120_000_000 },
      { category: "presentation", label: "演示文稿", count: 520, total_size: 1_540_000_000 },
      { category: "code_or_installer", label: "代码与安装包", count: 386, total_size: 860_000_000 },
      { category: "spreadsheet", label: "表格", count: 820, total_size: 500_000_000 },
    ],
    channels: [
      { channel: "archive", label: "归档文件库", count: 1920, total_size: 8_640_000_000 },
      { channel: "qq_file", label: "QQ 接收文件", count: 1712, total_size: 5_640_000_000 },
      { channel: "qq_video", label: "QQ 聊天视频", count: 252, total_size: 2_820_000_000 },
      { channel: "mobile_file", label: "手机传文件 (MobileFile)", count: 546, total_size: 1_320_000_000 },
    ],
    monthly_trend: [
      { month: "2026-01", qq_bytes: 120_000_000, archived_bytes: 820_000_000, file_count: 240 },
      { month: "2026-02", qq_bytes: 150_000_000, archived_bytes: 910_000_000, file_count: 275 },
      { month: "2026-03", qq_bytes: 190_000_000, archived_bytes: 1_060_000_000, file_count: 310 },
      { month: "2026-04", qq_bytes: 220_000_000, archived_bytes: 1_150_000_000, file_count: 342 },
      { month: "2026-05", qq_bytes: 260_000_000, archived_bytes: 1_240_000_000, file_count: 380 },
      { month: "2026-06", qq_bytes: 340_000_000, archived_bytes: 1_410_000_000, file_count: 425 },
      { month: "2026-07", qq_bytes: 510_000_000, archived_bytes: 1_360_000_000, file_count: 512 },
      { month: "2026-08", qq_bytes: 790_000_000, archived_bytes: 1_210_000_000, file_count: 560 },
      { month: "2026-09", qq_bytes: 1_320_000_000, archived_bytes: 1_190_000_000, file_count: 684 },
      { month: "2026-10", qq_bytes: 1_780_000_000, archived_bytes: 1_040_000_000, file_count: 712 },
      { month: "2026-11", qq_bytes: 2_180_000_000, archived_bytes: 720_000_000, file_count: 642 },
      { month: "2026-12", qq_bytes: 2_600_000_000, archived_bytes: 470_000_000, file_count: 515 },
    ],
    top_largest_files: [...demoFiles].sort((a, b) => b.size_bytes - a.size_bytes),
    last_scan_at: now - 120,
    last_auto_archive_at: now - day,
  }),
  searchFiles: async (filter: SearchFilter): Promise<SearchResult> => {
    let items = [...demoFiles];
    if (filter.location_status && filter.location_status !== "all") {
      items = items.filter((f) => f.location_status === filter.location_status);
    }
    if (filter.category && filter.category !== "all") {
      items = items.filter((f) => f.category === filter.category);
    }
    if (filter.source_channel && filter.source_channel !== "all") {
      items = items.filter((f) => f.source_channel === filter.source_channel);
    }
    if (filter.only_duplicates) {
      const counts = new Map<string, number>();
      for (const f of demoFiles) {
        if (f.sha256) counts.set(f.sha256, (counts.get(f.sha256) ?? 0) + 1);
      }
      items = items.filter((f) => f.sha256 && (counts.get(f.sha256) ?? 0) > 1);
    }
    if (filter.time_from) {
      items = items.filter((f) => f.modified_at >= filter.time_from!);
    }
    if (filter.time_to) {
      items = items.filter((f) => f.modified_at <= filter.time_to!);
    }
    if (filter.query?.trim()) {
      const q = filter.query.trim().toLowerCase();
      items = items
        .filter(
          (f) =>
            f.file_name.toLowerCase().includes(q) ||
            f.source_label.toLowerCase().includes(q) ||
            (filter.search_content !== false &&
              (f.content_snippet ?? "").toLowerCase().includes(q))
        )
        .map((f) => ({
          ...f,
          match_snippet:
            filter.search_content !== false &&
            (f.content_snippet ?? "").toLowerCase().includes(q)
              ? f.content_snippet
              : null,
        }));
    }
    return {
      items,
      total: items.length,
      total_size: items.reduce((a, b) => a + b.size_bytes, 0),
    };
  },
  getSourceFacets: async (): Promise<SourceFacets> => ({
    accounts: ["100861234", "900128899", "archive"],
    labels: ["学习/课件", "主 QQ 号 · 手机传文件", "主 QQ 号 · QQ 接收文件", "主 QQ 号 · QQ 聊天视频"],
    tags: ["学习资料", "实验", "安装包", "视频素材"],
  }),
  getFilePreview: async (fileId: number): Promise<FilePreviewData> => {
    const f = demoFiles.find((i) => i.id === fileId);
    return {
      file_id: fileId,
      kind: f?.content_snippet ? "text" : "none",
      content: f?.content_snippet ?? null,
      truncated: false,
      duplicate_count: f?.id === 4 || f?.id === 5 ? 1 : 0,
    };
  },
  previewArchive: async (overdueDays?: number): Promise<ArchivePreview> => ({
    overdue_days: overdueDays ?? demoSettings.overdue_days,
    target_root: demoSettings.archive_root,
    move_mode: demoSettings.move_mode,
    duplicate_strategy: demoSettings.duplicate_strategy,
    total_candidates: 3,
    total_size: 1_323_160_600,
    duplicate_count: 1,
    duplicate_size: 468_210_000,
    items: [
      {
        file_id: 2,
        file_name: "社团晚会高清剪辑_终版.mp4",
        category: "video",
        size_bytes: 842_110_400,
        modified_at: now - 88 * day,
        source_label: "主 QQ 号 · QQ 聊天视频",
        src_path: demoFiles[1].current_path,
        dst_path: "D:\\QVaultArchive\\视频\\2026-09\\社团晚会高清剪辑_终版.mp4",
        is_duplicate_in_archive: false,
        existing_archive_path: null,
      },
      {
        file_id: 3,
        file_name: "2026期末复习重点梳理.pdf",
        category: "document",
        size_bytes: 12_840_200,
        modified_at: now - 39 * day,
        source_label: "主 QQ 号 · 手机传文件",
        src_path: demoFiles[2].current_path,
        dst_path: "D:\\QVaultArchive\\文档\\2026-11\\2026期末复习重点梳理.pdf",
        is_duplicate_in_archive: false,
        existing_archive_path: null,
      },
      {
        file_id: 5,
        file_name: "设计资源整合包_v4(1).zip",
        category: "archive",
        size_bytes: 468_210_000,
        modified_at: now - 59 * day,
        source_label: "主 QQ 号 · QQ 接收文件",
        src_path: demoFiles[4].current_path,
        dst_path: "D:\\QVaultArchive\\压缩包\\2026-10\\设计资源整合包_v4(1).zip",
        is_duplicate_in_archive: true,
        existing_archive_path: "D:\\QVaultArchive\\压缩包\\2026-10\\设计资源整合包_v4.zip",
      },
    ],
  }),
  listMigrationBatches: async (): Promise<MigrationBatch[]> => [
    {
      batch_id: "qq-batch-1",
      created_at: now - day,
      mode: "move",
      trigger_source: "scheduled",
      overdue_days: 30,
      target_root: "D:\\QVaultArchive",
      moved_count: 168,
      skipped_duplicate_count: 23,
      failed_count: 0,
      total_bytes: 2_140_000_000,
      status: "completed",
    },
  ],
  listBatchItemDetails: async (_batchId: string): Promise<MigrationItemDetail[]> => [
    {
      id: 1,
      file_id: 1,
      src_path: demoFiles[0].original_path,
      dst_path: demoFiles[0].current_path,
      size_bytes: demoFiles[0].size_bytes,
      action: "moved",
      status: "done",
      error_msg: null,
    },
    {
      id: 2,
      file_id: 5,
      src_path: demoFiles[4].current_path,
      dst_path: "D:\\QVaultArchive\\压缩包\\2026-10\\设计资源整合包_v4.zip",
      size_bytes: demoFiles[4].size_bytes,
      action: "skipped",
      status: "done",
      error_msg: "归档库已存在相同内容文件，已跳过",
    },
  ],
  findDuplicates: async (): Promise<DedupSummary> => ({
    group_count: 1,
    total_duplicate_files: 1,
    reclaimable_bytes: 468_210_000,
    groups: [
      {
        sha256: "q77122ee81123492a47d1d6b8f8c44e99e5b88abccccddddeeeeffff11112222",
        size_bytes: 468_210_000,
        reclaimable_bytes: 468_210_000,
        category: "archive",
        is_cross_volume: false,
        items: [
          {
            file_id: 4,
            file_name: "设计资源整合包_v4.zip",
            current_path: demoFiles[3].current_path,
            location_status: "qq",
            source_label: "主 QQ 号 · QQ 接收文件",
            modified_at: now - 63 * day,
            size_bytes: 468_210_000,
            recommended_keep: true,
            already_hardlinked: false,
          },
          {
            file_id: 5,
            file_name: "设计资源整合包_v4(1).zip",
            current_path: demoFiles[4].current_path,
            location_status: "qq",
            source_label: "主 QQ 号 · QQ 接收文件",
            modified_at: now - 59 * day,
            size_bytes: 468_210_000,
            recommended_keep: false,
            already_hardlinked: false,
          },
        ],
      },
    ],
  }),
  scanQqCaches: async (): Promise<CacheFolderItem[]> => [
    {
      id: "qcache-1",
      account_name: "主 QQ 号",
      category_label: "QQNT 运行缓存 (nt_data\\Cache)",
      path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\nt_qq\\nt_data\\Cache",
      file_count: 2418,
      size_bytes: 1_680_000_000,
      safety_note: "QQNT 界面与缩略图缓存，可安全释放",
    },
    {
      id: "qcache-2",
      account_name: "主 QQ 号",
      category_label: "QQNT 临时目录 (nt_temp)",
      path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\nt_qq\\nt_temp",
      file_count: 420,
      size_bytes: 486_000_000,
      safety_note: "QQNT 下载临时缓存与运行残留，清理不影响聊天记录与已接收文件",
    },
    {
      id: "qcache-3",
      account_name: "主 QQ 号",
      category_label: "QQNT 崩溃转储日志 (CrashDump)",
      path: "C:\\Users\\Demo\\Documents\\Tencent Files\\100861234\\nt_qq\\nt_data\\CrashDump",
      file_count: 14,
      size_bytes: 215_000_000,
      safety_note: "QQNT 异常崩溃生成的转储文件 (.dmp)，可安全释放",
    },
  ],
};
