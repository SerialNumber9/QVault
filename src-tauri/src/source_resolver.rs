use std::path::Path;

/// Resolved origin metadata for a discovered QQ file.
///
/// The `source_contact`, `source_chat_name`, and `source_chat_type` fields are
/// reserved extension points so a future QQNT local database (`nt_msg.db`) resolver
/// can enrich files with exact sender/group metadata without changing storage schema.
#[derive(Debug, Clone)]
pub struct ResolvedSource {
    pub source_account: String,
    pub source_channel: String,
    pub source_label: String,
    pub source_contact: Option<String>,
    pub source_chat_name: Option<String>,
    pub source_chat_type: Option<String>,
}

pub trait SourceResolver: Send + Sync {
    #[allow(dead_code)]
    fn name(&self) -> &'static str;

    fn resolve(
        &self,
        path: &Path,
        account_id: &str,
        channel: &str,
        account_alias: Option<&str>,
    ) -> ResolvedSource;
}

pub struct FilesystemSourceResolver;

impl SourceResolver for FilesystemSourceResolver {
    fn name(&self) -> &'static str {
        "filesystem"
    }

    fn resolve(
        &self,
        path: &Path,
        account_id: &str,
        channel: &str,
        account_alias: Option<&str>,
    ) -> ResolvedSource {
        let display_account = account_alias
            .filter(|a| !a.trim().is_empty())
            .unwrap_or(account_id);

        // Detect QQ's `FileRecv/MobileFile` (files transferred from mobile QQ)
        let lower_path = path.to_string_lossy().to_ascii_lowercase();
        let effective_channel = if channel == "qq_file"
            && (lower_path.contains("\\mobilefile\\") || lower_path.contains("/mobilefile/"))
        {
            "mobile_file"
        } else {
            channel
        };

        let channel_label = match effective_channel {
            "qq_file" => "QQ 接收文件",
            "mobile_file" => "手机传文件",
            "qq_video" => "QQ 聊天视频",
            "archive" => "归档库",
            other => other,
        };

        let source_label = if account_id == "archive" || account_id.is_empty() {
            channel_label.to_string()
        } else {
            format!("{} · {}", display_account, channel_label)
        };

        ResolvedSource {
            source_account: account_id.to_string(),
            source_channel: effective_channel.to_string(),
            source_label,
            source_contact: None,
            source_chat_name: None,
            source_chat_type: None,
        }
    }
}
