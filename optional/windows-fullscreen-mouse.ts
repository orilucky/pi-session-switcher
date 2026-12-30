import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  if (process.platform !== "win32") return;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const key = "wwl-fullscreen-mouse-init";

  pi.on("session_start", (_event, ctx) => {
    if (ctx.mode !== "tui") return;
    ctx.ui.setWidget(key, (tui) => {
      // Re-enable mouse reporting after ProcessTerminal.start() sets Windows console input mode.
      timer = setTimeout(() => {
        timer = undefined;
        if (tui.mode === "fullscreen") {
          tui.terminal.write("\x1b[?1000h\x1b[?1002h\x1b[?1006h");
        }
        ctx.ui.setWidget(key, undefined);
      }, 0);
      return { render: () => [], invalidate() {} };
    });
  });

  pi.on("session_shutdown", () => {
    clearTimeout(timer);
    timer = undefined;
  });
}
