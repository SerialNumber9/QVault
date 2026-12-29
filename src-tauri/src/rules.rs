use crate::db::Database;
use crate::models::{FileRecord, FileRule, RuleApplySummary};

pub fn default_rules() -> Vec<FileRule> {
    vec![
        FileRule {
            id: "rule_study".to_string(),
            name: "课程课件与学习资料".to_string(),
            enabled: true,
            name_keywords: vec![
                "课件".into(),
                "讲义".into(),
                "实验".into(),
                "作业".into(),
                "复习".into(),
                "试卷".into(),
                "论文".into(),
            ],
            extensions: vec![],
            assign_source_label: Some("学习/课件".to_string()),
            assign_tags: vec!["学习资料".into()],
        },
        FileRule {
            id: "rule_finance".to_string(),
            name: "财务与发票自动归类".to_string(),
            enabled: true,
            name_keywords: vec![
                "发票".into(),
                "报销".into(),
                "对账".into(),
                "财务".into(),
                "税".into(),
                "invoice".into(),
            ],
            extensions: vec![],
            assign_source_label: Some("财务/发票".to_string()),
            assign_tags: vec!["财务".into(), "发票".into()],
        },
        FileRule {
            id: "rule_contract".to_string(),
            name: "合同与项目方案".to_string(),
            enabled: true,
            name_keywords: vec![
                "合同".into(),
                "协议".into(),
                "报价".into(),
                "需求".into(),
                "方案".into(),
            ],
            extensions: vec![],
            assign_source_label: Some("项目/合同".to_string()),
            assign_tags: vec!["合同方案".into()],
        },
        FileRule {
            id: "rule_packages".to_string(),
            name: "压缩包与软件安装包".to_string(),
            enabled: true,
            name_keywords: vec!["setup".into(), "安装包".into(), "整合包".into()],
            extensions: vec!["exe".into(), "msi".into(), "apk".into()],
            assign_source_label: None,
            assign_tags: vec!["安装包".into()],
        },
    ]
}

pub fn evaluate_rules_for_file(
    file: &FileRecord,
    rules: &[FileRule],
) -> Option<(Option<String>, Vec<String>)> {
    let lower_name = file.file_name.to_ascii_lowercase();
    let lower_ext = file.extension.to_ascii_lowercase();

    let mut matched = false;
    let mut merged_tags = file.tags.clone();
    let mut assigned_label: Option<String> = None;

    for rule in rules {
        if !rule.enabled {
            continue;
        }
        let has_kw = !rule.name_keywords.is_empty();
        let has_ext = !rule.extensions.is_empty();
        if !has_kw && !has_ext {
            continue;
        }

        let kw_match = if has_kw {
            rule.name_keywords
                .iter()
                .filter(|k| !k.trim().is_empty())
                .any(|k| lower_name.contains(&k.trim().to_ascii_lowercase()))
        } else {
            false
        };

        let ext_match = if has_ext {
            rule.extensions
                .iter()
                .filter(|e| !e.trim().is_empty())
                .any(|e| lower_ext == e.trim().trim_start_matches('.').to_ascii_lowercase())
        } else {
            false
        };

        if kw_match || ext_match {
            matched = true;
            for tag in &rule.assign_tags {
                let t = tag.trim().to_string();
                if !t.is_empty() && !merged_tags.contains(&t) {
                    merged_tags.push(t);
                }
            }
            if assigned_label.is_none() {
                if let Some(ref lbl) = rule.assign_source_label {
                    let trimmed = lbl.trim();
                    if !trimmed.is_empty() && file.source_label != trimmed {
                        assigned_label = Some(trimmed.to_string());
                    }
                }
            }
        }
    }

    if !matched {
        return None;
    }

    let tags_changed = merged_tags != file.tags;
    if tags_changed || assigned_label.is_some() {
        Some((assigned_label, merged_tags))
    } else {
        None
    }
}

pub fn apply_rules_to_all_files(
    db: &Database,
    rules: &[FileRule],
) -> Result<RuleApplySummary, String> {
    let active = db.list_all_active_files()?;
    let mut matched_files = 0usize;
    let mut updated_files = 0usize;

    for file in &active {
        if let Some((new_label, new_tags)) = evaluate_rules_for_file(file, rules) {
            matched_files += 1;
            db.update_file_metadata(file.id, new_label, Some(new_tags))?;
            updated_files += 1;
        }
    }

    Ok(RuleApplySummary {
        matched_files,
        updated_files,
    })
}
