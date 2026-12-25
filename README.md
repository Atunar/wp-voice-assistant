# wp-voice-assistant

A WordPress plugin that adds a **"talk to us" voice receptionist** to any site, powered by Google **Gemini Live**.
Visitors press a button and speak; the assistant answers out loud from facts you write, takes their details, and saves the enquiry in WordPress and emails it to you.

| Launcher | Panel open |
|---|---|
| ![Closed](docs/closed-desktop.png) | ![Open](docs/open-desktop.png) |

*Screenshots use a fictional business ("Example Plumbing Co").*

## Features

- Real-time voice in the browser (mic at 16 kHz in, 24 kHz voice out) over Gemini Live WebSockets. No app, no account for the visitor.
- **Your API key never reaches the browser**: WordPress mints a single-use, short-lived token per conversation.
- Tools the model can call: `save_enquiry` (stored as an "Enquiries" post type + emailed to you), `show_contact_box` (visitor types email/WhatsApp exactly), `show_link` (buttons for booking, work, services, contact, WhatsApp).
- Guard rails: daily conversation cap, max minutes per conversation, per-device rate limit, test mode (admins only).
- Everything is editable in **Settings → Voice Assistant**: business name, who follows up, notification email, WhatsApp link, avatar, voice, model, and the prompt ("what the assistant knows"). `{brand}` and `{owner}` in the prompt are filled in from the settings.

## Install

1. Download this repo as a ZIP, or zip the `voice-assistant/` folder.
2. WordPress admin → **Plugins → Add New → Upload Plugin** → choose the zip → **Activate**.
3. Get a Gemini API key at https://aistudio.google.com/apikey.
4. **Voice Assistant → Settings**:
   - paste the key (or define `ATV_GEMINI_KEY` in `wp-config.php` instead) and click **Check connection**;
   - set *Business name*, *Who follows up*, *Send enquiries to* (defaults to the site admin email) and optionally a WhatsApp link and avatar;
   - replace the **FACTS** block in the prompt with your own services, pricing approach and hours.
5. Leave **Test mode** on, try it while logged in as admin, then untick it and **Enable** to go live.

The link buttons point at `/book-a-call/`, `/projects/`, `/services/`, `/process/`, `/testimonials/` and `/contact/` on your site; change them with the `wp_localize_script` block in `voice-assistant.php` if your pages differ. Use the `atv_avatar` filter to set the avatar from code.

## Requirements

WordPress 6.0+, PHP 7.4+, HTTPS (browsers only allow the microphone on secure pages), a Gemini API key with Live API access.

## Testing against your theme

Open `tests/theme-conflict.html` in a browser (straight from disk, no WordPress needed). It loads the widget under typical theme rules for `header`, `footer`, `section` and `form`, opens the panel and reports **PASS** or each leaked style / low-contrast element. To try your own theme, add its stylesheet with a `<link>` right after the test's `<style>` block. Headless:

```
chromium --headless --allow-file-access-from-files --virtual-time-budget=3000 --dump-dom tests/theme-conflict.html | grep -o '<title>[A-Z]*</title>'
```

See `CHANGELOG.md` for release notes.

## Privacy

Audio goes straight from the visitor's browser to Google. The site stores only the enquiry the visitor agrees to give, plus a transcript attached to that enquiry. Mention the assistant in your privacy policy.

## License

MIT. Made by [Atunar Designs](https://atunardesigns.site).
