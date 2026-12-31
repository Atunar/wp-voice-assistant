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
- Tools the model can call: `save_enquiry` (stored as an "Enquiries" post type + emailed to you), `show_contact_box` (visitor types email/WhatsApp exactly), `show_link` (buttons for booking, work, services, contact, WhatsApp; only the ones you have set up).
- Guard rails: daily conversation cap, max minutes per conversation, per-device rate limit, test mode (admins only).
- Everything is editable in **Settings → Voice Assistant**: business name, who follows up, notification email, WhatsApp link, link buttons, avatar, voice, model, and the prompt ("what the assistant knows"). `{brand}` and `{owner}` in the prompt are filled in from the settings.

## Install

1. Download this repo as a ZIP, or zip the `voice-assistant/` folder.
2. WordPress admin → **Plugins → Add New → Upload Plugin** → choose the zip → **Activate**.
3. Get a Gemini API key at https://aistudio.google.com/apikey.
4. **Voice Assistant → Settings**:
   - paste the key (or define `ATV_GEMINI_KEY` in `wp-config.php` instead) and click **Check connection**;
   - set *Business name*, *Who follows up*, *Send enquiries to* (defaults to the site admin email) and optionally a WhatsApp link and avatar;
   - replace the **FACTS** block in the prompt with your own services, pricing approach and hours.
5. Leave **Test mode** on, try it while logged in as admin, then untick it and **Enable** to go live.

### Link buttons

When it helps, the assistant shows a button such as **Book a call →**. Set them under **Settings → Link buttons**: each one has a button text and an address.

| Button | Default address | Example change |
|---|---|---|
| `book_call` | `/book-a-call/` | `https://calendly.com/example/intro` |
| `projects` | `/projects/` | `/portfolio/` |
| `services` | `/services/` | `/what-we-do/` |
| `process` | `/process/` | *(blank: hidden)* |
| `reviews` | `/testimonials/` | `/reviews/` |
| `contact` | `/contact/` | `/contact-us/` |

- An address starting with `/` (or a bare slug like `contact-us`) is a page on your site; `calendly.com/you` becomes `https://calendly.com/you`. Only `http`/`https` links are accepted.
- **Leave the address blank to hide a button.** The assistant is only told about buttons that have an address, so it won't offer a page your site doesn't have.
- The WhatsApp button uses the *WhatsApp link* setting.
- From code, the `atv_links` filter receives `[ key => [ label, url ] ]` and can add, change or remove buttons:

```php
add_filter( 'atv_links', function ( $links ) {
	$links['contact'] = array( 'Email us', 'mailto:hello@example.com' );
	return $links;
} );
```

Sites upgrading from 1.3.x keep the same six buttons and addresses until you change them. Use the `atv_avatar` filter to set the avatar from code.

## Requirements

WordPress 6.0+, PHP 7.4+, HTTPS (browsers only allow the microphone on secure pages), a Gemini API key with Live API access.

## Testing against your theme

Open `tests/theme-conflict.html` in a browser (straight from disk, no WordPress needed). It loads the widget under typical theme rules for `header`, `footer`, `section` and `form`, opens the panel and reports **PASS** or each leaked style / low-contrast element. To try your own theme, add its stylesheet with a `<link>` right after the test's `<style>` block. Headless:

```
chromium --headless --allow-file-access-from-files --virtual-time-budget=3000 --dump-dom tests/theme-conflict.html | grep -o '<title>[A-Z]*</title>'
```

`tests/focus.html` works the same way and checks keyboard focus: it opens the panel, starts a (fake) conversation, uses the typed contact box, simulates a blocked microphone, presses *Talk again* and Escape, and fails if focus is ever left on a hidden button or the page body. Its title is `PASS`, or `FAIL:` followed by each problem.

## Testing the settings logic

`tests/links-test.php` runs on plain PHP (no WordPress; the few WP functions involved are stubbed) and checks the link-button settings: upgrade defaults, URL cleaning, hidden buttons, the `show_link` tool list and the prompt note.

```
php tests/links-test.php
```

See `CHANGELOG.md` for release notes.

## Privacy

Audio goes straight from the visitor's browser to Google. The site stores only the enquiry the visitor agrees to give, plus a transcript attached to that enquiry. Mention the assistant in your privacy policy.

## License

MIT. Made by [Atunar Designs](https://atunardesigns.site).
