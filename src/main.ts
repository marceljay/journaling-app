import { mount } from "svelte";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./app.css";
import { initTheme } from "./lib/theme";
import App from "./App.svelte";

initTheme();

const app = mount(App, {
  target: document.getElementById("app")!,
});

export default app;
