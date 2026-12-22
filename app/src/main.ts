import "./app.css";
import "./shell.css";
import { mount } from "svelte";
import App from "./App.svelte";
import { initUi } from "./lib/state.svelte.ts";

initUi();
mount(App, { target: document.getElementById("app")! });
