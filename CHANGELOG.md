# Changelog

All notable changes to this plugin. Versions match the `Version:` header in `voice-assistant/voice-assistant.php`.

## 1.3.3 (2026-12-25)

### Fixed
- **Panel header unreadable on many themes.** The panel is built from `<section>`, `<header>`, `<form>` and `<footer>`, so theme rules aimed at the bare elements (`header{background:#fff;position:sticky}`, `footer{background:#1d1d1d;margin-top:60px}`, `form{border:1px solid #ddd}` …) leaked into the widget. On a theme with a white `header` background, the business name was white on white and the close button had 1.46:1 contrast. The widget now resets background, border, margin, padding, shadow, position and sizing on those elements inside `#atv-root`, and the header title sets its own colour.

### Added
- `tests/theme-conflict.html`: a standalone page (no WordPress needed) that loads the widget under hostile theme CSS, opens the panel and checks for leaked styles and WCAG AA (4.5:1) contrast on the header text, close button and status line. It shows PASS/FAIL on the page and in `document.title`.

## 1.3.2

- First public release.
