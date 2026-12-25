<p align="center">
  <img src="Sound%20Master.svg" alt="Sound Master Logo" width="128" height="128">
</p>

# Sound Master 🎛️🔊

A powerful, lightweight, and strictly privacy-focused advanced audio control extension for **Mozilla Firefox** and **Google Chrome**. 

Built natively with Manifest V3 and the Web Audio API, this extension was developed using the highly-optimized core of [Volume Booster](https://github.com/MasterAlexS/VolumeBooster) as a foundation. It takes browser audio control to the next level by adding professional features like a Multi-Band Equalizer, an Anti-Distortion Compressor, and Audio Balance controls, all while maintaining absolute zero background resource drain.

---

## ✨ Features

* **Advanced Audio Controls:**
    * **10-Band Equalizer & Live Curve:** Fine-tune frequencies from 32Hz to 16kHz with a live SVG frequency curve behind the sliders, hold-and-drag vertical scrubbing on the dB numbers (or click any value to type an exact number), double-click band reset, and mouse-wheel adjustment.
    * **EQ Profiles (Predefined & Custom):** Includes 11 acoustically tuned predefined presets (Acoustic, Electronic, Pop, Rock, Vocal Booster, Treble Reducer, Spoken Word, Hip-Hop / R&B, Cinema / Movie, Jazz / Classical, Laptop Speakers) and allows you to create, save, and delete your own custom presets locally!
    * **Anti-Distortion Limiter & Soft Clipper:** Fast dynamics compressor paired with a `tanh` soft clipper to prevent harsh clipping and distortion when boosting volume.
    * **Pitch Shifter:** Alter the pitch/tonality of the audio dynamically in real-time (cleanly bypassed during A/B Compare and disposed when disabled).
    * **Playback Speed Controller:** Granular control over the video/audio speed (from 0.1x to 8.0x) without forcing Web Audio capture when only speed is active, preserving the site's original playback rate when turned off.
    * **Concert Hall (3D Reverb) with Mix Control:** Add immersive spatial reverb with an adjustable `0%–100%` wet/dry balanced mix slider.
    * **Audio Balance (L/R) & Mono Mode:** Adjust panning between left and right channels, or force stereo audio into a single mono channel.
    * **Bass Boost:** Dedicated slider for punchy low-frequency enhancement.
    * **A/B Bypass Toggle (Soft Bypass):** Seamlessly compare processed audio with the original stream using smooth parameter ramps and zero audio drops or graph reconstruction.
* **Volume Amplification & Quick Presets:**
    * 🟢 **Standard Mode:** Boost up to **600%** (Safe, high-quality amplification).
    * 🔴 **Extreme Mode:** Unlock the limit up to **1000%** for those ultra-quiet videos.
    * ⚡ **Quick Presets (`0%`, `100%`, `200%`, `400%`):** One-click volume presets with active highlighting, mouse-wheel tuning, and double-click reset on sliders.
* **Universal Translation (56 Languages) & RTL:** Full support for almost every major language worldwide, including RTL layout support for Arabic, Hebrew, and Persian.
* **Smart Domain Memory, Auto-Apply & Privacy Reset:** Remembers your volume and EQ settings per website, automatically resets when navigating to another domain in the same tab, offers an optional **"Auto-apply on this site"** toggle, **"Sync All Tabs"**, and a **"Clear saved sites"** button.
* **Iframe & Shadow DOM Support:** Seamlessly processes audio for embedded video players and players inside open Shadow DOM components.
* **Smart Audio Routing:** Automatically detects new videos and bypasses unused audio nodes. Fully optimized for Single Page Applications (SPAs), automatically disconnecting removed DOM elements to prevent memory leaks. When effects are disabled, the DSP chain is bypassed and observers shut down (already-hooked media elements remain routed through the Web Audio `AudioContext` until page reload).
* **Dynamic UI & Smart Interactions:** Clean, responsive design with manual toggle for **Dark Mode** (Default) and **Light Mode**, active indicator dots across all 3 tabs (`Volume`, `Equalizer`, `Utils`), an `FX` toolbar badge when audio effects are active at `100%` volume, and inline status banners for restricted pages, audio conflicts, cross-origin (CORS) media, and one-click tab reload recovery. Sliders intelligently disable their respective effects when returned to default values, and dialogs support `Enter`, `Escape`, and backdrop click.
* **Customizable Keyboard Shortcuts:** Quickly adjust volume, toggle boost, or trigger the "Panic Mute" feature to instantly mute all background tabs.
* **Import/Export EQ Presets:** Share your custom 10-Band Equalizer setups via JSON file or direct JSON paste in the modal, complete with strict format validation.
* **Cross-Browser Native (Big 3 Engines):** Carefully engineered to support strict JS environments and perform identically across all three major browser engines: **Blink** (Chrome, Edge, Brave, Opera, Vivaldi), **Gecko** (Firefox, LibreWolf, Zen, Waterfox), and **WebKit** (Safari, Orion Browser, GNOME Web / Epiphany).
* **Privacy First:** No tracking, no data collection, and no external server calls. See our [Privacy Policy](PRIVACY.md) for full details.

---

## 🛠 Installation

Because this extension is cross-browser compatible, you can install it manually on any major browser engine:

### **Mozilla Firefox (Gecko)**
1. Go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select the `manifest.json` file from the extracted project folder.
*(Note: For permanent Firefox installation, you must zip the files into an `.xpi` format, go to `about:config`, set `xpinstall.signatures.required` to `false`, and install it via `about:addons` > Install Add-on From File).*

### **Google Chrome / Microsoft Edge / Brave / Opera (Blink)**
1. Download the repository as a ZIP and extract it to a folder.
2. Open your browser and go to `chrome://extensions/` (or `edge://extensions/`).
3. Turn on **Developer mode** (usually a toggle in the top-right corner).
4. Click **Load unpacked** and select the folder you extracted in step 1.

### **WebKit (Orion Browser / Safari / Epiphany)**
1. **Orion Browser (macOS / iOS / Linux):** Open Orion Settings > Extensions, click **Install from disk** (or drag & drop the `.xpi` / `.zip`), and select the extension file or `manifest.json`.
2. **Safari (macOS):** Can be packaged into a native Safari extension app using Apple's official `xcrun safari-web-extension-converter`.

---

## 🔒 Permissions Explained

To provide reliable audio manipulation while maintaining strict privacy, this extension requires only the absolute minimum permissions:
* **`activeTab`**: To identify the specific tab you want to modify when you open the popup and read the domain name for saving preferences locally.
* **`scripting`**: To inject the audio script on demand into already-open tabs when opening the popup, triggering keyboard shortcuts, or running **Sync All Tabs** right after installing or updating the extension.
* **`storage`**: To remember your language, theme preference, shortcuts, EQ settings, and volume levels across sessions locally on your machine.
* **`tabs`**: Required to locate and mute background tabs during **Panic Mute**, match open tabs on the same domain during **Sync All Tabs**, and read the active tab URL when toggling effects via keyboard shortcuts.
* **Host Permission (`<all_urls>`)**: Strictly used to inject the audio processing script into the webpage (and its iframes) so it can locate and amplify the `<video>` or `<audio>` elements.

---

## 🤝 Contributing

Contributions are welcome! If you have ideas for new features or find a bug, feel free to:
1.  **Fork** the project.
2.  Create your **Feature Branch** (`git checkout -b feature/AmazingFeature`).
3.  **Commit** your changes (`git commit -m 'Add some AmazingFeature'`).
4.  **Push** to the branch (`git push origin feature/AmazingFeature`).
5.  Open a **Pull Request**.

---

## ⚠️ Disclaimer

**Protect your hearing!** Prolonged use of extreme volume levels can damage your ears and your hardware (speakers/headphones). Use the **Extreme (1000%)** mode with caution. The author is not responsible for any damage caused by the misuse of this software.

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for more information.
