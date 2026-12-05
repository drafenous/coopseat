# Changelog

All notable changes to the CoopSeat desktop app are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.4.7] - 2026-12-05

### Added

- Closing the window leaves CoopSeat in the notification area, so a room you are watching can still alert you. Quit from the tray menu to exit.

### Changed

- Favorites, room-open alerts, sharing, and the directory filters ship with the shared player.

## [0.4.6] - 2026-11-28

### Fixed

- Party video keeps moving when the CoopSeat window is covered or the app is in the background.
- The picture holds 30 frames per second instead of settling near 20.

## [0.4.5] - 2026-11-25

### Added

- Packaged capture asks Windows for borderless graphics capture, so a yellow frame is not drawn around the shared window or screen.
- Copying a room link can use the system clipboard from inside the app.

### Changed

- Cinema chrome overlays and the party streamer-strip toggle ship with the shared player.

## [0.4.4] - 2026-11-03

### Fixed

- A stream that is already on connects when you join, including after leaving and coming back or opening the room from the website. The host no longer has to stop and start the transmission.

## [0.4.3] - 2026-11-02

### Fixed

- A party connection that goes quiet reconnects and keeps the seat, instead of being dropped as a bad token.
- The sign-in renews on its own during a long session, before the access token lapses.
- A room token that fails to refresh on the network is tried again within a few seconds.
- The Microsoft Store package names the publisher Partner Center expects, and includes the Store tile images.

## [0.4.2] - 2026-10-23

### Added

- Microsoft Store package (`CoopSeat-<version>.msix`) for the packaged-app submission. The Store signs it on publish.

### Changed

- Silent setup installs CoopSeat for every user on the PC and lists it in Apps & features. The setup window still asks who to install for.

## [0.4.1] - 2026-10-22

### Added

- A room list inside the app, and a search (Ctrl+K) for a room by name or link. A room shows up there only when the host chooses to list it.
- Open a room in the app from that list or from the search result.
- Report a problem from inside the app. A check has to pass before the report is sent.
- A notice when a newer version of the app is already published, with a link to download it.

## [0.4.0] - 2026-10-20

### Changed

- **Breaking:** Capture mode and "Capture on open" are gone. The app uses Native when the capture core starts, and Compatibility on its own when it cannot.
- A shared screen or window can include system audio except CoopSeat. A window can instead include only that program. Turning on system audio turns window audio off, so the sound is not sent twice.
- Input & output and Advanced cannot be changed while you are capturing or streaming. Stop, change them, and start again.

### Removed

- The header status badge.

## [0.3.0] - 2026-10-18

### Added

- Gaming-Party stage and grid layouts, drag-and-drop, and filters baked into the stream you send.

### Fixed

- Native mode party audio no longer floods the pipe with the same buffer, so viewers hear stable sound instead of choppy distortion.
- Relaying capture media keeps reading audio while pacing video, so the stream does not stall on PCM.

## [0.2.1] - 2026-10-06

### Added

- Gaming-Party: join a room and watch up to 10 streams at once. Your room opens from the app, and a room link opens in the app.
- Stream a capture device, a screen, or a window into the room.
- A window stream can include only that program's audio. A screen stream can include the PC's audio except CoopSeat. On older Windows, the stream uses all system audio.
- When a capture device cannot start, the app explains whether Windows camera or microphone privacy, the site permission, or another program is blocking it.

## [0.2.0] - 2026-10-03

### Added

- Portable version (`CoopSeat-<version>-Portable.exe`) next to the installer, which runs without installing.
- Preferences (gear icon at the top) with the language, which moved out of the header, and anonymous usage statistics.
- Optional anonymous usage statistics: the app asks once, and only reports when it opens and when a capture starts, with the app version and capture mode. Never gameplay, images, audio, devices or your account.
- Cinema mode options in the arrow next to the Cinema button: enter it automatically after 1 to 5 seconds without keyboard or mouse activity, or never.
- Age verification can open the Didit verification page in the browser.

### Changed

- Menus, dialogs and notifications now show on top of the video in native mode, and dialogs dim the video behind them.
- Effects and filters have their own section in the settings panel.
- "Connect on open" is now called "Capture on open".
- The avatar in the header opens a menu with My account, which opens the account page on the website, and Sign out.

### Removed

- **Breaking:** Sign-in with Facebook, X and Discord. Google and email and password are the only ways to sign in.
- **Breaking:** The account window inside the app. Profile, age verification and security are managed on the website through My account.

## [0.1.1] - 2026-10-03

### Added

- English interface, alongside Portuguese, with a language menu in the header.
- Screen effects in native mode: retro CRT (curved or flat), handheld LCD, vivid colors and color-blindness filters (protanopia, deuteranopia, tritanopia).
- Optional edge smoothing (light or strong) to soften jagged pixels.
- Picture in Picture in compatibility mode, to keep the game in a floating window.
- Troubleshooting guide with step-by-step fixes for common capture card problems.
- The settings panel can be moved to the left or right side and collapsed.

### Changed

- When you pick a capture card, its own audio input is selected automatically when it can be identified.
- The account screen and sign-in now only mention chat; voice chat is not offered.
- Refreshed interface styling.
- New CoopSeat app icon for the installer, the shortcut and the window.

## [0.1.0] - 2026-10-03

First experimental release for Windows 10/11 x64. Native capture, real audio and end-to-end latency still need testing on more capture cards.

### Added

- Play a console in a Windows window through a USB capture card. The capture is never recorded or streamed.
- Native mode with Media Foundation capture and Direct3D 11 rendering. It supports NV12, YUY2, RGB32 and MJPEG and prefers about 60 FPS at 1080p by default.
- Compatibility mode (Chromium) for cards that the native mode cannot open.
- Audio passthrough over WASAPI, with an explicit choice of HDMI/USB input and output device. Audio stays off until you pick an input.
- Fullscreen (F11), automatic cinema mode that hides the controls while you play, always on top, mute (M), volume and VSync toggle.
- Remembers your last setup, with an option to connect on startup.
- Diagnostics panel with resolution, format, FPS and dropped frames.
- Optional CoopSeat account: sign in with Google, Discord, X, Facebook or email and password, with optional two-factor authentication. The session is stored encrypted with Windows DPAPI.
- Installer (NSIS) and portable build.

### Security

- The installer is not code-signed yet, so Windows SmartScreen shows an "unknown publisher" warning on first run.
