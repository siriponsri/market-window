<script lang="ts">
  import { DOCUMENTS_SITE, documentIndex, fileFor, type DocFile, type DocKind, type DocLang } from "../lib/documents.ts";
  import { isDesktop } from "../lib/backend.ts";
  import { tr, ui } from "../lib/state.svelte.ts";
  import ExtLink from "./ExtLink.svelte";

  let { items }: { items: { kind: DocKind; subject: string }[] } = $props();
  const NAMES = { dossier: "docDossier", fto: "docFto", portfolio: "docPortfolio" } as const;
  const desktop = isDesktop();

  let index = $state.raw<Awaited<ReturnType<typeof documentIndex>>>(null);
  void documentIndex().then((value) => (index = value));

  const order = $derived<DocLang[]>(ui.lang === "th" ? ["th", "en"] : ["en", "th"]);
  const rows = $derived(!index ? [] : items.flatMap((item) => {
    const files = order.flatMap((lang) => {
      const file = fileFor(index!, item.kind, item.subject, lang);
      return file ? [{ lang, file }] : [];
    });
    return files.length ? [{ ...item, files }] : [];
  }));
  const size = (file: DocFile) => (file.bytes < 1e6 ? `${Math.ceil(file.bytes / 1e3)} KB` : `${(file.bytes / 1e6).toFixed(1)} MB`);
  const title = (item: { kind: DocKind; subject: string }) => tr(NAMES[item.kind], { months: item.subject });
</script>

{#if desktop}
  <p class="small docs"><ExtLink href={DOCUMENTS_SITE}>{tr("docOnSite")}</ExtLink></p>
{:else if rows.length}
  <section class="docs" aria-label={tr("docTitle")} data-testid="documents">
    {#each rows as row (row.kind + row.subject)}
      <p>
        <b>{title(row)}</b>
        {#each row.files as { lang, file } (lang)}
          <a href={file.href} download aria-label={tr("docAria", { what: title(row), lang: tr(lang === "th" ? "docThai" : "docEnglish"), size: size(file) })}>{tr(lang === "th" ? "docThai" : "docEnglish")} ({size(file)})</a>
        {/each}
      </p>
    {/each}
  </section>
{/if}

<style>
  .docs { display: flex; flex-wrap: wrap; gap: var(--s2) var(--s5, var(--s4)); margin: var(--s2) 0 var(--s4); font-size: var(--t-sm); }
  .docs p { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s3); margin: 0; }
  .docs a { display: inline-flex; align-items: center; min-height: 24px; }
  @media (max-width: 600px) { .docs b { flex-basis: 100%; } }
  @media print { .docs { display: none; } }
</style>
