// Lets FocusBloom be added to a phone's home screen as an app.
// On iPhone, notifications only work once it's been added this way.
export default function manifest() {
  return {
    name: "FocusBloom",
    short_name: "FocusBloom",
    description: "A Pomodoro focus timer where a flower blooms as you work.",
    start_url: "/",
    display: "standalone",
    background_color: "#e7f1e8",
    theme_color: "#2f6b47",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
