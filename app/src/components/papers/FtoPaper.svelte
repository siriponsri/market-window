<script lang="ts">
 import { ftoSections, recorded } from "../../lib/papers/model.ts";
 import type { ModuleView, ProjectedRow } from "../../lib/g3/index.ts";
 let { view, form, t, id }: { view: ModuleView; form: Record<string, any>; t: any; id: string } = $props();
 const sections = $derived(ftoSections(view.rows));
 const val = (v: unknown) => recorded(v, t.missing);
 const fields: [string, string][] = [["intendedAct", "Act"], ["territory", "Territory"], ["feature", "Feature"], ["originalClaimNumber", "Claim"], ["originalClaimSpan", "Claim text"], ["parentClaimNumber", "Parent"], ["datedStatus", "Dated status"], ["statusDate", "Status date"], ["owner", "Reviewer role"], ["verifiedByName", "Verified by"], ["verifiedOn", "Verified on"], ["lockedByName", "Locked by"], ["lockedOn", "Locked on"], ["flagReason", "Reason"], ["flaggedByName", "Flagged by"], ["flaggedOn", "Flagged on"]];
</script>
<p><b>{t.decision}:</b> {val(form.decision)}</p><p><b>{t.role}:</b> {val(form.role)}</p><p>{id}</p><p>{t.notice}</p>
<p>{#each Object.entries(sections.counts) as [key, count]} {key}: {count}   {/each}</p>
{#each [[t.reviewed, sections.reviewed], [t.unusable, sections.notUsable], [t.pending, sections.pending]] as group}
 <section><h2>{group[0]}</h2>{#each group[1] as row (row.id)}<article><h3>{val(row.feature)}</h3><dl>{#each fields as [key,label]}<dt>{label}</dt><dd>{val(row[key])}</dd>{/each}<dt>{t.state}</dt><dd>{val(row.reviewStatus)}</dd><dt>Sign-off</dt><dd>{row.signoff ? JSON.stringify(row.signoff) : t.missing}</dd></dl></article>{:else}<p>{t.noRows}</p>{/each}</section>
{/each}
<section><h2>{t.tasks}</h2>{#each view.openTasks as task}<p>{task.label} {val(task.owner)}</p>{:else}<p>{t.noRows}</p>{/each}</section>
<section><h2>{t.sources}</h2>{#each view.sources as source}<p>{source.sourceId}: {val(source.locator)} ({source.edition}, {source.sha256})</p>{:else}<p>{t.noRows}</p>{/each}</section>
