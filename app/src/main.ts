import "./app.css";
import "./shell.css";
import { mount } from "svelte";
import App from "./App.svelte";
import { deleteSavedKey } from "./lib/assistant/keyStore.ts";
import { initUi } from "./lib/state.svelte.ts";

initUi();
deleteSavedKey();
mount(App, { target: document.getElementById("app")! });
