// install steps per platform (shared by the client tabs and the template widgets)
export const STEPS: Record<string, string[]> = {
  Windows: ["Open the <b>Releases</b> page on GitHub", "Download the <code>.exe</code> or <code>.msi</code> file", "Double click it. If Windows warns you, press <b>More info → Run anyway</b>"],
  Mac: ["Open the <b>Releases</b> page", "Download the <code>.dmg</code> file", "Drag the app into <b>Applications</b>. First time, right click → <b>Open</b>"],
  Android: ["Open the <b>Releases</b> page on your phone", "Download the <code>.apk</code> file", "Tap it and allow <b>Install unknown apps</b> once"],
  Linux: ["Open the <b>Releases</b> page", "Download the <code>.AppImage</code> or <code>.deb</code>", "Make it runnable with <code>chmod +x</code>, then open it"],
  iOS: ["Open the link from the README", "Install from the App Store or TestFlight", "Open it and allow what it asks for"],
  "Android TV": ["Open the project site from the README", "Follow the setup from your PC over Wi-Fi", "Restart the TV when it says so"],
  Web: ["Open the website from the README", "Sign in if it asks", "That’s it, it runs in your browser"],
  CLI: ["Open a terminal", "Copy the install command from the README", "Paste it, press Enter, then run the app’s command"],
};
