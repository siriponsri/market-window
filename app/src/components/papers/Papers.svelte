<script lang="ts">
 import { onMount } from "svelte";
 import type { Backend, SearchHit } from "../../lib/backend.ts";
 import type { PaperKind } from "../../lib/state.svelte.ts";
 import { papersHash, ui } from "../../lib/state.svelte.ts";
 import type { PackSummary } from "../../lib/view.ts";
 import type { ModuleView, ModuleId } from "../../lib/g3/index.ts";
 import { defaultModuleTerritory } from "../../lib/g3/a/registry.ts";
 import { papers } from "../../lib/strings/papers.ts";
 import { changeLetterRoute, type LetterRoute } from "../../lib/papers/model.ts";
 import FtoPaper from "./FtoPaper.svelte";
 import LetterPaper from "./LetterPaper.svelte";
 import ProposalPaper from "./ProposalPaper.svelte";
 import PortfolioPaper from "./PortfolioPaper.svelte";
 let { backend, summary, kind, id }: { backend: Backend; summary: PackSummary; kind: PaperKind | ""; id: string } = $props();
 let form = $state<Record<string, any>>({});
 let query = $state(""); let hits = $state<SearchHit[]>([]); let chosen = $state<PaperKind>("fto");
 let view = $state<ModuleView | null>(null); let scout = $state<ModuleView | null>(null); let error = $state(false);
 const t = $derived(papers[ui.lang]);
 const ready = $derived(kind === "portfolio" || (!!kind && !!id));
 const key = $derived(`market-window:papers:1:${kind}:${id}`);
 const kinds: PaperKind[] = ["fto", "letter", "proposal", "portfolio"];
 const initial = () => ({ route: "dip", enclosures: [], alternatives: [], date: new Date().toISOString().slice(0, 10), request: ui.lang === "th" ? "โปรดพิจารณาข้อมูลที่แนบและแจ้งข้อมูลเพิ่มเติมที่จำเป็นสำหรับคำขอนี้" : "Please review the enclosed records and advise on the information needed for this request." });
 let loadedKey = ""; let sequence = 0;
 $effect(() => { const current = key; if (current !== loadedKey) { loadedKey = current; try { form = { ...initial(), ...JSON.parse(localStorage.getItem(current) || "{}") }; } catch { form = initial(); } } });
 $effect(() => { if (loadedKey === key && ready) { try { localStorage.setItem(key, JSON.stringify(form)); } catch {} } });
 $effect(() => { const active = ready; const k = kind; const drug = id; if (!active) { view = null; return; } const mine = ++sequence; view = null; scout = null; error = false;
  const module: ModuleId = k === "proposal" ? "studio" : k === "portfolio" ? "portfolio" : "fto";
  const read = (m: ModuleId) => backend.g3.readModule({ module: m, drugId: m === "portfolio" || m === "scout" ? undefined : drug, territory: defaultModuleTerritory(m), release: summary.release_id, cutoff: summary.cutoff, horizon: 24 });
  Promise.all([read(module), ...(k === "portfolio" ? [read("scout")] : [])]).then(([v,s]) => { if (mine === sequence) { view = v; scout = s ?? null; } }).catch(() => { if (mine === sequence) error = true; });
 });
 onMount(() => { document.documentElement.classList.add("papers-open"); return () => document.documentElement.classList.remove("papers-open"); });
 async function search() { try { hits = (await backend.search(query)).hits; } catch { hits = []; } }
 function clear() { form = initial(); try { localStorage.removeItem(key); } catch {} }
 function requestFor(route: LetterRoute) {
  const en = { dip: "Please review the enclosed records and advise on the information needed for this request.", fda: "Please review the enclosed records and advise on the applicable regulatory information.", counsel: "Please review the enclosed records and advise on the questions and remaining gaps." };
  const th = { dip: "โปรดพิจารณาข้อมูลที่แนบและแจ้งข้อมูลเพิ่มเติมที่จำเป็นสำหรับคำขอนี้", fda: "โปรดพิจารณาข้อมูลที่แนบและแจ้งข้อมูลด้านกำกับดูแลที่เกี่ยวข้อง", counsel: "โปรดพิจารณาข้อมูลที่แนบและให้คำแนะนำเกี่ยวกับประเด็นและข้อมูลที่ยังขาด" };
  return (ui.lang === "th" ? th : en)[route];
 }
 function setRoute(route: LetterRoute) { form = { ...changeLetterRoute({ ...form, route: form.route || "dip", enclosures: form.enclosures || [] }, route), request: requestFor(route) }; }
 const rowItems = $derived(view ? [...view.rows.map(r => ({ id: "row:" + r.id, label: String(r.feature ?? r.id), route: r.recipientRoute })), ...view.sources.map(s => ({ id: "source:" + s.sourceId + ":" + s.locator, label: s.sourceId + ": " + s.locator, route: (s as any).recipientRoute }))].filter(x => x.route === form.route) : []);
 function toggle(field: string, value: string, checked: boolean) { const list: string[] = form[field] || []; form[field] = checked ? [...list.filter(x => x !== value), value] : list.filter(x => x !== value); }
 const labels = $derived(kind === "fto" ? ["decision", "role"] : kind === "letter" ? ["company", "sender", "position", "addressee", "subject", "request", "date"] : ["funding", "owner", "assumptions", "milestones", "stop", "approval"]);
</script>
<div class="paper-page"><h1>{t.title}</h1>
{#if !ready}
 <h2>{t.choose}</h2><ul class="choices">{#each kinds as item}<li><a href={papersHash(item)}>{t[item]}</a><p>{item === 'fto' ? t.needsFto : item === 'letter' ? t.needsLetter : item === 'proposal' ? t.needsProposal : t.needsPortfolio}</p></li>{/each}</ul>
 <label for="kind">{t.selectKind}</label><select id="kind" bind:value={chosen}>{#each kinds.filter(x => x !== 'portfolio') as item}<option value={item}>{t[item]}</option>{/each}</select>
 <form onsubmit={(e) => { e.preventDefault(); void search(); }}><label for="drug-search">{t.search}</label><input id="drug-search" bind:value={query} /><button class="btn" type="submit">{t.search}</button></form>
 <ul>{#each hits as hit}<li><a href={papersHash(kind && kind !== 'portfolio' ? kind : chosen, hit.drug_id)}>{hit.display_name}</a></li>{/each}</ul>
{:else if error}<p role="alert">{t.failed}</p>
{:else if !view}<p role="status">{t.loading}</p>
{:else}
 <h2>{t[kind as PaperKind]}</h2><div class="layout"><div class="form" data-testid="paper-form">
 {#if kind === 'letter'}<label for="route">{t.route}</label><select id="route" value={form.route || 'dip'} onchange={(e) => setRoute(e.currentTarget.value as LetterRoute)}>{#each ['dip','fda','counsel'] as route}<option value={route}>{t[route as 'dip'|'fda'|'counsel']}</option>{/each}</select>{/if}
 {#if kind === 'proposal' && view.rows.length}<label for="main">{t.scenario}</label><select id="main" value={form.main || ''} onchange={(e) => { form.main = e.currentTarget.value; form.funding = String(view?.rows.find(r => r.id === form.main)?.investment ?? ''); }}><option value="">{t.chooseScenario}</option>{#each view.rows as row}<option value={row.id}>{row.id}{row.synthetic === true ? ' (' + t.fictional + ')' : ''}</option>{/each}</select><fieldset><legend>{t.alternatives}</legend>{#each view.rows.filter(r => r.id !== form.main) as row}<label><input type="checkbox" checked={(form.alternatives || []).includes(row.id)} onchange={(e) => toggle('alternatives', row.id, e.currentTarget.checked)} /> {row.id}</label>{/each}</fieldset>{/if}
 {#if kind === 'portfolio' && view.rows.length}<label for="batch">{t.batch}</label><select id="batch" bind:value={form.batch}>{#each [...new Set(view.rows.map(r => String(r.importId)))] as batch}<option value={batch}>{batch}</option>{/each}</select>{/if}
 {#if kind !== 'portfolio'}{#each labels as field}<label for={'field-' + field}>{t[field as keyof typeof t]}</label>{#if ['request','assumptions','milestones','stop','approval'].includes(field)}<textarea id={'field-' + field} bind:value={form[field]}></textarea>{:else}<input id={'field-' + field} type={field === 'date' ? 'date' : 'text'} bind:value={form[field]} />{/if}{/each}{/if}
 {#if kind === 'letter'}<fieldset><legend>{t.enclosures}</legend>{#each rowItems as item}<label><input type="checkbox" checked={(form.enclosures || []).includes(item.id)} onchange={(e) => toggle('enclosures',item.id,e.currentTarget.checked)} /> {item.label}</label>{:else}<p>{t.noRows}</p>{/each}</fieldset>{/if}
 <button type="button" class="btn btn-2" onclick={clear}>{t.clear}</button><button type="button" class="btn" onclick={() => window.print()}>{t.print}</button></div>
 <div class="paper" data-testid="paper-preview"><header><h1>{t[kind as PaperKind]}</h1><p>{t.edition}: {view.edition.id}, {view.edition.asOf}</p><p>{t.draft}</p></header>
 {#if kind === 'fto'}<FtoPaper {view} {form} {t} {id} />{:else if kind === 'letter'}<LetterPaper {view} {form} {t} />{:else if kind === 'proposal'}<ProposalPaper {view} {form} {t} {id} />{:else if kind === 'portfolio' && scout}<PortfolioPaper {view} {scout} {form} {t} />{/if}</div></div>
{/if}</div>
<style>
 .paper-page { padding: var(--s5); min-width: 0; } .choices { display: grid; gap: var(--s3); margin: var(--s4) 0; } .choices a { font-weight: 700; } .layout { display: grid; grid-template-columns: minmax(250px, 1fr) minmax(0, 2fr); gap: var(--s5); margin-top: var(--s4); } .form { display: grid; gap: var(--s2); align-content: start; min-width: 0; } label { display: block; font-weight: 600; margin-top: var(--s2); } input:not([type=checkbox]), select, textarea { width: 100%; min-width: 0; padding: 8px; } textarea { min-height: 100px; font: inherit; } fieldset label { font-weight: 400; } .paper { background: white; color: black; padding: clamp(16px, 4vw, 48px); min-width: 0; overflow-wrap: anywhere; box-shadow: 0 1px 5px #0003; } .paper :global(section) { margin-top: 20px; } .paper :global(h2) { font-size: 1.2rem; } .paper :global(h3) { font-size: 1rem; } .paper :global(article) { margin: 12px 0; border-top: 1px solid #aaa; break-inside: avoid; } .paper :global(dl) { display: grid; grid-template-columns: minmax(100px, 30%) minmax(0, 1fr); gap: 3px 12px; } .paper :global(dt) { font-weight: 700; } .paper :global(table) { width: 100%; table-layout: fixed; border-collapse: collapse; } .paper :global(th), .paper :global(td) { border: 1px solid #888; padding: 6px; text-align: left; vertical-align: top; } .paper :global(thead) { display: table-header-group; } .paper :global(.pre) { white-space: pre-wrap; } .paper header { border-bottom: 1px solid #444; margin-bottom: 20px; } .paper header h1 { color: black; }
 @media (max-width: 850px) { .layout { grid-template-columns: minmax(0, 1fr); } .paper-page { padding: var(--s3); } }
 @media print { :global(html.papers-open body *) { visibility: hidden !important; } :global(html.papers-open .paper), :global(html.papers-open .paper *) { visibility: visible !important; } .paper { position: absolute; top: 0; left: 0; width: 100%; box-shadow: none; padding: 0; background: white; color: black; } .paper :global(a) { color: black; } }
 @page { size: A4; margin: 18mm; @bottom-right { content: counter(page); } }
</style>
