# Changelog

All notable changes to `@coopseat/ui` are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.6] - 2026-12-05

### Added

- Favorite a room so it stays pinned above the public list.
- A bell tells you when a watched room opens, on the page and as a system notification.
- Share a room from beside its link.
- Filter the directory to rooms you moderate or rooms you can enter directly.
- The room owner can add or remove a moderator, and grant or remove direct access, from the people menu.

## [0.3.5] - 2026-11-28

### Fixed

- Party video keeps moving when you switch away from the browser tab, instead of freezing for everyone else in the room.
- The stream holds 30 frames per second instead of settling near 20.

## [0.3.4] - 2026-11-25

### Added

- Cinema can keep the header, chat, and settings as a translucent overlay over the video, instead of only hiding them.
- In a party, the streamer strip under the stage can be shown or hidden from the transport bar.

### Changed

- On the web, screen and window capture use one browser picker choice. Window-only audio still applies when a window is chosen.

## [0.3.3] - 2026-11-03

### Fixed

- A stream that is already on connects when you join, rejoin, or open the room in the desktop app. The host no longer has to stop and start the transmission.

## [0.3.2] - 2026-11-02

### Added

- A room directory and a search, so a listed room can be opened from its name or link.
- Report a problem from inside the player. A check has to pass before the report is sent.
- A notice when a newer version of the Windows app is already published.

### Changed

- A room the host did not list can still be opened by name, without live occupancy or profile photos.
- A party connection that goes quiet reconnects and keeps the seat.
- The sign-in renews on its own during a long session, before the access token lapses.
- A room token refreshes from its own expiry. If that refresh fails on the network, it tries again within a few seconds.

### Fixed

- A kick stays in effect when a newer room token arrives before the removal is stored.
- Report images stay attached when another image is added or removed while a file is still being read.

## [0.3.1] - 2026-10-20

### Changed

- Capture mode is automatic: Compatibility in the browser, and Native on the desktop app when the capture core is available.
- On a capture device, resolution, frame rate, and pixel format are separate choices. Each one snaps to the closest mode the card offers.
- Advanced video settings show only for a capture device.
- Desktop screen and window capture can include system audio except CoopSeat. A window can instead include only that program's audio, and the two never play together.
- Input & output and Advanced stay locked while a capture or a stream is running. Effects and filters can still be changed.

### Removed

- The capture mode selector and "Capture on open".
- The header status badge.
- The browser toggle that asked to send sound with the picture. The browser's own share dialog still controls that audio.

## [0.3.0] - 2026-10-18

### Added

- Gaming-Party stage and grid layouts with drag-and-drop, empty slots, and a strip for hidden streams.
- Capture filters and screen effects are baked into the outbound party stream so viewers see them.
- A clearer full-tile control to unmute remote streams when the browser blocks autoplay with sound.

### Fixed

- Native capture audio for party viewers no longer re-sends the same PCM buffer, which had made the stream choppy and distorted.

## [0.2.2] - 2026-10-06

### Added

- Gaming-Party room: a stage for up to 10 streams, chat, a people list, room settings, and a picker for a capture device, a screen, or a window.
- A window stream can include only that program's audio, and a screen stream can include the PC's audio except CoopSeat.
- When the camera or microphone cannot start, the app says whether Windows privacy, the site permission, or another program is blocking it.

## [0.2.1] - 2026-10-03

### Added

- `Platform` for the web accepts an optional `cookiePreferences()` that opens the host's cookie dialog from Preferences.
- `DesktopBridge.bounds()` accepts optional `holes` and `dim`, so menus and dialogs show over the native video.
- `CoopSeatPage` has Preferences, an opt-in anonymous telemetry prompt, a cinema mode menu and an account menu.

### Changed

- Effects and filters moved to their own settings section, and automatic cinema mode waits 1 to 5 seconds or never.

### Removed

- The in-app account window and the social sign-in buttons other than Google.

## [0.2.0] - 2026-10-03

### Added

- Internationalization exports: `I18nProvider`, `useT`, `useLocale`, `getLocale`, `setLocale`, `isUiLocale` and `UI_LOCALES`, with English and Portuguese.
- `theme.css` with the design tokens as Tailwind CSS v4 theme variables.
- Screen effects, edge smoothing, Picture in Picture, troubleshooting guide and a movable, collapsible settings panel in `CoopSeatPage`.

### Changed

- Components are styled with Tailwind CSS instead of per-component stylesheets. Apps must import `tailwindcss` and then `@coopseat/ui/theme.css`.
- The account permissions list no longer shows voice.

### Removed

- **Breaking:** `@coopseat/ui/tokens.css`. Use `@coopseat/ui/theme.css` instead.

## [0.1.0] - 2026-10-03

### Added

- `CoopSeatPage`: the capture app interface shared by the desktop app and the website, with `configurePlatform` to plug in the desktop bridge or the browser.
- Design system entry point (`@coopseat/ui/design`): `Button`, `TextButton`, `TextInput`, `Divider`, `FieldHint`, `Field`, `Alert`, `Brand`, `Card`, `ProviderButton` and `cx`.
- Shared styles in `base.css` and design tokens in `tokens.css`.
