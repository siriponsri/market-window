<script lang="ts">
  import { i18n, setLang, t } from "../lib/i18n.svelte";
</script>

<div class="lang-toggle" role="group" aria-label={t("lang.group")}>
  <button type="button" lang="th" aria-pressed={i18n.lang === "th"} onclick={() => setLang("th")}>ไทย</button>
  <button type="button" lang="en" aria-pressed={i18n.lang === "en"} onclick={() => setLang("en")}>EN</button>
</div>
