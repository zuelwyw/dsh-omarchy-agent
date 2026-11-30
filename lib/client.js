window.__ModuleLoader__.load({
	id: "dsh-omarchy-agent",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var import_jsx_runtime = require("react/jsx-runtime");
var inject = ["slots"];
var TOOLS = [
  "omarchy_status",
  "omarchy_catalog",
  "omarchy_theme",
  "omarchy_hypr",
  "omarchy_diagnose",
  "omarchy_source",
  "omarchy_agent",
  "omarchy_plugin",
  "omarchy_shell",
  "omarchy_panel"
];
var LOCALE_NS = "dsh-omarchy-agent";
var zh = {
  "label.omarchy_status": "Omarchy \u72B6\u6001",
  "label.omarchy_catalog": "Omarchy \u547D\u4EE4",
  "label.omarchy_theme": "Omarchy \u4E3B\u9898",
  "label.omarchy_hypr": "Hyprland",
  "label.omarchy_diagnose": "Omarchy \u8BCA\u65AD",
  "label.omarchy_source": "Omarchy \u6E90\u7801",
  "label.omarchy_agent": "Omarchy Agent",
  "label.omarchy_plugin": "Omarchy \u63D2\u4EF6",
  "label.omarchy_shell": "Omarchy Shell",
  "label.omarchy_panel": "Harness \u9762\u677F",
  "status.running": "\u6267\u884C\u4E2D\u2026",
  "status.reading": "\u6B63\u5728\u8BFB\u53D6 Omarchy \u72B6\u6001\u2026",
  "status.failed": "\u5931\u8D25",
  "status.toolFailed": "\u5DE5\u5177\u6267\u884C\u5931\u8D25\u3002",
  "summary.display_one": "1 \u4E2A\u663E\u793A\u5668",
  "summary.displays": "{count} \u4E2A\u663E\u793A\u5668",
  "summary.command_one": "1 \u6761\u547D\u4EE4",
  "summary.commands": "{count} \u6761\u547D\u4EE4",
  "summary.changed": "\u5DF2\u66F4\u6539",
  "summary.notChanged": "\u672A\u66F4\u6539",
  "summary.themes": "{count} \u4E2A\u4E3B\u9898",
  "summary.state": "\u72B6\u6001",
  "summary.crash_one": "1 \u6B21\u5D29\u6E83",
  "summary.crashes": "{count} \u6B21\u5D29\u6E83",
  "summary.failedUnit_one": "1 \u4E2A\u5931\u8D25\u5355\u5143",
  "summary.failedUnits": "{count} \u4E2A\u5931\u8D25\u5355\u5143",
  "summary.match_one": "1 \u6761\u5339\u914D",
  "summary.matches": "{count} \u6761\u5339\u914D",
  "summary.file_one": "1 \u4E2A\u6587\u4EF6",
  "summary.files": "{count} \u4E2A\u6587\u4EF6",
  "summary.usageRecord_one": "1 \u6761\u7528\u91CF\u8BB0\u5F55",
  "summary.usageRecords": "{count} \u6761\u7528\u91CF\u8BB0\u5F55",
  "summary.none": "\u65E0",
  "summary.default": "\u9ED8\u8BA4\uFF1A{agent} \xB7 dsh {state}",
  "summary.supported": "\u53D7\u652F\u6301",
  "summary.notListed": "\u672A\u5217\u51FA",
  "summary.valid": "\u6709\u6548",
  "summary.invalid": "\u65E0\u6548",
  "summary.plugin_one": "1 \u4E2A\u63D2\u4EF6",
  "summary.plugins": "{count} \u4E2A\u63D2\u4EF6",
  "summary.activate": "\u6FC0\u6D3B {id}",
  "summary.panelSignals": "\u9762\u677F\u4FE1\u53F7",
  "body.noData": "\u6CA1\u6709\u7ED3\u679C\u6570\u636E\u3002",
  "body.noCommands": "\u6CA1\u6709\u5339\u914D\u7684\u547D\u4EE4\u3002",
  "body.theme": "\u4E3B\u9898",
  "body.hyprland": "Hyprland",
  "body.displays": "\u663E\u793A\u5668",
  "body.workspaces": "\u5DE5\u4F5C\u533A",
  "body.activeWindow": "\u6D3B\u52A8\u7A97\u53E3",
  "body.failedUserUnits": "\u5931\u8D25\u7684\u7528\u6237\u5355\u5143",
  "body.action": "\u64CD\u4F5C",
  "body.changed": "\u5DF2\u66F4\u6539",
  "body.target": "\u76EE\u6807",
  "body.entries": "\u6761\u76EE",
  "body.crashes": "\u5D29\u6E83",
  "body.failedUnits": "\u5931\u8D25\u5355\u5143",
  "body.default": "\u9ED8\u8BA4",
  "body.dshListed": "dsh \u5DF2\u5217\u51FA",
  "body.dshInstalled": "dsh \u5DF2\u5B89\u88C5",
  "body.usageCollector": "\u7528\u91CF\u91C7\u96C6\u5668",
  "body.agentsPanel": "Agents \u9762\u677F",
  "body.valid": "\u6709\u6548",
  "body.path": "\u8DEF\u5F84",
  "body.enabled": "\u5DF2\u542F\u7528",
  "body.disabled": "\u5DF2\u7981\u7528",
  "body.rawJson": "\u539F\u59CB JSON"
};
var en = {
  "label.omarchy_status": "Omarchy status",
  "label.omarchy_catalog": "Omarchy commands",
  "label.omarchy_theme": "Omarchy theme",
  "label.omarchy_hypr": "Hyprland",
  "label.omarchy_diagnose": "Omarchy diagnostics",
  "label.omarchy_source": "Omarchy source",
  "label.omarchy_agent": "Omarchy agents",
  "label.omarchy_plugin": "Omarchy plugins",
  "label.omarchy_shell": "Omarchy shell",
  "label.omarchy_panel": "Harness panel",
  "status.running": "running\u2026",
  "status.reading": "Reading Omarchy state\u2026",
  "status.failed": "failed",
  "status.toolFailed": "The tool failed.",
  "summary.display_one": "1 display",
  "summary.displays": "{count} displays",
  "summary.command_one": "1 command",
  "summary.commands": "{count} commands",
  "summary.changed": "changed",
  "summary.notChanged": "not changed",
  "summary.themes": "{count} themes",
  "summary.state": "state",
  "summary.crash_one": "1 crash",
  "summary.crashes": "{count} crashes",
  "summary.failedUnit_one": "1 failed unit",
  "summary.failedUnits": "{count} failed units",
  "summary.match_one": "1 match",
  "summary.matches": "{count} matches",
  "summary.file_one": "1 file",
  "summary.files": "{count} files",
  "summary.usageRecord_one": "1 usage record",
  "summary.usageRecords": "{count} usage records",
  "summary.none": "none",
  "summary.default": "default: {agent} \xB7 dsh {state}",
  "summary.supported": "supported",
  "summary.notListed": "not listed",
  "summary.valid": "valid",
  "summary.invalid": "invalid",
  "summary.plugin_one": "1 plugin",
  "summary.plugins": "{count} plugins",
  "summary.activate": "activate {id}",
  "summary.panelSignals": "panel signals",
  "body.noData": "No result data.",
  "body.noCommands": "No matching commands.",
  "body.theme": "Theme",
  "body.hyprland": "Hyprland",
  "body.displays": "Displays",
  "body.workspaces": "Workspaces",
  "body.activeWindow": "Active window",
  "body.failedUserUnits": "Failed user units",
  "body.action": "Action",
  "body.changed": "Changed",
  "body.target": "Target",
  "body.entries": "Entries",
  "body.crashes": "Crashes",
  "body.failedUnits": "Failed units",
  "body.default": "Default",
  "body.dshListed": "dsh listed",
  "body.dshInstalled": "dsh installed",
  "body.usageCollector": "Usage collector",
  "body.agentsPanel": "Agents panel",
  "body.valid": "Valid",
  "body.path": "Path",
  "body.enabled": "enabled",
  "body.disabled": "disabled",
  "body.rawJson": "Raw JSON"
};
var fallbackT = (key, params) => {
  const template = zh[key] ?? key;
  return params ? template.replace(/\{(\w+)\}/g, (_m, name) => name in params ? String(params[name]) : _m) : template;
};
function apply(ctx) {
  const locale = typeof ctx.get === "function" ? ctx.get("locale") : void 0;
  const t = locale && typeof locale.bind === "function" ? locale.bind(LOCALE_NS) : fallbackT;
  if (locale && typeof ctx.effect === "function") {
    ctx.effect(() => locale.register(LOCALE_NS, { zh, en }), "dsh-omarchy-agent: card dictionaries");
  }
  for (const tool of TOOLS) {
    ctx.slots.inject(
      "tool.call.toolview",
      () => ctx.slots.register(
        { name: "tool.call.toolview", key: tool, inject: () => ({ t }) },
        (props) => OmarchyToolRow(props, props.t ?? t)
      )
    );
  }
}
function asRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
function asArray(value) {
  return Array.isArray(value) ? value : [];
}
function str(value) {
  return typeof value === "string" && value.length > 0 ? value : void 0;
}
function num(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
function parseJson(text) {
  if (text.length === 0) return void 0;
  try {
    return JSON.parse(text);
  } catch {
    return void 0;
  }
}
function resultText(content) {
  const parts = [];
  for (const item of content) {
    const block = asRecord(item);
    if (block?.type === "text" && typeof block.text === "string") parts.push(block.text);
  }
  return parts.join("\n").trim();
}
function OmarchyToolRow(props, t) {
  const label = t(`label.${props.toolName}`);
  if (props.phase !== "result") {
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Card, { label, summary: t("status.running"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: muted, children: t("status.reading") }) });
  }
  const block = props.block;
  if (block.isError || block.error !== void 0) {
    const reason = block.error?.reason ?? block.error?.name ?? t("status.toolFailed");
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Card, { label, summary: block.error?.code ?? t("status.failed"), tone: "error", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: muted, children: reason }) });
  }
  const text = resultText(block.content);
  const value = parseJson(text);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Card, { label, summary: summaryOf(props.toolName, value, t), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Body, { tool: props.toolName, value, text, t }) });
}
function countLabel(count, oneKey, manyKey, t) {
  return count === 1 ? t(oneKey) : t(manyKey, { count });
}
function summaryOf(tool, value, t) {
  const v = asRecord(value);
  if (v === void 0) return void 0;
  switch (tool) {
    case "omarchy_status": {
      const theme = str(v.theme);
      const monitors = asArray(v.monitors).length;
      return [theme, monitors > 0 ? countLabel(monitors, "summary.display_one", "summary.displays", t) : void 0].filter((part) => part !== void 0).join(" \xB7 ") || void 0;
    }
    case "omarchy_catalog": {
      const count = num(v.count) ?? asArray(v.commands).length;
      return countLabel(count, "summary.command_one", "summary.commands", t);
    }
    case "omarchy_theme": {
      if (str(v.action) === "set") return str(v.theme) ?? (v.changed === true ? t("summary.changed") : t("summary.notChanged"));
      if (str(v.action) === "list") return t("summary.themes", { count: asArray(v.themes).length });
      return str(v.theme);
    }
    case "omarchy_hypr": {
      const target = str(v.target) ?? t("summary.state");
      const data = asArray(v.data);
      return data.length > 0 ? `${target} \xB7 ${data.length}` : target;
    }
    case "omarchy_diagnose": {
      const crashes = asArray(v.crashes).length;
      const failed = asArray(v.systemUnits).length + asArray(v.userUnits).length;
      return `${countLabel(crashes, "summary.crash_one", "summary.crashes", t)} \xB7 ${countLabel(failed, "summary.failedUnit_one", "summary.failedUnits", t)}`;
    }
    case "omarchy_source": {
      const matches = asArray(v.matches).length;
      if (matches > 0) return countLabel(matches, "summary.match_one", "summary.matches", t);
      const files = asArray(v.files).length;
      return countLabel(files, "summary.file_one", "summary.files", t);
    }
    case "omarchy_agent": {
      if (str(v.action) === "usage") {
        const count = num(v.count) ?? asArray(v.records).length;
        return countLabel(count, "summary.usageRecord_one", "summary.usageRecords", t);
      }
      const agent = str(v.defaultAgent) || t("summary.none");
      return t("summary.default", {
        agent,
        state: v.supportsDsh === true ? t("summary.supported") : t("summary.notListed")
      });
    }
    case "omarchy_plugin": {
      if (str(v.action) === "validate") return v.ok === true ? t("summary.valid") : t("summary.invalid");
      const count = num(v.count) ?? asArray(v.plugins).length;
      return countLabel(count, "summary.plugin_one", "summary.plugins", t);
    }
    case "omarchy_shell":
      return str(v.action);
    case "omarchy_panel": {
      const data = asRecord(v.data);
      if (data !== void 0 && data.schemaVersion === 2) {
        const calls = asRecord(asRecord(data.usage)?.dshCalls);
        const count = num(calls?.value && asRecord(calls.value)?.prompts);
        return count === void 0 ? t("summary.panelSignals") : countLabel(count, "summary.usageRecord_one", "summary.usageRecords", t);
      }
      return str(v.action) === "activate" ? t("summary.activate", { id: str(v.id) ?? "" }) : t("summary.panelSignals");
    }
    default:
      return void 0;
  }
}
function Body({ tool, value, text, t }) {
  const v = asRecord(value);
  if (v === void 0) {
    return text.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { style: pre, children: text }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: muted, children: t("body.noData") });
  }
  switch (tool) {
    case "omarchy_status": {
      const active = asRecord(v.activeWindow);
      const failed = asArray(v.failedUserUnits);
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          Rows,
          {
            rows: [
              [t("body.theme"), str(v.theme)],
              [t("body.hyprland"), firstLine(str(v.hyprland))],
              [t("body.displays"), asArray(v.monitors).length],
              [t("body.workspaces"), asArray(v.workspaces).length],
              [t("body.activeWindow"), str(active?.title) ?? str(active?.class)],
              [t("body.failedUserUnits"), failed.length]
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
      ] });
    }
    case "omarchy_theme": {
      const themes = asArray(v.themes).map((theme) => str(theme)).filter((theme) => theme !== void 0);
      if (themes.length > 0) {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: chips, children: themes.map((theme) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: chip, children: theme }, theme)) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
        ] });
      }
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rows, { rows: [[t("body.action"), str(v.action)], [t("body.theme"), str(v.theme)], [t("body.changed"), v.changed === true]] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
      ] });
    }
    case "omarchy_catalog": {
      const commands = asArray(v.commands).map(asRecord).filter((command) => command !== void 0);
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        commands.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: muted, children: t("body.noCommands") }) : null,
        commands.slice(0, 8).map((command) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: row, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { style: code, children: str(command.route) ?? "?" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: muted, children: str(command.summary) ?? "" })
        ] }, str(command.route) ?? JSON.stringify(command))),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
      ] });
    }
    case "omarchy_hypr": {
      const isReload = str(v.action) === "reload" || v.reloaded !== void 0;
      if (isReload) {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rows, { rows: [
            [t("body.action"), str(v.action)],
            [t("body.changed"), v.reloaded === true],
            [t("body.valid"), v.configClean === true],
            [t("body.target"), str(v.configErrors)]
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
        ] });
      }
      const data = v.data;
      const entries = Array.isArray(data) ? data.length : data !== null && typeof data === "object" ? 1 : 0;
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rows, { rows: [[t("body.target"), str(v.target)], [t("body.entries"), entries]] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
      ] });
    }
    case "omarchy_diagnose": {
      const crashes = asArray(v.crashes).map((crash) => str(crash)).filter((crash) => crash !== void 0);
      const units = [...asArray(v.systemUnits), ...asArray(v.userUnits)].map((unit) => str(unit)).filter((unit) => unit !== void 0);
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rows, { rows: [[t("body.crashes"), crashes.length], [t("body.failedUnits"), units.length]] }),
        crashes.slice(0, 4).map((crash) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: muted, children: crash }, crash)),
        units.slice(0, 4).map((unit) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: muted, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { style: code, children: unit }) }, unit)),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
      ] });
    }
    case "omarchy_source": {
      const matches = asArray(v.matches).map(asRecord).filter((match) => match !== void 0);
      const files = asArray(v.files).map(asRecord).filter((file) => file !== void 0);
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        matches.slice(0, 8).map((match) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: muted, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("code", { style: code, children: [
          str(match.file) ?? "?",
          ":",
          num(match.line) ?? 0
        ] }) }, `${str(match.file)}:${num(match.line)}`)),
        files.slice(0, 8).map((file) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: muted, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { style: code, children: str(file.path) ?? "?" }) }, str(file.path) ?? "?")),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
      ] });
    }
    case "omarchy_agent": {
      const records = asArray(v.records).map(asRecord).filter((record) => record !== void 0);
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          Rows,
          {
            rows: [
              [t("body.default"), str(v.defaultAgent) || t("summary.none")],
              [t("body.dshListed"), v.supportsDsh === true],
              [t("body.dshInstalled"), v.dshInstalled === true],
              [t("body.usageCollector"), v.usageCollector === true],
              [t("body.agentsPanel"), v.agentsPanel === true]
            ]
          }
        ),
        records.slice(0, 8).map((record) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: row, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { style: code, children: str(record.id) ?? "?" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: muted, children: str(record.usageStatusText) || str(record.tierLabel) || "" })
        ] }, str(record.id) ?? "?")),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
      ] });
    }
    case "omarchy_plugin": {
      const plugins = asArray(v.plugins).map(asRecord).filter((plugin) => plugin !== void 0);
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        str(v.action) === "validate" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rows, { rows: [[t("body.valid"), v.ok === true], [t("body.path"), str(v.path)]] }) : plugins.slice(0, 8).map((plugin) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: row, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { style: code, children: str(plugin.id) ?? "?" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: muted, children: plugin.enabled === true ? t("body.enabled") : t("body.disabled") })
        ] }, str(plugin.id) ?? "?")),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
      ] });
    }
    case "omarchy_shell": {
      const data = v.data;
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          Rows,
          {
            rows: [
              [t("body.action"), str(v.action)],
              [t("body.entries"), Array.isArray(data) ? data.length : void 0]
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t })
      ] });
    }
    default:
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Raw, { value: v, t });
  }
}
function Rows({ rows }) {
  const visible = rows.filter(([, value]) => value !== void 0 && value !== "");
  if (visible.length === 0) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: grid, children: visible.map(([name, value]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, { name, value: String(value) }, name)) });
}
function Row({ name, value }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: row, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: muted, children: name }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { minWidth: 0, overflowWrap: "anywhere" }, children: value })
  ] });
}
function Raw({ value, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("details", { style: { marginTop: 6 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("summary", { style: summaryStyle, children: t("body.rawJson") }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { style: pre, children: JSON.stringify(value, null, 2) })
  ] });
}
function firstLine(value) {
  return value?.split("\n")[0];
}
function Card({
  label,
  summary,
  tone,
  children
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { ...card, ...tone === "error" ? { borderColor: "rgba(255, 99, 99, 0.55)" } : {} }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: header, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "span",
        {
          style: {
            ...dot,
            background: tone === "error" ? "#ff6363" : "currentColor",
            opacity: tone === "error" ? 1 : 0.55
          }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { fontWeight: 600 }, children: label }),
      summary !== void 0 && summary.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: muted, children: summary }) : null
    ] }),
    children
  ] });
}
var card = {
  border: "1px solid rgba(127, 127, 127, 0.28)",
  borderRadius: 8,
  padding: "8px 10px",
  fontSize: 13,
  lineHeight: 1.45,
  overflow: "hidden"
};
var header = { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 };
var dot = { width: 7, height: 7, borderRadius: 999, flex: "0 0 auto" };
var muted = { opacity: 0.7, fontSize: 12 };
var grid = { display: "grid", gap: 2 };
var row = { display: "flex", gap: 8, minWidth: 0, justifyContent: "space-between" };
var code = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 12 };
var pre = {
  margin: "6px 0 0",
  padding: 8,
  borderRadius: 6,
  background: "rgba(127, 127, 127, 0.12)",
  fontSize: 11,
  lineHeight: 1.4,
  overflow: "auto",
  maxHeight: 240
};
var summaryStyle = { cursor: "pointer", fontSize: 12, opacity: 0.7 };
var chips = { display: "flex", flexWrap: "wrap", gap: 4 };
var chip = {
  border: "1px solid rgba(127, 127, 127, 0.28)",
  borderRadius: 999,
  padding: "1px 8px",
  fontSize: 12
};

		return module.exports;
	}
});
