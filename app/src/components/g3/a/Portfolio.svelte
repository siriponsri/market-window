<script lang="ts">
  import SourceCell from "../SourceCell.svelte";
  import PageHeader from "../../PageHeader.svelte";
  import PaperLinks from "../../papers/PaperLinks.svelte";
  import Documents from "../../Documents.svelte";
  import { tr } from "../../../lib/state.svelte.ts";
  import type { ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "./ModuleHost.svelte";

  let { model, lang, onaction }: ViewProps = $props();

  // Strings live beside the view so the shell dictionary stays small. Source text (original CSV
  // lines, drug names) is shown as received and never translated.
  const S = {
    en: {
      title: "Portfolio import",
      lede: "Bring a candidate list from a local CSV file. Each row is matched to the released roster by stable ID first, then by an exact normalized name that is unique. Anything uncertain waits for your decision.",
      local: "Stays on this computer",
      localNote: "Imports are kept in local storage. They are not sent over the network, added to the public pack or shared.",
      importTitle: "Import a CSV file",
      importMeta: "UTF-8, first line is the header",
      importAction: "Import a portfolio file",
      fileLabel: "CSV file",
      pasteSummary: "Paste CSV text instead",
      pasteLabel: "CSV text",
      importButton: "Import and preview",
      formatTitle: "Expected columns",
      formatBody: "drug_id (optional stable ID), ingredient, brand, form, route, strength, note. One candidate per row. Quoted commas and Thai text are kept as written.",
      encodingError: "This file is not valid UTF-8. Save it as UTF-8 and try again.",
      sizeError: "This file is larger than 1 MiB. Split it and import the parts.",
      emptyError: "There is no CSV text to import.",
      previewTitle: "Preview",
      previewMeta: "{n} rows in import order",
      empty: "Nothing has been imported yet. A preview appears here with every original row number.",
      colRow: "Row",
      colOriginal: "Original text",
      colStatus: "State",
      colMatch: "Match and reason",
      colAction: "Decision",
      rowNo: "Line {n}",
      summaryLabel: "Counts by state",
      known: "Known",
      duplicate: "Duplicate",
      ambiguous: "Ambiguous",
      unmatched: "Unmatched",
      parse_error: "Parse error",
      rejected: "Rejected",
      confirmed: "Confirmed",
      pending: "Needs your decision",
      matchedTo: "Matched to",
      openDossier: "Open dossier",
      candidatesLegend: "Choose the drug this row means",
      confirmMatch: "Confirm match",
      rejectRow: "Reject row",
      reopenRow: "Reopen row",
      correctLabel: "Correct the text for line {n}",
      correctButton: "Check again",
      correctHint: "Edit the identity text. The original line stays on record.",
      removeImport: "Remove this import",
      removeSure: "Remove all rows of this import from this computer? This cannot be undone.",
      removeConfirm: "Yes, remove",
      cancel: "Cancel",
      selectFirst: "Select one drug before confirming.",
      editionTitle: "Edition and sources",
      edition: "Edition",
      asOf: "As of",
      sourceHead: "Source",
      locatorHead: "Locator",
      noSources: "No source is listed for this view.",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of this view is available for this edition.",
      noReader: "The local reader for portfolios is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "The portfolio could not be read.",
      loading: "Loading the portfolio",
      synthetic: "Synthetic example rows",
      reasons: {
        stable_id: "Matched on the stable ID in the file.",
        normalized_identity: "Matched on one exact normalized name that belongs to a single drug.",
        duplicate_of_row: "Same identity as an earlier row. Counted once.",
        ambiguous_brand: "This brand name belongs to more than one drug.",
        conflicting_presentation: "The form, route or strength conflicts with the roster presentation.",
        no_match: "No roster entry has this identity.",
        parse_error: "The line could not be read as one CSV record.",
      } as Record<string, string>,
      duplicateOf: "Duplicate of line {n}",
    },
    th: {
      title: "นำเข้าพอร์ตโฟลิโอ",
      lede: "นำเข้ารายการผลิตภัณฑ์จากไฟล์ CSV ในเครื่อง แต่ละแถวจะจับคู่กับรายชื่อที่เผย⁠แพร่ โดยใช้รหัสประจำตัวก่อน แล้วจึงใช้ชื่อที่ปรับรูปแล้วซึ่งตรงทุกตัวอักษรและไม่ซ้ำ รายการที่ไม่แน่ใจจะรอการตัดสินใจจากคุณ",
      local: "อยู่ในเครื่องนี้เท่านั้น",
      localNote: "ข้อมูลนำเข้าเก็บไว้ในที่เก็บข้อมูลของเครื่อง ไม่ส่งออกผ่านเครือข่าย ไม่รวมในชุดข้อมูลสาธารณะ และไม่แบ่งปัน",
      importTitle: "นำเข้าไฟล์ CSV",
      importMeta: "UTF-8 บรรทัดแรกเป็นหัวคอลัมน์",
      importAction: "นำเข้าไฟล์พอร์ตโฟลิโอ",
      fileLabel: "ไฟล์ CSV",
      pasteSummary: "วางข้อความ CSV แทน",
      pasteLabel: "ข้อความ CSV",
      importButton: "นำเข้าและดูตัวอย่าง",
      formatTitle: "คอลัมน์ที่คาดไว้",
      formatBody: "drug_id (รหัสประจำตัว ไม่บังคับ), ingredient, brand, form, route, strength, note หนึ่งแถวต่อหนึ่งผลิตภัณฑ์ เครื่องหมายจุลภาคในเครื่องหมายคำพูดและข้อความภาษาไทยจะคงตามที่เขียน",
      encodingError: "ไฟล์นี้ไม่ใช่ UTF-8 ที่ถูกต้อง โปรดบันทึกเป็น UTF-8 แล้วลองใหม่",
      sizeError: "ไฟล์นี้ใหญ่กว่า 1 MiB โปรดแยกไฟล์แล้วนำเข้าทีละส่วน",
      emptyError: "ไม่มีข้อความ CSV ให้นำเข้า",
      previewTitle: "ตัวอย่างก่อนยืนยัน",
      previewMeta: "{n} แถว เรียงตามลำดับที่นำเข้า",
      empty: "ยังไม่ได้นำเข้าข้อมูล ตัวอย่างจะแสดงที่นี่พร้อมเลขแถวเดิมทุกแถว",
      colRow: "แถว",
      colOriginal: "ข้อความเดิม",
      colStatus: "สถานะ",
      colMatch: "ผลจับคู่และเหตุผล",
      colAction: "การตัดสินใจ",
      rowNo: "บรรทัด {n}",
      summaryLabel: "จำนวนแยกตามสถานะ",
      known: "รู้จัก",
      duplicate: "ซ้ำ",
      ambiguous: "กำกวม",
      unmatched: "ไม่พบคู่",
      parse_error: "อ่านไม่ได้",
      rejected: "ปฏิเสธแล้ว",
      confirmed: "ยืนยันแล้ว",
      pending: "รอการตัดสินใจของคุณ",
      matchedTo: "จับคู่กับ",
      openDossier: "เปิดแฟ้มข้อมูลยา",
      candidatesLegend: "เลือกยาที่แถวนี้หมายถึง",
      confirmMatch: "ยืนยันการจับคู่",
      rejectRow: "ปฏิเสธแถวนี้",
      reopenRow: "เปิดแถวนี้อีกครั้ง",
      correctLabel: "แก้ข้อความของบรรทัด {n}",
      correctButton: "ตรวจอีกครั้ง",
      correctHint: "แก้ข้อความระบุตัวตน บรรทัดเดิมยังคงอยู่ในบันทึก",
      removeImport: "ลบการนำเข้านี้",
      removeSure: "ลบทุกแถวของการนำเข้านี้ออกจากเครื่องนี้หรือไม่ ย้อนกลับไม่ได้",
      removeConfirm: "ใช่ ลบเลย",
      cancel: "ยกเลิก",
      selectFirst: "เลือกยาหนึ่งรายการก่อนยืนยัน",
      editionTitle: "รุ่นข้อมูลและแหล่งที่มา",
      edition: "รุ่น",
      asOf: "ข้อมูล ณ วันที่",
      sourceHead: "แหล่งที่มา",
      locatorHead: "ตำแหน่งอ้างอิง",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "มุมมองนี้พร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านพอร์ตโฟลิโอในเครื่อง จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านพอร์ตโฟลิโอได้",
      loading: "กำลังโหลดพอร์ตโฟลิโอ",
      synthetic: "แถวตัวอย่างสมมติ",
      reasons: {
        stable_id: "จับคู่จากรหัสประจำตัวในไฟล์",
        normalized_identity: "จับคู่จากชื่อที่ปรับรูปแล้วซึ่งตรงทุกตัวอักษรและเป็นของยาเพียงรายการเดียว",
        duplicate_of_row: "ตัวตนเดียวกับแถวก่อนหน้า นับเพียงครั้งเดียว",
        ambiguous_brand: "ชื่อการค้านี้เป็นของยามากกว่าหนึ่งรายการ",
        conflicting_presentation: "รูปแบบยา ทางให้ยา หรือความแรงขัดกับรายการในรายชื่อ",
        no_match: "ไม่มีรายการในรายชื่อที่มีตัวตนนี้",
        parse_error: "อ่านบรรทัดนี้เป็นระเบียน CSV หนึ่งรายการไม่ได้",
      } as Record<string, string>,
      duplicateOf: "ซ้ำกับบรรทัด {n}",
    },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

  type Status = "known" | "duplicate" | "ambiguous" | "unmatched" | "parse_error";
  interface Candidate { drugId: string; name: string }
  interface Row {
    id: string;
    importId: string;
    line: number;
    original: string;
    status: Status;
    reasonCode: string;
    reasonText: string;
    drugId: string;
    name: string;
    duplicateOf: number | null;
    candidates: Candidate[];
    resolution: "confirmed" | "rejected" | "";
  }

  // Projection only: the reader decides every state. These helpers read named fields from the
  // projected row and compute nothing.
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const STATUSES: Status[] = ["known", "duplicate", "ambiguous", "unmatched", "parse_error"];
  function toRow(r: ProjectedRow): Row {
    const status = STATUSES.includes(r.status as Status) ? (r.status as Status) : "unmatched";
    const cands = Array.isArray(r.candidates) ? r.candidates : [];
    return {
      id: r.id,
      importId: str(r.importId),
      line: typeof r.line === "number" ? r.line : typeof r.rowNumber === "number" ? r.rowNumber : 0,
      original: str(r.original),
      status,
      reasonCode: str(r.reasonCode),
      reasonText: str(r.reason),
      drugId: str(r.drugId),
      name: str(r.displayName) || str(r.name),
      duplicateOf: typeof r.duplicateOf === "number" ? r.duplicateOf : null,
      candidates: cands.map((c: unknown) => {
        const o = (c ?? {}) as Record<string, unknown>;
        return { drugId: str(o.drugId), name: str(o.displayName) || str(o.name) || str(o.drugId) };
      }),
      resolution: r.resolution === "confirmed" || r.resolution === "rejected" ? r.resolution : "",
    };
  }

  const view = $derived(model.status === "ready" ? model.view : null);
  const rows = $derived(view ? view.rows.map(toRow) : []);
  const importId = $derived(rows[0]?.importId || "local-import");
  const counts = $derived(
    STATUSES.map((s) => ({ s, n: rows.filter((r) => r.status === s).length })).filter((c) => c.n > 0),
  );

  const statusIcon: Record<Status, string> = { known: "i-check", duplicate: "i-model", ambiguous: "i-warn", unmatched: "i-close", parse_error: "i-close" };
  const label = (s: Status) => t[s];

  let fileError = $state("");
  let actionError = $state("");
  let busy = $state(false);
  let pasted = $state("");
  let chosen = $state<Record<string, string>>({});
  let corrections = $state<Record<string, string>>({});
  let askRemove = $state(false);
  let removeBtn: HTMLButtonElement | undefined = $state();
  let cancelBtn: HTMLButtonElement | undefined = $state();

  async function run(action: Parameters<typeof onaction>[0]) {
    busy = true;
    actionError = "";
    try {
      const result = await onaction(action);
      if (!result.ok) actionError = result.errors.map((e) => (e.rowId ? `${e.rowId}: ${e.message}` : e.message)).join(" ");
      return result.ok;
    } catch (error) {
      actionError = error instanceof Error ? error.message : String(error);
      return false;
    } finally {
      busy = false;
    }
  }

  async function sendCsv(csv: string) {
    if (csv.trim() === "") {
      fileError = t.emptyError;
      return;
    }
    fileError = "";
    await run({ action: "import", module: "portfolio", payload: { id: importId === "local-import" ? `import-${rows.length ? "next" : "1"}` : importId, csv } });
  }

  async function onFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 1048576) {
      fileError = t.sizeError;
      return;
    }
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      await sendCsv(text.replace(/^﻿/, ""));
    } catch {
      fileError = t.encodingError;
    } finally {
      input.value = "";
    }
  }

  const confirmRow = (row: Row) =>
    chosen[row.id] && run({ action: "confirm", module: "portfolio", payload: { importId: row.importId, rowId: row.id, drugId: chosen[row.id], resolution: "confirmed" } });
  const rejectRow = (row: Row) =>
    run({ action: "confirm", module: "portfolio", payload: { importId: row.importId, rowId: row.id, resolution: "rejected" } });
  const reopenRow = (row: Row) =>
    run({ action: "confirm", module: "portfolio", payload: { importId: row.importId, rowId: row.id, resolution: "reopen" } });
  const recheck = (row: Row) =>
    run({ action: "confirm", module: "portfolio", payload: { importId: row.importId, rowId: row.id, correctedText: corrections[row.id] ?? row.original } });
  async function removeAll() {
    const ok = await run({ action: "remove", module: "portfolio", payload: { importId } });
    if (ok) askRemove = false;
  }

  $effect(() => {
    if (askRemove) cancelBtn?.focus();
  });
  function closeRemove() {
    askRemove = false;
    queueMicrotask(() => removeBtn?.focus());
  }

  const reasonOf = (r: Row) => t.reasons[r.reasonCode] ?? r.reasonText;
  const href = (id: string) => `#/drug/${encodeURIComponent(id)}`;
  $effect(() => {
    document.title = `${t.title} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });
</script>

<PageHeader title={t.title}>{#snippet pretitle()}<p>{tr("railWorkspace")}</p>{/snippet}</PageHeader>
<p class="lede mt">{t.lede}</p>
<p class="chips">
  <span class="chip chip-navy"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg>{t.local}</span>
  {#if view?.rows.some((r) => r.synthetic)}<span class="chip">{t.synthetic}</span>{/if}
</p>
<p class="local-note mt">{t.localNote}</p>
<Documents items={[{ kind: "portfolio", subject: "12" }, { kind: "portfolio", subject: "24" }]} />
<PaperLinks kinds={["portfolio"]} />

{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="portfolio-unavailable">
    <p>{model.reason === "no-reader" ? t.noReader : `${t.failed} ${model.message}`}</p>
  </div>
{:else}
  {#if view && view.status !== "available"}
    <p class="notice" role="status" data-testid="portfolio-status">
      <svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
      {view.status === "unavailable" ? t.statusUnavailable : view.status === "incompatible" ? t.statusIncompatible : t.statusPartial}
    </p>
  {/if}

  {#if !view || view.status === "available" || view.status === "partial"}
    <div class="g3-grid">
      <section class="panel import-panel" aria-labelledby="imp-h">
        <div class="panel-head"><h2 id="imp-h">{t.importTitle}</h2></div>
        <div class="panel-body form">
          <div class="import-entry">
            <input id="pf-file" class="file-input" type="file" accept=".csv,text/csv" disabled={busy} onchange={onFile} />
            <label for="pf-file" class="btn import-action" class:is-disabled={busy} aria-disabled={busy ? "true" : undefined}>{t.importAction}</label>
          </div>
          {#if fileError}<p class="field-msg" role="alert"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{fileError}</p>{/if}
          <details class="more paste">
            <summary>{t.pasteSummary}</summary>
            <div class="paste-body">
              <label for="pf-paste">{t.pasteLabel}</label>
              <textarea id="pf-paste" rows="5" spellcheck="false" bind:value={pasted}></textarea>
              <button type="button" class="btn btn-2 import-submit" disabled={busy} onclick={() => sendCsv(pasted)}>{t.importButton}</button>
            </div>
          </details>
          <details class="more format">
            <summary>{t.formatTitle}</summary>
            <div class="format-body">
              <p>{t.importMeta}</p>
              <p>{t.formatBody}</p>
            </div>
          </details>
        </div>
      </section>

      <section class="panel preview-panel" aria-labelledby="pv-h">
        <div class="panel-head">
          <h2 id="pv-h">{t.previewTitle}</h2>
          {#if rows.length}<span class="panel-meta">{fill(t.previewMeta, { n: rows.length })}</span>{/if}
        </div>
        {#if actionError}<p class="field-msg pad" role="alert" data-testid="portfolio-error"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{actionError}</p>{/if}
        {#if rows.length === 0}
          <p class="empty" data-testid="portfolio-empty">{t.empty}</p>
        {:else}
          <ul class="counts" aria-label={t.summaryLabel}>
            {#each counts as c (c.s)}
              <li class="tag st-{c.s}"><svg class="icon" aria-hidden="true"><use href="#{statusIcon[c.s]}" /></svg>{label(c.s)} <b>{c.n}</b></li>
            {/each}
          </ul>
          <div class="twrap">
            <table class="rows" data-testid="portfolio-table">
              <caption class="sr-only">{t.previewTitle}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.colRow}</th>
                  <th scope="col">{t.colOriginal}</th>
                  <th scope="col">{t.colStatus}</th>
                  <th scope="col">{t.colMatch}</th>
                  <th scope="col">{t.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {#each rows as row (row.id)}
                  <tr data-testid="portfolio-row" data-status={row.status} data-line={row.line}>
                    <td data-label={t.colRow} class="c-num">{row.line}</td>
                    <td data-label={t.colOriginal}><code class="orig">{row.original || "-"}</code></td>
                    <td data-label={t.colStatus}>
                      <span class="tag st-{row.status}"><svg class="icon" aria-hidden="true"><use href="#{statusIcon[row.status]}" /></svg>{label(row.status)}</span>
                      {#if row.resolution}<span class="tag st-res">{row.resolution === "rejected" ? t.rejected : t.confirmed}</span>{/if}
                    </td>
                    <td data-label={t.colMatch}>
                      {#if row.drugId && row.status !== "ambiguous"}
                        <p>{t.matchedTo} <a lang="en" href={href(row.drugId)}>{row.name || row.drugId}</a></p>
                      {/if}
                      <p class="small">{reasonOf(row)}{#if row.status === "duplicate" && row.duplicateOf}{" "}{fill(t.duplicateOf, { n: row.duplicateOf })}{/if}</p>
                    </td>
                    <td data-label={t.colAction}>
                      {#if row.status === "ambiguous" && row.resolution !== "rejected"}
                        <fieldset class="decide">
                          <legend>{t.candidatesLegend}</legend>
                          {#each row.candidates as c (c.drugId)}
                            <label><input type="radio" name="cand-{row.id}" value={c.drugId} bind:group={chosen[row.id]} /><span lang="en">{c.name}</span></label>
                          {/each}
                        </fieldset>
                        <div class="acts">
                          <button type="button" class="btn btn-sm" disabled={busy || !chosen[row.id]} onclick={() => confirmRow(row)}>{t.confirmMatch}</button>
                          <button type="button" class="btn btn-2 btn-sm" disabled={busy} onclick={() => rejectRow(row)}>{t.rejectRow}</button>
                        </div>
                        {#if !chosen[row.id]}<p class="small">{t.selectFirst}</p>{/if}
                      {:else if row.status === "unmatched" || row.status === "parse_error" || row.resolution === "rejected"}
                        <div class="correct">
                          <label for="fix-{row.id}">{fill(t.correctLabel, { n: row.line })}</label>
                          <input id="fix-{row.id}" type="text" value={corrections[row.id] ?? row.original} oninput={(e) => (corrections[row.id] = e.currentTarget.value)} />
                          <p class="small">{t.correctHint}</p>
                          <div class="acts">
                            <button type="button" class="btn btn-2 btn-sm" disabled={busy} onclick={() => recheck(row)}>{t.correctButton}</button>
                            {#if row.resolution === "rejected"}<button type="button" class="btn btn-2 btn-sm" disabled={busy} onclick={() => reopenRow(row)}>{t.reopenRow}</button>{/if}
                          </div>
                        </div>
                      {:else}
                        <span class="small">{row.resolution === "confirmed" ? t.confirmed : "-"}</span>
                      {/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>

          <div class="remove">
            {#if askRemove}
              <div role="alertdialog" aria-labelledby="rm-h" class="confirm">
                <p id="rm-h">{t.removeSure}</p>
                <div class="acts">
                  <button type="button" class="btn btn-sm" disabled={busy} onclick={removeAll}>{t.removeConfirm}</button>
                  <button type="button" class="btn btn-2 btn-sm" bind:this={cancelBtn} onclick={closeRemove} onkeydown={(e) => e.key === "Escape" && closeRemove()}>{t.cancel}</button>
                </div>
              </div>
            {:else}
              <button type="button" class="btn btn-2 btn-sm" bind:this={removeBtn} onclick={() => (askRemove = true)}>{t.removeImport}</button>
            {/if}
          </div>
        {/if}
      </section>
    </div>

    {#if view}
      <details class="more edition mt">
        <summary>{t.editionTitle}</summary>
        <p class="small">{t.edition}: <code>{view.edition.id}</code>. {t.asOf}: <code>{view.edition.asOf}</code></p>
        {#if view.sources.length === 0}
          <p class="small">{t.noSources}</p>
        {:else}
          <div class="twrap">
            <table>
              <thead><tr><th scope="col">{t.sourceHead}</th><th scope="col">{t.locatorHead}</th><th scope="col">SHA-256</th></tr></thead>
              <tbody>
                {#each view.sources as s (s.sourceId + s.locator)}
                  <tr><td><SourceCell source={s} /></td><td lang="en">{s.locator}</td><td class="hash">{s.sha256}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </details>
    {/if}
  {/if}
{/if}

<style>
  .twrap { overflow-x: auto; }
  .g3-grid { display: grid; grid-template-columns: minmax(0, 340px) minmax(0, 1fr); gap: var(--s5); margin-top: var(--s5); align-items: start; }
  .local-note { max-width: 72ch; font-size: var(--t-md); color: var(--ink-2); }
  .form { display: grid; gap: var(--s3); }
  .import-entry { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
  .file-input { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
  .import-action { display: inline-flex; align-items: center; justify-content: center; width: 100%; min-height: 44px; padding: 8px var(--s4); font-size: var(--t-md); font-weight: 700; line-height: 1.3; text-align: center; cursor: pointer; text-decoration: none; }
  .import-action.is-disabled { opacity: .6; cursor: not-allowed; pointer-events: none; }
  .file-input:focus-visible + .import-action { outline: 2px solid var(--link); outline-offset: 2px; }
  .form summary { padding: var(--s2) 0; font-size: var(--t-md); font-weight: 600; line-height: 1.4; color: var(--link); cursor: pointer; }
  .form summary:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .paste-body { display: grid; gap: var(--s2); padding: var(--s2) 0 var(--s1); }
  .paste-body label { font-size: var(--t-md); font-weight: 700; color: var(--head); }
  textarea { width: 100%; margin: 0; padding: 8px 10px; border: 1.5px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); font: 400 var(--t-md)/1.5 ui-monospace, "Cascadia Mono", Consolas, monospace; resize: vertical; }
  .import-submit { justify-self: start; min-height: 44px; padding: 8px var(--s4); font-size: var(--t-md); font-weight: 700; line-height: 1.3; }
  .format-body { display: grid; gap: var(--s2); padding: var(--s2) 0 var(--s1); max-width: 62ch; font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); }
  .format-body p { margin: 0; }
  .notice { margin-top: var(--s4); display: flex; gap: var(--s2); align-items: flex-start; padding: 8px 12px; border: 1px solid var(--amber-line); background: var(--amber-bg); color: var(--amber); border-radius: var(--r-control); font-weight: 700; font-size: var(--t-md); max-width: 80ch; }
  .pad { padding: var(--s3) var(--s4) 0; }
  .field-msg, .empty { font-size: var(--t-md); }
  .panel-meta { font-size: var(--t-md); }
  .small { font-size: var(--t-md); }
  .chip { font-size: var(--t-md); }
  .tag { font-size: var(--t-md); }
  .btn-sm { min-height: 40px; padding: 8px 12px; font-size: var(--t-md); line-height: 1.3; }
  .counts { display: flex; flex-wrap: wrap; gap: var(--s2); padding: var(--s3) var(--s4); border-bottom: 1px solid var(--line); }
  .st-known { background: var(--green-bg); color: var(--green); }
  .st-duplicate { background: var(--neutral-bg); color: var(--ink); }
  .st-ambiguous { background: var(--amber-bg); color: var(--amber); box-shadow: inset 0 0 0 1px var(--amber-line); }
  .st-unmatched, .st-parse_error { background: var(--red-bg); color: var(--red); }
  .st-res { background: var(--select); color: var(--head); margin-left: var(--s1); }
  td p + p { margin-top: 2px; }
  .orig { display: block; background: var(--surface-2); border: 1px solid var(--line); border-radius: var(--r-control); padding: 4px 8px; font: 400 var(--t-md)/1.5 ui-monospace, "Cascadia Mono", Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; max-width: 36ch; }
  .rows td { min-width: 0; }
  .rows .tag { white-space: nowrap; }
  .rows td:nth-child(3) { min-width: 118px; }
  .acts { display: flex; flex-wrap: wrap; gap: var(--s2); margin-top: var(--s2); }
  .correct { display: grid; gap: 4px; max-width: 34ch; }
  .correct label { font-size: var(--t-md); font-weight: 600; color: var(--ink-2); }
  .correct input { width: 100%; }
  .remove { padding: var(--s3) var(--s4); border-top: 1px solid var(--line); }
  .confirm { display: grid; gap: var(--s2); max-width: 62ch; }
  .edition code { font-size: var(--t-xs); }
  fieldset.decide label { align-items: flex-start; min-height: 32px; }

  @media (max-width: 1180px) { .g3-grid { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 640px) {
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows td { border: 0; padding: 4px var(--s4); }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-md); font-weight: 700; color: var(--muted); }
    .rows td.c-num { text-align: left; }
    .orig { max-width: none; }
    .correct { max-width: none; }
  }
</style>
