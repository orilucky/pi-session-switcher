# Pi Session Switcher

A [Pi](https://github.com/earendil-works/pi) extension that displays the current chat title above the input box and opens a session picker across working directories. Paths are right-aligned; `C:` and `E:` use different colors. The active selection and current chat are purple.

## Install

1. Copy `session-switcher.ts` into your Pi agent directory's `extensions/` folder (default: `~/.pi/agent/extensions/`).
2. Run `/reload` in Pi. Developed with Pi 1.12.0.
3. In Pi's `fullscreen` TUI mode (`pi --tui-mode fullscreen`), click the chat title to open the picker. Click it again or press `Esc` to close. In either TUI mode, `/chat-switch` opens the same picker. Selecting a different chat switches sessions; selecting the current chat just closes the picker.

Pi's `fullscreen` mode does not maximize the terminal window. On Windows, if mouse reporting fails in fullscreen, optionally copy `optional/windows-fullscreen-mouse.ts` into the same extensions folder and run `/reload`. This workaround re-enables mouse reporting after Windows console input starts; skip it if mouse input already works.

The extension does not replace Pi's `/resume` menu or change any keybindings.
