# Changelog

All notable changes to the CoopSeat website and BFF are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.4.6] - 2026-12-05

### Added

- Signed-in people can favorite a room and ask to be notified when it opens. The browser can show that alert while the tab is closed, as long as the browser itself is still running.
- The directory can be limited to rooms you moderate or rooms you can enter directly.
- The room owner can add or remove a moderator and direct access.

## [0.4.5] - 2026-11-28

### Fixed

- Joining a party stays within the database connection limit.
- Party video in the browser keeps moving when the sender switches tabs, and holds 30 frames per second.

## [0.4.4] - 2026-11-25

### Added

- Operators can toggle platform-wide age-verification kill switches (`platform_policy`) without a deploy.

### Changed

- The Microsoft Store is the recommended way to install CoopSeat on the download page.
- Cinema chrome overlays and the party streamer-strip toggle ship with the shared player.

## [0.4.3] - 2026-11-03

### Fixed

- A stream that is already on connects when you join, rejoin, or open the room in the desktop app. The host no longer has to stop and start the transmission.

## [0.4.2] - 2026-11-02

### Added

- A public room directory, so people can find rooms the host chose to list.
- A contact page, and a report from inside the player. A check has to pass before the report is emailed.
- The Windows app can ask which desktop version is published and point people to the download page.
- Signing in from the Windows app keeps the desktop challenge, and the e-mail field can open already filled in.

### Changed

- Looking up a room that is not listed returns the name only, so live occupancy and profile photos stay private.
- A page that stays open renews the sign-in before the access token lapses.

### Fixed

- A kick stays in effect when a newer room token arrives before the removal is stored.
- Removed members and signed-out attempts no longer skip the party and captcha checks.
- Report images stay attached when another image is added or removed while a file is still being read.
- The Windows app can load the public room list.

## [0.4.1] - 2026-10-20

### Changed

- The browser player picks Compatibility on its own. Capture mode, capture on open, and the header status badge are gone.
- Screen and window sharing in the browser no longer has a separate sound toggle. The browser's own share dialog asks about audio.
- Play and party pages show a closable banner for the Windows app instead of the intro above the player.

## [0.4.0] - 2026-10-18

### Added

- Room layout settings (stage or grid) persist with the party session.
- Room visibility modes for who can see and join a live room.

### Changed

- Opening a party session no longer requires at least one protection (password, approval, or invite).

### Fixed

- Ban list and moderator scopes stay in sync for hosts managing the room.

## [0.3.1] - 2026-10-06

### Added

- Gaming-Party rooms at `/party/<nickname>`. A verified account has its own room, opened from My room on the account page.
- A room can ask for a password, approval to enter, or an invite list. The host can name moderators.
- The room stays open while the host is streaming. When they stop, everyone leaves and the chat is erased.

## [0.3.0] - 2026-10-03

### Added

- Portuguese pages have their own addresses under `/pt-BR` (for example `/pt-BR/download`), so search engines can index them. Opening one of these addresses also remembers Portuguese as your language.
- `robots.txt` and `sitemap.xml`, listing every public page in English and Portuguese.
- Search engines get structured data about the app (free Windows app, latest version, FAQ), and every public page declares its canonical address and its other-language version.
- Link previews on social networks and chat apps show the page title, description and an image in the reader's language.

### Changed

- Clearer page titles and descriptions in search results, mentioning capture cards and the consoles you can play.
- Password reset, two-step verification, e-mail confirmation and sign-in error pages are hidden from search engines.
- The download page no longer shows a first-launch note under the portable version.

## [0.2.0] - 2026-10-03

### Added

- Download page at `/download` with the installer and the portable version of the latest release, the steps after downloading and the system requirements.
- Real age verification through Didit (ID document, liveness and face match), enabled with `KYC_PROVIDER=didit`.
- Cookie banner. Google Analytics only loads after you accept analytics cookies, and you can change your choice from the footer.
- Anonymous usage statistics from the desktop app, only for people who opt in inside the app.
- Security notifications by e-mail (for example when the password or two-step verification changes), and every account e-mail now uses one bilingual CoopSeat layout.

### Changed

- Accounts are open from age 12. The watch party (watching, chat and creating rooms) needs an account verified as 18+.
- The Google sign-in screen now shows the CoopSeat address instead of the Supabase one.
- Account e-mails are sent from `no-reply@coopseat.com`.
- The account page opens with Play now and Download buttons, joins age verification with the watch party permissions and splits the rest into Profile, Sign-in & security and Account tabs. The site header links to My account when you are signed in.
- The download buttons open the new download page, which always serves the latest desktop release, so visitors no longer need access to GitHub.
- The site no longer says capture cards must be USB; internal cards recognized by Windows work too.

### Removed

- **Breaking:** Sign-in with Facebook, X and Discord. Google and email and password are the only ways to sign in. Desktop 0.1.1 still shows those buttons, and they no longer work.
- The GitHub link in the footer.

## [0.1.1] - 2026-10-03

### Added

- New landing page explaining CoopSeat in plain language, with features, a three-step guide, the upcoming watch party and an FAQ.
- English version of the whole site, chosen from the browser language or the language menu. API error messages follow the same language.
- CoopSeat favicon and app icons, a web app manifest and a link preview image for sharing.

### Changed

- Terms of Use and Privacy Policy now share the site header and footer and have a table of contents.
- Pages moved to English addresses (for example `/login`, `/signup`, `/account`, `/privacy`, `/terms`). The old Portuguese addresses redirect to the new ones.
- Voice chat is no longer mentioned; age verification now unlocks chat and creating rooms.

## [0.1.0] - 2026-10-03

### Added

- CoopSeat accounts: sign up with email and password (with email confirmation) or with Google, Facebook, X and Discord. Providers can be linked and unlinked from the account page.
- Unique nicknames, optional two-factor authentication (TOTP) and account deletion.
- Age verification (18+) through a pluggable identity provider. Only the result is stored, never document images.
- Account API for the desktop app, including browser sign-in that hands the session back to the app through `coopseat://` links.
- `/play`: the capture app in the browser, in compatibility mode.
- TURN credentials endpoint for the upcoming watch party sessions.
