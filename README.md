# Chatterkeys

A small Windows and Mac tray app that babbles a cute, squeaky syllable for every letter you type, in any window.

All sounds are original and synthesized by this project. No game audio is included, and this project is not affiliated with any game company.

## Privacy

Chatterkeys needs to notice key presses system-wide to make sounds. It never stores, logs or sends what you type.

Each letter has its own sound, so mute the app before typing passwords near other people or on a call.

## Install

Open the latest successful run under the repository's **Actions** tab and download `chatterkeys-win` or `chatterkeys-mac`. You need to be signed in to GitHub.

The installers are not signed with a paid certificate, so Windows SmartScreen or macOS Gatekeeper will warn you the first time.

On a Mac, also allow Chatterkeys under **System Settings > Privacy & Security > Accessibility**. The app waits for this and starts by itself once allowed.

## Use

- Type in any app. Shortcuts and held keys stay quiet.
- Mute or unmute with Ctrl+Alt+B (Cmd+Option+B on a Mac).
- Closing the window keeps the app running in the tray or menu bar. Quit from that icon.
- Letters follow the US QWERTY key positions, so other layouts may hear a different letter's sound.

## Develop

```
npm install
npm start
npm test
npm run dist:win   # on Windows
npm run dist:mac   # on a Mac
```
