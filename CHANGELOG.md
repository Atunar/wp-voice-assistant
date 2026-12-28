# Changelog

All notable changes to this plugin. Versions match the `Version:` header in `voice-assistant/voice-assistant.php`.

## 1.4.0 (2026-12-28)

### Added
- **Link buttons are now settings.** The `show_link` buttons (book a call, projects, services, process, reviews, contact) used to point at hard-coded paths like `/book-a-call/`, so on any site without those exact pages the assistant handed visitors a 404, and changing them meant editing the plugin. *Settings → Link buttons* now has a button text and address for each: a page path, a full URL (e.g. a Calendly link), or blank to hide it. Bare slugs become site paths, bare domains get `https://`, and non-http(s) URLs are rejected.
- The model only sees the buttons that exist: the `show_link` tool lists just those pages (it is left out entirely when there are none), and the system prompt gets one line naming them, so the assistant stops offering pages the site doesn't have.
- `atv_links` filter to add, change or remove buttons from code.
- `tests/links-test.php`: 19 checks that run on plain PHP with stubbed WordPress functions (`php tests/links-test.php`). All fail on 1.3.3.

### Unchanged
- Sites upgrading from 1.3.x keep the same six buttons and addresses until the settings are changed. The front-end script is unchanged.

## 1.3.3 (2026-12-25)

### Fixed
- **Panel header unreadable on many themes.** The panel is built from `<section>`, `<header>`, `<form>` and `<footer>`, so theme rules aimed at the bare elements (`header{background:#fff;position:sticky}`, `footer{background:#1d1d1d;margin-top:60px}`, `form{border:1px solid #ddd}` …) leaked into the widget. On a theme with a white `header` background, the business name was white on white and the close button had 1.46:1 contrast. The widget now resets background, border, margin, padding, shadow, position and sizing on those elements inside `#atv-root`, and the header title sets its own colour.

### Added
- `tests/theme-conflict.html`: a standalone page (no WordPress needed) that loads the widget under hostile theme CSS, opens the panel and checks for leaked styles and WCAG AA (4.5:1) contrast on the header text, close button and status line. It shows PASS/FAIL on the page and in `document.title`.

## 1.3.2

- First public release.
