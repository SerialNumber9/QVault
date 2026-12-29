import { useCallback, useEffect, useState } from "react";
import { Play, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { api } from "../api";
import type { FileRule } from "../types";

interface RulesViewProps {
  onDataChanged: () => void;
  onNotify: (msg: string, type?: "info" | "success" | "error") => void;
}

export function RulesView({ onDataChanged, onNotify }: RulesViewProps) {
  const [rules, setRules] = useState<FileRule[]>([]);
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);

  const loadRules = useCallback(async () => {
    try {
      const list = await api.getRules();
      setRules(list);
    } catch (err) {
      onNotify(`加载规则失败：${String(err)}`, "error");
    }
  }, [onNotify]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const addRule = () => {
    setRules((prev) => [
      ...prev,
      {
        id: `rule_${Date.now()}`,
        name: "新建 QQ 自动规则",
        enabled: true,
        name_keywords: ["关键词"],
        extensions: [],
        assign_source_label: "自定义来源",
        assign_tags: ["自动标记"],
      },
    ]);
  };

  const updateRule = (idx: number, patch: Partial<FileRule>) => {
    setRules((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    );
  };

  const removeRule = (idx: number) => {
    setRules((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await api.saveRules(rules);
      setRules(saved);
      onNotify("已保存自动分类与打标规则", "success");
    } catch (err) {
      onNotify(`保存规则失败：${String(err)}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleApplyAll = async () => {
    setApplying(true);
    try {
      await api.saveRules(rules);
      const res = await api.applyRulesAll();
      onNotify(
        `规则执行完成：命中 ${res.matched_files} 个文件，更新了 ${res.updated_files} 个文件的来源与标签`,
        "success"
      );
      onDataChanged();
    } catch (err) {
      onNotify(`应用规则失败：${String(err)}`, "error");
    } finally {
      setApplying(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <p className="page-desc">
            根据文件名关键词与扩展名，在每次 QQ 扫描时自动归类来源（如学习/课件、财务/发票、项目/合同）并追加标签
          </p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={addRule}>
            <Plus size={14} /> 新建规则
          </button>
          <button className="btn" disabled={saving} onClick={handleSave}>
            <Save size={14} /> {saving ? "保存中..." : "保存规则"}
          </button>
          <button
            className="btn btn-primary"
            disabled={applying}
            onClick={handleApplyAll}
          >
            <Play size={14} />
            {applying ? "应用中..." : "对全部现有文件应用规则"}
          </button>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {rules.map((rule, idx) => (
          <div key={rule.id} className="card">
            <div className="card-header" style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1 }}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  className={`qq-switch ${rule.enabled ? "checked" : ""}`}
                  onClick={() => updateRule(idx, { enabled: !rule.enabled })}
                />
                <Sparkles size={15} color="var(--accent)" />
                <input
                  className="input"
                  style={{ fontWeight: 600, maxWidth: 260 }}
                  value={rule.name}
                  onChange={(e) => updateRule(idx, { name: e.target.value })}
                />
              </div>
              <button
                className="btn btn-ghost"
                title="删除此规则"
                onClick={() => removeRule(idx)}
              >
                <Trash2 size={15} color="var(--danger)" />
              </button>
            </div>

            <div className="two-col">
              <div className="form-row">
                <label className="form-label">文件名关键词（逗号分隔，任一命中即可）</label>
                <input
                  className="input"
                  value={rule.name_keywords.join(", ")}
                  onChange={(e) =>
                    updateRule(idx, {
                      name_keywords: e.target.value
                        .split(/[,，]/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="如：课件, 讲义, PPT, 实验"
                />
              </div>
              <div className="form-row">
                <label className="form-label">限定扩展名（留空不限，如 pdf, pptx, zip）</label>
                <input
                  className="input"
                  value={rule.extensions.join(", ")}
                  onChange={(e) =>
                    updateRule(idx, {
                      extensions: e.target.value
                        .split(/[,，\s]+/)
                        .map((s) => s.trim().toLowerCase().replace(/^\./, ""))
                        .filter(Boolean),
                    })
                  }
                  placeholder="留空表示不限扩展名"
                />
              </div>
              <div className="form-row">
                <label className="form-label">自动设置来源备注（不覆盖用户手工修改）</label>
                <input
                  className="input"
                  value={rule.assign_source_label ?? ""}
                  onChange={(e) =>
                    updateRule(idx, {
                      assign_source_label: e.target.value.trim() || null,
                    })
                  }
                  placeholder="如：学习/课件"
                />
              </div>
              <div className="form-row">
                <label className="form-label">自动追加标签（逗号分隔）</label>
                <input
                  className="input"
                  value={rule.assign_tags.join(", ")}
                  onChange={(e) =>
                    updateRule(idx, {
                      assign_tags: e.target.value
                        .split(/[,，\s]+/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="如：学习, 课件"
                />
              </div>
            </div>
          </div>
        ))}

        {rules.length === 0 && (
          <div className="card">
            <div className="empty-state">
              <span>暂无规则，点击右上角「新建规则」开始配置自动分类</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
