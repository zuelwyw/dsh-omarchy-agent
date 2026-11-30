pragma ComponentBehavior: Bound

import QtQuick
import Quickshell
import Quickshell.Io
import qs.Commons
import qs.Commons as Commons
import qs.Ui

// One AI icon in the bar, one panel: start/stop the dsh web server, open the
// web UI or a terminal with the dsh CLI, and read the local Omarchy state.
//
// The server runs as a transient systemd user unit rather than a Quickshell
// Process, so a shell restart (theme change, update) does not kill it. The
// unit is collected automatically when it exits.
Panel {
  id: root
  moduleName: "dsh-omarchy-agent"
  ipcTarget: "dsh-omarchy-agent"
  manageIpc: false

  Commons.Translations { id: strings; directory: Qt.resolvedUrl("i18n") }

  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  readonly property string home: Quickshell.env("HOME") || ""
  readonly property string workDir: {
    var configured = String(setting("workingDirectory", ""))
    return configured !== "" ? configured : root.home + "/Work"
  }
  readonly property int port: Number(setting("port", 3080))
  readonly property string permissionMode: String(setting("permissionMode", "danger-full-access"))
  readonly property int refreshIntervalSec: Number(setting("refreshIntervalSec", 10))
  readonly property string pluginDir: Qt.resolvedUrl(".").toString().replace(/^file:\/\//, "").replace(/\/$/, "")

  property var snapshot: null
  property var creditsSnapshot: null
  readonly property bool hasActiveConversation: root.observedValue("conversation", "sessionId") !== null
  readonly property string conversationWorkDir: root.hasActiveConversation ? (root.observedValue("conversation", "cwd") || "") : ""
  readonly property string conversationPermission: root.hasActiveConversation ? (root.observedValue("conversation", "permission") || "") : ""
  readonly property var dshCalls: root.observedValue("usage", "dshCalls")

  readonly property color foreground: bar ? bar.foreground : Commons.Color.foreground
  readonly property color dim: Qt.darker(foreground, 1.55)
  readonly property color urgent: bar ? bar.urgent : Commons.Color.urgent
  readonly property string fontFamily: bar ? bar.fontFamily : Style.font.family

  property bool unitActive: false
  property bool portOpen: false
  readonly property bool serverRunning: unitActive || portOpen
  readonly property bool externalServer: portOpen && !unitActive

  property string defaultAgent: ""
  property string dshVersion: ""
  property string recentApps: ""

  property string lastError: ""
  property bool pendingOpen: false
  property bool pendingStart: false
  property int pendingTicks: 0

  onOpenedChanged: {
    if (opened) {
      refresh()
      pendingTicks = 0
    }
  }

  function refresh() {
    probe(snapshotProc)
    probe(statusProc)
    probe(portProc)
    probe(agentProc)
    probe(cliProc)
    probe(appsProc)
  }

  function probe(process) {
    if (!process.running) process.running = true
  }

  function observation(groupId, key) {
    var group = root.snapshot && root.snapshot[groupId]
    return group ? group[key] : null
  }

  function observedValue(groupId, key) {
    var item = root.observation(groupId, key)
    return item && item.status === "ok" ? item.value : null
  }

  function observedText(groupId, key, suffix) {
    var item = root.observation(groupId, key)
    if (!item || item.status !== "ok" || item.value === null || item.value === "") return strings.t("panel.value.dash")
    return String(item.value) + (suffix || "")
  }

  function startServer() {
    if (startProc.running || pendingStart) return
    if (externalServer) {
      lastError = strings.t("panel.error.serverAlreadyOutside", port)
      return
    }
    // A fresh port probe decides whether the server is really absent. The
    // cached `portOpen` is not trusted here: the server may have stopped since
    // the last refresh, or `port` may have changed under it.
    lastError = ""
    pendingTicks = 0
    pendingStart = true
    if (!portProc.running) portProc.running = true
  }

  function stopServer() {
    if (stopProc.running) return
    if (unitActive) {
      stopProc.running = true
      return
    }
    var origin = root.observedValue("server", "origin")
    var pid = root.externalPid
    if (!externalServer || !origin || !pid) {
      lastError = strings.t("panel.error.serverIdentityUnknown")
      return
    }
    stopExternalProc.command = [root.pluginDir + "/scripts/panel-stop.py", "--pid", String(pid), "--origin", String(origin)]
    stopExternalProc.running = true
  }

  readonly property int externalPid: {
    var item = root.observation("server", "pid")
    return item && item.status === "ok" ? Number(item.value) : 0
  }

  function toggleServer() {
    if (serverRunning) stopServer()
    else startServer()
  }

  property bool shouldOpenWindow: false

  function launchWeb() {
    pendingOpen = false
    pendingTicks = 0
    shouldOpenWindow = true
    focusProc.running = true
    close()
  }

  function openWeb() {
    if (serverRunning) {
      launchWeb()
      return
    }
    pendingOpen = true
    startServer()
  }

  function openTerminal() {
    if (!terminalProc.running) terminalProc.running = true
    close()
  }

  function serverLabel() {
    return serverRunning ? (externalServer ? strings.t("panel.value.external") : strings.t("panel.value.running")) : strings.t("panel.value.stopped")
  }

  function serverDetail() {
    return externalServer ? strings.t("panel.value.externalDetail", port) : strings.t("panel.value.127", port)
  }

  function shortPath(path) {
    var value = String(path || "")
    if (value.indexOf(home + "/") === 0) return "~" + value.slice(home.length)
    return value
  }

  function shortWorkDir() {
    var path = root.conversationWorkDir
    if (path === "") return ""
    return root.shortPath(path)
  }

  function permissionLabel() {
    var value = root.conversationPermission
    if (value === "") return ""
    if (value === "danger-full-access") return strings.t("panel.value.fullAccess")
    if (value === "workspace-write") return strings.t("panel.value.workspace")
    return String(value)
  }

  function cliLabel() {
    return dshVersion !== "" ? "v" + dshVersion : strings.t("panel.value.notFound")
  }

  function formatTokens(count) {
    if (typeof count !== "number" || !isFinite(count) || count < 0) return strings.t("panel.value.dash")
    if (count >= 1000000) return (count / 1000000).toFixed(1) + "M"
    if (count >= 1000) return (count / 1000).toFixed(1) + "k"
    return String(Math.round(count))
  }

  function dshCallsLabel() {
    if (!root.dshCalls) return strings.t("panel.value.dash")
    return formatTokens(root.dshCalls.prompts) + " · " + formatTokens(root.dshCalls.tokens)
  }

  function creditsLabel() {
    var item = root.observation("usage", "workbuddyCredits")
    if (!item || item.status !== "ok" || !item.value) return strings.t("panel.value.dash")
    for (var i = 0; i < item.value.length; i++) {
      var region = item.value[i]
      if (region.region === "cn" && region.status === "signed-in" && region.credits !== null && region.credits !== undefined) {
        return Number(region.credits).toFixed(2)
      }
    }
    return strings.t("panel.value.notSelected")
  }

  function creditsDetail() {
    var item = root.observation("usage", "workbuddyCredits")
    if (!item || item.status !== "ok" || !item.value) return ""
    for (var i = 0; i < item.value.length; i++) {
      var region = item.value[i]
      if (region.region === "cn" && region.status === "signed-in") {
        return "WB CN · " + (region.accountName || "") + (region.creditsError ? " · " + region.creditsError : "")
      }
    }
    return ""
  }

  function usageStatusLabel() {
    var item = root.observation("usage", "accountQuota")
    if (!item || item.status !== "ok" || !item.value) return strings.t("panel.value.notSelected")
    if (item.value.available === false) return strings.t("panel.value.noQuota")
    if (typeof item.value.remaining === "number") return formatTokens(item.value.remaining)
    return strings.t("panel.value.notSelected")
  }

  function loadLabel() {
    return root.observedText("system", "load")
  }

  function cpuLabel() {
    return strings.t("panel.value.dash")
  }

  function memoryPercent() {
    var value = root.observedValue("system", "memory")
    if (!value || !(value.total > 0)) return strings.t("panel.value.dash")
    return Math.round((value.used / value.total) * 100) + "%"
  }

  function memoryLabel() {
    var value = root.observedValue("system", "memory")
    if (!value || !(value.total > 0)) return strings.t("panel.value.dash")
    return (value.used / 1073741824).toFixed(1) + " / " + (value.total / 1073741824).toFixed(1) + " GB"
  }

  function projectValue() {
    if (!root.hasActiveConversation) return ""
    var value = root.observedValue("conversation", "project")
    return value === null ? "" : String(value)
  }

  function projectDetail() {
    if (!root.hasActiveConversation) return ""
    var parts = []
    var branch = root.observedValue("conversation", "branch")
    var dirty = root.observedValue("conversation", "dirty")
    if (branch !== null && branch !== "") parts.push(String(branch))
    if (dirty !== null && dirty > 0) parts.push(strings.t("panel.value.changes", dirty))
    return parts.join(" · ")
  }

  function appsValue() {
    return recentApps !== "" ? recentApps : "—"
  }

  function prettyApp(name) {
    if (name.indexOf("chrome-127.0.0.1") === 0) return ""
    if (name === "org.omarchy.agent" || name === "com.yorelog.dsh-omarchy-agent") return "dsh 终端"
    if (name === "com.microsoft.VSCode" || name === "code" || name === "code-oss") return "VSCode"
    if (name === "chromium") return "Chromium"
    if (name === "google-chrome" || name === "chrome") return "Chrome"
    return name
  }

  function errorsDetail() {
    return strings.t("panel.value.notAvailable")
  }

  function failedUnitsDetail() {
    return strings.t("panel.value.notAvailable")
  }

  function cardPrompt(id) {
    var lines = [strings.t("panel.prompt.header")]
    var externalText = externalServer ? strings.t("panel.prompt.web1.external") : strings.t("panel.prompt.web1.normal")
    switch (id) {
    case "web":
      lines.push(strings.t("panel.prompt.web1", serverLabel(), port, externalText))
      lines.push(strings.t("panel.prompt.web2"))
      break
    case "cli":
      lines.push(strings.t("panel.prompt.cli1", cliLabel(), defaultAgent !== "" ? defaultAgent : strings.t("panel.prompt.cli1.notSelected")))
      lines.push(strings.t("panel.prompt.cli2"))
      break
    case "agent":
      lines.push(strings.t("panel.prompt.agent1", defaultAgent !== "" ? defaultAgent : strings.t("panel.value.notSelected"), cliLabel()))
      lines.push(strings.t("panel.prompt.agent2"))
      break
    case "permission":
      if (!root.hasActiveConversation) return ""
      lines.push(strings.t("panel.prompt.permission1", root.conversationPermission, root.permissionLabel()))
      lines.push(strings.t("panel.prompt.permission2"))
      break
    case "workdir":
      if (!root.hasActiveConversation) return ""
      lines.push(strings.t("panel.prompt.workdir1", root.conversationWorkDir))
      lines.push(strings.t("panel.prompt.workdir2"))
      break
    case "sessions":
      lines.push(strings.t("panel.prompt.sessions1", root.observedText("sessions", "total")))
      lines.push(strings.t("panel.prompt.sessions2"))
      break
    case "usage":
      lines.push(strings.t("panel.prompt.usage.record", root.dshCallsLabel(), root.creditsLabel(), root.usageStatusLabel()))
      lines.push(strings.t("panel.prompt.usage.record2"))
      break
    case "load":
      lines.push(strings.t("panel.prompt.load1", loadLabel(), cpuLabel()))
      lines.push(strings.t("panel.prompt.load2"))
      break
    case "memory":
      lines.push(strings.t("panel.prompt.memory1", memoryPercent(), memoryLabel()))
      lines.push(strings.t("panel.prompt.memory2"))
      break
    case "errors":
    case "failed-units":
      return ""
    case "recent-apps":
      lines.push(strings.t("panel.prompt.recentApps1", recentApps !== "" ? recentApps : strings.t("panel.prompt.recentApps.none")))
      lines.push(strings.t("panel.prompt.recentApps2"))
      break
    case "project":
      if (!root.hasActiveConversation) return ""
      lines.push(strings.t("panel.prompt.project1", projectValue(), root.conversationWorkDir, projectDetail()))
      lines.push(strings.t("panel.prompt.project2"))
      break
    default:
      return ""
    }
    return lines.join("\n")
  }

  function copyPrompt(text) {
    if (text === "") return
    copyProc.command = ["bash", "-c", "printf '%s' \"$1\" | wl-copy", "_", String(text).trim()]
    copyProc.running = true
  }

  function askCard(id) {
    var text = cardPrompt(id)
    if (text === "") return false
    copyPrompt(text)
    if (serverRunning) {
      launchWeb()
      return true
    }
    pendingOpen = true
    startServer()
    return true
  }

  function activateCard(id) {
    return askCard(id)
  }

  function panelSignals() {
    return {
      server: {
        running: serverRunning,
        managed: unitActive,
        external: externalServer,
        port: port
      },
      harness: {
        cli: dshVersion,
        defaultAgent: defaultAgent,
        permission: root.hasActiveConversation ? root.conversationPermission : null,
        workdir: root.hasActiveConversation ? root.conversationWorkDir : null,
        sessions: root.observedValue("sessions", "total")
      },
      usage: {
        dshCalls: root.dshCalls || null,
        workbuddyCredits: root.observedValue("usage", "workbuddyCredits"),
        accountQuota: root.observedValue("usage", "accountQuota")
      },
      signals: {
        load: root.observedValue("system", "load"),
        memory: root.observedValue("system", "memory"),
        errors: null,
        failedUnits: null,
        recentApps: recentApps,
        project: projectValue()
      },
      schemaVersion: root.snapshot ? root.snapshot.schemaVersion : null,
      collectedAt: root.snapshot ? root.snapshot.collectedAt : null,
      cards: [
        { id: "web", label: strings.t("panel.card.web"), value: serverLabel() },
        { id: "cli", label: strings.t("panel.card.cli"), value: cliLabel() },
        { id: "agent", label: strings.t("panel.card.agent"), value: defaultAgent !== "" ? defaultAgent : strings.t("panel.value.notSelected") },
        { id: "permission", label: strings.t("panel.card.permission"), value: root.permissionLabel() },
        { id: "workdir", label: strings.t("panel.card.workdir"), value: root.shortWorkDir() },
        { id: "sessions", label: strings.t("panel.card.sessions"), value: root.observedText("sessions", "total") },
        { id: "usage", label: strings.t("panel.card.usage"), value: root.dshCallsLabel() },
        { id: "load", label: strings.t("panel.card.load"), value: loadLabel() },
        { id: "memory", label: strings.t("panel.card.memory"), value: memoryPercent() },
        { id: "errors", label: strings.t("panel.card.errors"), value: strings.t("panel.value.dash") },
        { id: "failed-units", label: strings.t("panel.card.failedUnits"), value: strings.t("panel.value.dash") },
        { id: "recent-apps", label: strings.t("panel.card.recentApps"), value: appsValue() },
        { id: "project", label: strings.t("panel.card.project"), value: projectValue() }
      ]
    }
  }

  // Read-only from the shell's point of view apart from the two dsh-web
  // lifecycle calls this panel owns; Omarchy's plugin and agent choices stay
  // outside this target.
  IpcHandler {
    target: root.ipcTarget

    function open(): void { root.open() }
    function close(): void { root.close() }
    function toggle(): void { root.toggle() }
    function start(): string { root.startServer(); return "ok" }
    function stop(): string { root.stopServer(); return "ok" }
    function refresh(): string { root.refresh(); return "ok" }
    function signals(): string { return JSON.stringify(root.panelSignals()) }
    function signalsV2(): string { return JSON.stringify(root.snapshot || {}) }
    function activate(id: string): string { return root.activateCard(id) ? "ok" : "unknown" }
    function status(): string {
      return JSON.stringify({
        running: root.serverRunning,
        managed: root.unitActive,
        external: root.externalServer,
        port: root.port
      })
    }
  }

  BarIconButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    // The harness bolts shut while the server runs: an outline fitting at rest,
    // a solid one when live, so the bar reads the state without a label.
    iconComponent: Component {
      DshMark {
        color: button.foreground
        filled: root.serverRunning
      }
    }
    tooltipText: strings.t("panel.title")
    onPressed: function(buttonCode) {
      if (buttonCode === Qt.RightButton) root.openWeb()
      else if (buttonCode === Qt.MiddleButton) root.openTerminal()
      else root.toggle()
    }
  }

  KeyboardPanel {
    id: panel
    anchorItem: button
    owner: root
    bar: root.bar
    open: root.opened
    // Anchor under the bar icon; centering on the whole bar would detach the
    // panel from the widget that opened it.
    centerOnBar: false
    focusTarget: keyCatcher
    contentWidth: panel.fittedContentWidth(Style.space(380))
    contentHeight: panel.fittedContentHeight(column.implicitHeight, Style.space(900))

    PanelKeyCatcher {
      id: keyCatcher
      anchors.fill: parent
      onCloseRequested: root.close()
      onActivateRequested: root.openWeb()

      Column {
        id: column
        width: parent.width
        spacing: Style.space(12)

        PanelHero {
          width: parent.width
          iconComponent: heroIcon
          title: strings.t("panel.title")
          meta: root.serverRunning ? strings.t("panel.web.running") : strings.t("panel.web.stopped")
          detail: strings.t("panel.web.profile", root.port)
          foreground: root.foreground
          fontFamily: root.fontFamily
        }

        PanelSeparator { foreground: root.foreground }

        Column {
          width: parent.width
          spacing: Style.space(6)

          Button {
            width: parent.width
            text: strings.t("panel.action.openWeb")
            iconText: "󰖟"
            tooltipText: strings.t("panel.action.openWeb.tooltip")
            foreground: root.foreground
            fontFamily: root.fontFamily
            bordered: true
            onClicked: root.openWeb()
          }

          Button {
            width: parent.width
            text: root.externalServer
              ? (root.externalPid > 0 ? strings.t("panel.action.server.stopExternal") : strings.t("panel.action.server.external"))
              : (root.serverRunning ? strings.t("panel.action.server.stop") : strings.t("panel.action.server.start"))
            iconText: root.serverRunning ? "󰓛" : "󰐊"
            tooltipText: root.externalServer
              ? (root.externalPid > 0 ? strings.t("panel.action.server.stopExternalTooltip") : strings.t("panel.action.server.externalTooltip"))
              : (root.serverRunning ? strings.t("panel.action.server.stopTooltip") : strings.t("panel.action.server.startTooltip"))
            foreground: root.foreground
            fontFamily: root.fontFamily
            bordered: true
            enabled: !root.externalServer || root.externalPid > 0
            onClicked: root.toggleServer()
          }

          Button {
            width: parent.width
            text: strings.t("panel.action.terminal")
            iconText: "󰆍"
            tooltipText: strings.t("panel.action.terminal.tooltip")
            foreground: root.foreground
            fontFamily: root.fontFamily
            bordered: true
            onClicked: root.openTerminal()
          }
        }

        PanelSectionHeader {
          text: strings.t("panel.section.harness")
          foreground: root.foreground
          fontFamily: root.fontFamily
        }

        Row {
          width: parent.width
          spacing: Style.space(8)

          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.web")
            actionId: "web"
            onActivated: root.activateCard("web")
            value: root.serverLabel()
            detail: root.serverDetail()
          }
          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.cli")
            actionId: "cli"
            onActivated: root.activateCard("cli")
            value: root.cliLabel()
          }
        }

        Row {
          width: parent.width
          spacing: Style.space(8)

          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.agent")
            actionId: "agent"
            onActivated: root.activateCard("agent")
            value: root.defaultAgent !== "" ? root.defaultAgent : strings.t("panel.value.notSelected")
          }
          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.permission")
            actionId: root.hasActiveConversation ? "permission" : ""
            onActivated: root.activateCard("permission")
            value: root.permissionLabel()
          }
        }

        Row {
          width: parent.width
          spacing: Style.space(8)

          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.workdir")
            actionId: root.hasActiveConversation ? "workdir" : ""
            onActivated: root.activateCard("workdir")
            value: root.shortWorkDir()
          }
          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.sessions")
            actionId: "sessions"
            onActivated: root.activateCard("sessions")
            value: root.observedText("sessions", "total")
          }
        }

        PanelSectionHeader {
          text: strings.t("panel.section.usage")
          foreground: root.foreground
          fontFamily: root.fontFamily
        }

        Row {
          width: parent.width
          spacing: Style.space(8)

          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.dshCalls")
            actionId: "usage"
            onActivated: root.activateCard("usage")
            value: root.dshCallsLabel()
          }
          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.workbuddyCredits")
            actionId: "usage"
            onActivated: root.activateCard("usage")
            value: root.creditsLabel()
            detail: root.creditsDetail()
          }
        }

        StatCard {
          width: parent.width
          label: strings.t("panel.card.accountQuota")
          actionId: "usage"
          onActivated: root.activateCard("usage")
          value: root.usageStatusLabel()
        }

        PanelSectionHeader {
          text: strings.t("panel.section.signals")
          foreground: root.foreground
          fontFamily: root.fontFamily
        }

        Row {
          width: parent.width
          spacing: Style.space(8)

          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.load")
            actionId: "load"
            onActivated: root.activateCard("load")
            value: root.loadLabel()
            detail: root.cpuLabel()
          }
          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.memory")
            actionId: "memory"
            onActivated: root.activateCard("memory")
            value: root.memoryPercent()
            detail: root.memoryLabel()
          }
        }

        Row {
          width: parent.width
          spacing: Style.space(8)

          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.errors")
            actionId: ""
            onActivated: root.activateCard("errors")
            value: strings.t("panel.value.dash")
            detail: root.errorsDetail()
          }
          StatCard {
            width: (parent.width - parent.spacing) / 2
            label: strings.t("panel.card.failedUnits")
            actionId: ""
            onActivated: root.activateCard("failed-units")
            value: strings.t("panel.value.dash")
            detail: root.failedUnitsDetail()
          }
        }

        StatCard {
          width: parent.width
          label: strings.t("panel.card.recentApps")
          actionId: "recent-apps"
          onActivated: root.activateCard("recent-apps")
          value: root.appsValue()
        }

        StatCard {
          width: parent.width
          label: strings.t("panel.card.project")
          actionId: root.hasActiveConversation ? "project" : ""
          onActivated: root.activateCard("project")
          value: root.projectValue()
          detail: root.projectDetail()
        }

        Text {
          visible: root.lastError !== ""
          width: parent.width
          text: root.lastError
          color: root.urgent
          font.family: root.fontFamily
          font.pixelSize: Style.font.caption
          textFormat: Text.PlainText
          wrapMode: Text.WordWrap
        }
      }
    }
  }

  Component {
    id: heroIcon

    Item {
      width: Style.font.display
      height: Style.font.display

      DshMark {
        anchors.fill: parent
        color: root.foreground
        gradient: true
      }
    }
  }

  component StatCard: Rectangle {
    id: card
    property string label: ""
    property string value: ""
    property string detail: ""
    property string actionId: ""

    signal activated()

    implicitHeight: cardColumn.implicitHeight + Style.space(16)
    radius: Style.cornerRadius
    color: card.actionId !== "" && cardMouse.containsMouse
      ? Qt.rgba(root.foreground.r, root.foreground.g, root.foreground.b, 0.12)
      : Qt.rgba(root.foreground.r, root.foreground.g, root.foreground.b, 0.05)

    Behavior on color {
      ColorAnimation { duration: 120 }
    }

    Column {
      id: cardColumn
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.leftMargin: Style.space(10)
      anchors.rightMargin: Style.space(10)
      spacing: Style.space(2)

      Text {
        width: parent.width
        text: card.label
        color: root.dim
        font.family: root.fontFamily
        font.pixelSize: Style.font.caption
        font.bold: true
        textFormat: Text.PlainText
        elide: Text.ElideRight
      }
      Text {
        width: parent.width
        text: card.value
        color: root.foreground
        font.family: root.fontFamily
        font.pixelSize: Style.font.title
        font.bold: true
        textFormat: Text.PlainText
        elide: Text.ElideRight
      }
      Text {
        visible: card.detail !== ""
        width: parent.width
        text: card.detail
        color: root.dim
        font.family: root.fontFamily
        font.pixelSize: Style.font.caption
        textFormat: Text.PlainText
        elide: Text.ElideRight
      }
    }

    Text {
      visible: card.actionId !== ""
      text: "›"
      anchors.right: parent.right
      anchors.rightMargin: Style.space(8)
      anchors.top: parent.top
      anchors.topMargin: Style.space(4)
      color: root.dim
      font.family: root.fontFamily
      font.pixelSize: Style.font.title
    }

    MouseArea {
      id: cardMouse
      anchors.fill: parent
      enabled: card.actionId !== ""
      hoverEnabled: card.actionId !== ""
      cursorShape: card.actionId !== "" ? Qt.PointingHandCursor : Qt.ArrowCursor
      onClicked: card.activated()
    }
  }

  Timer {
    interval: Math.max(3, root.refreshIntervalSec) * 1000
    running: root.opened
    repeat: true
    onTriggered: root.refresh()
  }

  Timer {
    interval: 500
    repeat: true
    running: root.pendingOpen
    onTriggered: {
      root.pendingTicks += 1
      root.probe(portProc)
      if (root.portOpen) root.launchWeb()
      else if (root.pendingTicks >= 60) {
        root.pendingOpen = false
        root.lastError = strings.t("panel.error.serverNotAnswer", root.port)
      }
    }
  }

  Process {
    id: snapshotProc
    command: [root.pluginDir + "/scripts/panel-probe.sh", root.pluginDir + "/scripts/panel-probe.mjs"]
    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: function(text) {
        try {
          var parsed = JSON.parse(String(text).trim())
          if (parsed && parsed.schemaVersion === 2) root.snapshot = parsed
        } catch (error) {
          root.lastError = "snapshot probe failed"
        }
      }
    }
  }

  Process {
    id: statusProc
    command: ["systemctl", "--user", "is-active", "dsh-web"]
    onExited: function(exitCode) {
      root.unitActive = exitCode === 0
    }
  }

  Process {
    id: portProc
    // dsh web answers 401 on / without a session, so -f would report a live
    // server as down. Any HTTP response means the port is already in use.
    command: ["bash", "-c", "curl -s --max-time 2 -o /dev/null http://127.0.0.1:" + root.port]
    onExited: function(exitCode) {
      root.portOpen = exitCode === 0
      if (!root.pendingStart) return
      root.pendingStart = false
      if (root.portOpen) {
        if (!root.pendingOpen) root.lastError = strings.t("panel.error.serverAlready", root.port)
        return
      }
      // `startProc` is an id in this component, not a property of `root`, so
      // qualify-free lookup is the one that resolves.
      if (!root.unitActive) startProc.running = true
    }
  }

  Process {
    id: agentProc
    command: [
      "bash", "-c",
      "cat \"$HOME/.config/omarchy/defaults/agent\" 2>/dev/null || omarchy-default-agent 2>/dev/null || true"
    ]
    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: root.defaultAgent = String(text).trim()
    }
  }

  Process {
    id: copyProc
    command: []
  }

  Process {
    id: startProc
    // Run as a transient user unit so a shell restart does not take the server
    // down. The command is passed as argv, not spliced into a shell string, so
    // a work directory with spaces survives. dsh web is told the panel's port
    // explicitly; without it a non-default `port` setting would start on 3080
    // while the panel probes the configured port.
    command: [
      "systemd-run", "--user", "--collect", "--unit=dsh-web",
      "--setenv=DSH_PERMISSION_MODE=" + root.permissionMode,
      "--", "bash", "-c",
      "PATH=\"$HOME/.local/bin:$HOME/.local/share/mise/shims:$PATH\"; export PATH; " +
      "cd \"$1\" 2>/dev/null || cd \"$HOME\" || exit 1; " +
      "d=$(command -v dsh) || { echo 'dsh not found on PATH; run dsh-omarchy-agent-install' >&2; exit 127; }; " +
      "[ -r \"$HOME/.config/dsh/web.env\" ] && . \"$HOME/.config/dsh/web.env\"; " +
      "exec \"$d\" web --no-open --host 127.0.0.1 --port \"$2\"",
      "_", root.workDir, String(root.port)
    ]
    onExited: function(exitCode) {
      if (exitCode === 0) {
        root.unitActive = true
        root.probe(portProc)
      } else {
        root.pendingOpen = false
        root.lastError = strings.t("panel.error.startFailed", exitCode)
      }
    }
  }

  Process {
    id: stopProc
    command: ["systemctl", "--user", "stop", "dsh-web"]
    onExited: function(exitCode) {
      root.unitActive = false
      root.probe(portProc)
    }
  }

  // Focus an existing DSH browser/web-app window before opening a new one.
  // Outputs "ok" when a matching window was focused; otherwise exits 1.
  Process {
    id: focusProc
    command: ["bash", "-c", [
      "c=$(hyprctl clients -j 2>/dev/null) || exit 1; ",
      "a=$(printf '%s' \"$c\" | jq -r --arg p \"" + root.port + "\" ' ",
      "[.[] | select(",
      "  ((.class // \"\") | test(\"(chrome|chromium|edge|brave|opera|vivaldi|dsh|deepseek)\";\"i\"))",
      "  and ((.title // \"\") | test(\"DeepSeek Harness\";\"i\") or contains(\"127.0.0.1:\" + $p))",
      ")] | sort_by(.focusHistoryID) | last | .address // empty' 2>/dev/null); ",
      "[ -n \"$a\" ] || exit 1; ",
      "hyprctl dispatch \"hl.dsp.focus({ window = 'address:$a' })\" >/dev/null 2>&1 && printf 'ok'"
    ].join("")]
    onExited: function(exitCode) {
      if (root.shouldOpenWindow && exitCode !== 0 && !openProc.running) openProc.running = true
      root.shouldOpenWindow = false
    }
  }

  Process {
    id: openProc
    command: ["omarchy-launch-or-focus-webapp", "DeepSeek", "http://127.0.0.1:" + root.port]
  }

  Process {
    id: stopExternalProc
    command: []
    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: function(text) {
        if (String(text).trim() === "stopped") {
          lastError = ""
          root.refresh()
        } else {
          lastError = String(text).trim()
        }
      }
    }
    onExited: function(exitCode) {
      if (exitCode !== 0) lastError = strings.t("panel.error.stopFailed", exitCode)
    }
  }

  Process {
    id: terminalProc
    command: [
      "omarchy-launch-tui", "--app-id=com.yorelog.dsh-omarchy-agent",
      "bash", "-lc", "dsh --help 2>/dev/null || true; exec bash"
    ]
  }
}
