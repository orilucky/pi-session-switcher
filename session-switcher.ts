import { SessionManager, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { MouseRegion, SelectList, truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

const command = "chat-switch";
const widget = "wwl-session-switcher";

function clean(text: string): string {
  return text.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
}

function purple(text: string): string {
  return `\x1b[95m${text}\x1b[39m`;
}

export default function (pi: ExtensionAPI) {
  let opening = false;
  let closePicker: (() => void) | undefined;
  pi.registerCommand(command, {
    description: "Switch to another chat from any working directory",
    handler: async (_args, ctx) => {
      if (ctx.mode !== "tui" || opening) return;
      if (!ctx.isIdle() || ctx.hasPendingMessages() || ctx.ui.getEditorText().trim()) {
        ctx.ui.notify("Wait for the current reply and send or clear your draft before switching chats.", "warning");
        return;
      }
      opening = true;
      try {
        const current = ctx.sessionManager.getSessionId();
        const all = await SessionManager.listAll();
        const currentSession = all.find((session) => session.id === current);
        const currentName = clean(ctx.sessionManager.getSessionName() ?? "") || clean(currentSession?.firstMessage ?? "") || "New chat";
        const others = all.filter((session) => session.id !== current)
          .sort((a, b) => b.modified.getTime() - a.modified.getTime());
        const items = [
          { value: "current", label: `✓ current chat · ${currentName}` },
          ...others.map((session, i) => ({
            value: String(i),
            label: clean(session.name ?? "") || clean(session.firstMessage) || "Untitled chat",
          })),
        ];
        const paths = new Map([["current", clean(ctx.cwd)], ...others.map((session, i) => [String(i), clean(session.cwd || session.path)] as const)]);
        const choice = await ctx.ui.custom<string | undefined>((tui, theme, _keys, done) => {
          const list = new SelectList(items, Math.max(1, Math.min(12, tui.terminal.rows - 10)), {
            selectedPrefix: (text) => theme.fg("accent", text),
            selectedText: (text) => text.replace(/^→ /, purple("→ ")),
            description: (text) => theme.fg("muted", text),
            scrollInfo: (text) => theme.fg("muted", text),
            noMatch: (text) => theme.fg("muted", text),
          }, {
            truncatePrimary: ({ text, item, maxWidth, isSelected }) => {
              const titleColor = (title: string) => isSelected || item.value === "current" ? purple(title) : title;
              const pathWidth = Math.floor(maxWidth * 0.55);
              if (pathWidth < 4) return titleColor(truncateToWidth(text, maxWidth));
              const fullPath = paths.get(item.value) ?? "";
              const path = truncateToWidth(fullPath, pathWidth);
              const title = truncateToWidth(text, maxWidth - visibleWidth(path) - 2);
              const drive = /^[A-Z]:/i.exec(fullPath)?.[0].toUpperCase();
              const coloredPath = drive === "C:" ? `\x1b[96m${path}\x1b[39m`
                : drive === "E:" ? `\x1b[92m${path}\x1b[39m` : theme.fg("muted", path);
              return titleColor(title) + " ".repeat(maxWidth - visibleWidth(title) - visibleWidth(path)) + coloredPath;
            },
          });
          const finish = (value?: string) => {
            closePicker = undefined;
            done(value);
          };
          closePicker = () => finish();
          list.onSelect = (item) => finish(item.value);
          list.onCancel = closePicker;
          return {
            invalidate: () => list.invalidate(),
            render: (width) => [
              theme.fg("accent", truncateToWidth("Switch chat (All Folders)", width)),
              // SelectList normally reserves two trailing columns; reclaim them for the path.
              ...list.render(width + 2).map((line) => truncateToWidth(line, width, "")),
              theme.fg("muted", truncateToWidth("↑↓ navigate · Enter select · Esc or click chat title to close", width)),
            ],
            handleInput: (data) => list.handleInput(data),
            handleMouse: (event) => event.y > 0 && event.y < event.height - 1
              ? list.handleMouse({ ...event, y: event.y - 1, height: event.height - 2 })
              : undefined,
          };
        });
        if (choice !== undefined && choice !== "current" && others[Number(choice)]) {
          await ctx.switchSession(others[Number(choice)].path);
        }
      } finally {
        closePicker = undefined;
        opening = false;
      }
    },
  });

  function open() {
    if (closePicker) {
      closePicker();
      return;
    }
    if (opening) return;
    pi.sendUserMessage(`/${command}`, { expandPromptTemplates: true });
  }

  pi.on("session_start", (_event, ctx) => {
    if (ctx.mode !== "tui") return;
    let firstText = "";
    function updatePreview() {
      if (firstText) return;
      for (const entry of ctx.sessionManager.getEntries()) {
        if (entry.type !== "message" || entry.message.role !== "user") continue;
        firstText = clean(entry.message.content.filter((block) => block.type === "text").map((block) => block.text).join(" "));
        if (firstText) break;
      }
    }
    updatePreview();
    ctx.ui.setWidget(widget, () => {
      let start = 0;
      return new MouseRegion({
        invalidate() {},
        render(width) {
          if (width < 1) return [];
          updatePreview();
          const name = clean(ctx.sessionManager.getSessionName() ?? "") || firstText || "New chat";
          const label = width < 5 ? "▾" : `${truncateToWidth(name, width - 4)} ▾`;
          start = Math.max(0, width - visibleWidth(label));
          return [" ".repeat(start) + purple(label)];
        },
      }, (event) => {
        if (event.type !== "press" || event.button !== "left") return;
        if (event.y !== 0 || event.x < start) return;
        // Activate on press so terminals that omit or alter the release still open the picker.
        // Defer until the renderer has recorded this widget as the press target.
        queueMicrotask(open);
        return { handled: true, render: false };
      });
    });
  });
}
