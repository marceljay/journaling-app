import { mount } from "svelte";
import "@fontsource/ibm-plex-mono/400.css";
import "./src/app.css";
import Harness from "./_sparkline-harness.svelte";

mount(Harness, { target: document.getElementById("app")! });
