# Privacy Policy for Sound Master

## Overview
Sound Master ("the Extension") is built with a strict privacy-first philosophy. This Privacy Policy outlines our data handling practices. Our core principle is simple: **we do not want your data**.

## 1. Information We Do Not Collect
We firmly believe in data minimization. The Extension **does not** collect, store, transmit, or share any of the following:
- Personal information (e.g., name, email, IP address)
- Browsing history, visited URLs, or page content
- Analytics, telemetry, or usage statistics

The extension operates 100% locally on your machine and does not communicate with any external servers, APIs, or databases.

## 2. Information We Store Locally
To provide a seamless experience, the Extension stores a minimal amount of configuration data directly on your device using the browser's native `storage` API:
- **Active Tab States:** The volume, EQ, and audio effects are saved per individual tab (`tab_id`), ensuring tabs operate independently. This data is automatically deleted when you close the tab, navigate to a different domain, or restart the browser.
- **Panic Mute Session State:** Temporarily stores the IDs of background tabs muted by **Panic Mute** using `storage.session` (falling back to `storage.local` on older browsers) so they can be unmuted reliably even if the background service worker suspends. This data is automatically cleared when you unmute or restart the browser.
- **Domain Audio Settings (Passive Memory):** The volume percentage, 10-Band EQ sliders, Bass boost, Balance, Mono, Anti-Distortion, Playback Speed, Pitch Shift, 3D Reverb & mix level, and optional auto-apply preference you used on a specific website (e.g., youtube.com). You can delete all saved site entries at any time using the **Clear saved sites** button in Utils.
- **Custom EQ Presets:** Your saved custom equalizer presets.
- **Global Preferences:** Your chosen theme (light/dark mode) and interface language.
- **Keyboard Shortcuts:** Your enabled/disabled states for specific keyboard shortcuts.

This data never leaves your computer. It is entirely under your control and can be wiped at any time by clearing your browser's local extension data.

## 3. Required Permissions Explained
The Extension requests the following minimal permissions to function:
- **`activeTab`**: Allows the Extension to temporarily interact with the current tab solely to connect to the audio stream for processing (EQ, Volume, etc.), and to read the domain name for saving your preference locally. It does not monitor your activity across tabs.
- **`scripting`**: Allows the Extension to inject its local audio script into already-open tabs on demand (via the popup, keyboard shortcuts, or **Sync All Tabs**) if those tabs were open prior to installation or update.
- **`storage`**: Used exclusively to save your audio settings, custom presets, and preferences locally on your hard drive.
- **`tabs`**: Used exclusively to locate and mute background tabs during **Panic Mute**, match open tabs on the same domain during **Sync All Tabs**, and resolve the active tab's domain when triggering keyboard shortcuts.
- **Host Permission (`<all_urls>`)**: Strictly used to inject the audio processing script into the webpage (and its iframes) so it can locate and apply effects to the `<video>` or `<audio>` elements.

## 4. Third-Party Services
We do not integrate any third-party tracking scripts, analytics tools, or advertising networks into the Extension.

## 5. Changes to This Policy
We may update this Privacy Policy from time to time if new features require different permissions. Any changes will be reflected in this document. Since we do not collect user data, we cannot notify you directly of updates.

## 6. Contact
Sound Master is open-source. If you have any questions, concerns, or wish to audit the code yourself, please check the official GitHub repository.
