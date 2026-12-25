<script lang="ts">
 import { recorded } from "../../lib/papers/model.ts";
 import type { ModuleView } from "../../lib/g3/index.ts";
 let { view, form, t }: { view: ModuleView; form: Record<string, any>; t: any } = $props();
 const val = (v: unknown) => recorded(v, t.missing);
 const items = $derived([...view.rows.map(r => ({ id: "row:" + r.id, label: String(r.feature ?? r.id) })), ...view.sources.map(s => ({ id: "source:" + s.sourceId + ":" + s.locator, label: s.sourceId + ": " + s.locator }))]);
</script>
<p>{t.company}: {val(form.company)}</p><p>{t.date}: {val(form.date)}</p><p>{t.addressee}: {val(form.addressee)} ({t[form.route]})</p><p>{t.subject}: {val(form.subject)}</p><p class="pre">{val(form.request)}</p><h2>{t.enclosures}</h2>{#each items.filter(x => form.enclosures?.includes(x.id)) as item}<p>{item.label}</p>{:else}<p>{t.missing}</p>{/each}<p>{t.signature}: ____________________</p><p>{val(form.sender)}, {val(form.position)}</p>
