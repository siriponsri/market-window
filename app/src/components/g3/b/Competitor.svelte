<script lang="ts">
  import type { OpenTask, ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "../a/ModuleHost.svelte";
  import { formatDay } from "../../../lib/dates.ts";
  import SourceDrawer, { type DrawerEntry, type RichSource } from "./SourceDrawer.svelte";
  import CoverageChips, { allSources, coverageLabel } from "./CoverageChips.svelte";

  let { model, lang, drugId }: ViewProps = $props();

  const S = {
    en: {
      title: "Competitor",
      lede: "Who holds, makes, sponsors and was recorded against each presentation, kept by role. A company can appear in several roles, and each role is counted on its own. Names stay as the source wrote them.",
      answerTitle: "Roles recorded for this drug",
      answerMeta: "Counted by role, never merged",
      answerSentence: "Presentations, holders and manufacturers are counted from separate rows. A trial sponsor is a pipeline lead, not a holder.",
      cPres: "Presentations",
      cHolder: "Holders",
      cMan: "Manufacturers",
      cLead: "Pipeline leads",
      cPresSub: "Strength, form and route each count once",
      cHolderSub: "Registration holders, distinct by name and scope",
      cManSub: "Manufacturers, distinct by name and scope",
      cLeadSub: "Trial sponsors with a trial ID",
      otherRoles: "Also recorded, counted separately",
      cApplicant: "Applicants",
      cAssignee: "Recorded assignees",
      countsFromRows: "This reader sent no counts. Each figure is the number of rows listed below, not a separate statistic.",
      fixtureChip: "Fixture data (synthetic), not live coverage",
      scopedChip: "Captured sample, full coverage not measured",
      back: "Back to the dossier",
      presTitle: "Presentations",
      presMeta: "One row per strength, form and route",
      colStrength: "Strength",
      colFormRoute: "Form and route",
      colAuthority: "Authority",
      colReg: "Registration date",
      colLaunch: "Commercial launch",
      colSource: "Source",
      noLaunch: "No documented launch",
      noLaunchNote: "No source records a launch date. A registration is not a launch.",
      form: "Form",
      route: "Route",
      rolesTitle: "Companies by role",
      rolesMeta: "Original names, one row per role",
      colRole: "Role",
      colName: "Original name",
      colCountry: "Country",
      colPres: "Linked presentations",
      colTrial: "Trial ID",
      noTrial: "Not a trial role",
      noLink: "No presentation linked",
      roleHolder: "Holder",
      roleMan: "Manufacturer",
      roleApplicant: "Applicant",
      roleAssignee: "Recorded assignee",
      roleSponsor: "Trial sponsor",
      roleOther: "Other role",
      glossTitle: "What each role means",
      glossHolder: "Holder: the party named as holding the registration.",
      glossMan: "Manufacturer: the party named as making the product.",
      glossApplicant: "Applicant: the party that applied. It may differ from the holder.",
      glossSponsor: "Trial sponsor: the party named as sponsoring a registered trial. It is a pipeline lead, not a market holder.",
      glossAssignee: "Recorded assignee: the party named in a recorded assignment. It is not a statement of present ownership.",
      aliasTitle: "Name matches awaiting review",
      aliasMeta: "Proposed, not applied",
      aliasLead: "A proposed alias joins two spellings of one company. Until a reviewer confirms it, both names stay separate and no count changes.",
      colAsWritten: "As recorded",
      colProposed: "Proposed name",
      colStatus: "Status",
      needsConfirm: "Needs confirmation",
      reviewer: "Reviewer task",
      reviewerOwner: "Owner: reviewer",
      noActionYet: "Alias confirmation is deferred in this build. The proposal stays unapplied and both names stay separate.",
      noAlias: "No name match is waiting for review.",
      emptyPres: "No presentation is recorded for this scope.",
      emptyRoles: "No company role is recorded for this scope.",
      basisTitle: "Edition and sources",
      edition: "Edition",
      asOf: "as of",
      sourceHead: "Source",
      locatorHead: "Locator",
      coverageHead: "Coverage state",
      coverageNone: "Not reported",
      noSources: "No source is listed for this view.",
      sourceFor: "Source for {what}",
      noRowSource: "No source",
      empty: "No competitor rows for this drug, territory and evidence date. Nothing is estimated.",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of the competitor evidence is available for this edition.",
      noReader: "The Competitor reader is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "Competitor could not be read.",
      loading: "Loading Competitor",
    },
    th: {
      title: "คู่แข่ง",
      lede: "ใครเป็นผู้ถือทะเบียน ผู้ผลิต ผู้สนับสนุนการทดลอง และผู้ถูกบันทึกไว้กับแต่ละรูปแบบผลิตภัณฑ์ แยกตามบทบาท บริษัทหนึ่งอาจมีหลายบทบาท และนับแต่ละบทบาทแยกกัน ชื่อคงตามที่แหล่งข้อมูลเขียนไว้",
      answerTitle: "บทบาทที่บันทึกไว้สำหรับยานี้",
      answerMeta: "นับตามบทบาท ไม่รวมกัน",
      answerSentence: "รูปแบบผลิตภัณฑ์ ผู้ถือทะเบียน และผู้ผลิต นับจากแถวที่แยกกัน ผู้สนับสนุนการทดลองคือผู้นำในไปป์ไลน์ ไม่ใช่ผู้ถือทะเบียน",
      cPres: "รูปแบบผลิตภัณฑ์",
      cHolder: "ผู้ถือทะเบียน",
      cMan: "ผู้ผลิต",
      cLead: "ผู้นำในไปป์ไลน์",
      cPresSub: "แต่ละความแรง รูปแบบยา และทางให้ยา นับหนึ่งครั้ง",
      cHolderSub: "ผู้ถือทะเบียน แยกตามชื่อและขอบเขต",
      cManSub: "ผู้ผลิต แยกตามชื่อและขอบเขต",
      cLeadSub: "ผู้สนับสนุนการทดลองที่มีรหัสการทดลอง",
      otherRoles: "ที่บันทึกไว้เช่นกัน นับแยกต่างหาก",
      cApplicant: "ผู้ยื่นคำขอ",
      cAssignee: "ผู้รับโอนที่บันทึกไว้",
      countsFromRows: "ตัวอ่านข้อมูลนี้ไม่ได้ส่งจำนวนมา แต่ละตัวเลขคือจำนวนแถวที่แสดงด้านล่าง ไม่ใช่สถิติแยกต่างหาก",
      fixtureChip: "ข้อมูลตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง",
      scopedChip: "ตัวอย่างที่เก็บมา ยังไม่ได้วัดความครอบคลุมทั้งหมด",
      back: "กลับไปแฟ้มข้อมูลยา",
      presTitle: "รูปแบบผลิตภัณฑ์",
      presMeta: "หนึ่งแถวต่อความแรง รูปแบบยา และทางให้ยา",
      colStrength: "ความแรง",
      colFormRoute: "รูปแบบยาและทางให้ยา",
      colAuthority: "หน่วยงาน",
      colReg: "วันที่ขึ้นทะเบียน",
      colLaunch: "การวางจำหน่ายเชิงพาณิชย์",
      colSource: "แหล่งที่มา",
      noLaunch: "ไม่มีเอกสารยืนยันการวางจำหน่าย",
      noLaunchNote: "ไม่มีแหล่งข้อมูลใดบันทึกวันวางจำหน่าย การขึ้นทะเบียนไม่ใช่การวางจำหน่าย",
      form: "รูปแบบยา",
      route: "ทางให้ยา",
      rolesTitle: "บริษัทตามบทบาท",
      rolesMeta: "ชื่อเดิม หนึ่งแถวต่อบทบาท",
      colRole: "บทบาท",
      colName: "ชื่อเดิม",
      colCountry: "ประเทศ",
      colPres: "รูปแบบผลิตภัณฑ์ที่เชื่อมโยง",
      colTrial: "รหัสการทดลอง",
      noTrial: "ไม่ใช่บทบาทด้านการทดลอง",
      noLink: "ไม่มีรูปแบบผลิตภัณฑ์ที่เชื่อมโยง",
      roleHolder: "ผู้ถือทะเบียน",
      roleMan: "ผู้ผลิต",
      roleApplicant: "ผู้ยื่นคำขอ",
      roleAssignee: "ผู้รับโอนที่บันทึกไว้",
      roleSponsor: "ผู้สนับสนุนการทดลอง",
      roleOther: "บทบาทอื่น",
      glossTitle: "ความหมายของแต่ละบทบาท",
      glossHolder: "ผู้ถือทะเบียน: ผู้ที่ระบุว่าถือทะเบียน",
      glossMan: "ผู้ผลิต: ผู้ที่ระบุว่าผลิตผลิตภัณฑ์",
      glossApplicant: "ผู้ยื่นคำขอ: ผู้ที่ยื่นคำขอ อาจไม่ใช่ผู้ถือทะเบียน",
      glossSponsor: "ผู้สนับสนุนการทดลอง: ผู้ที่ระบุว่าสนับสนุนการทดลองที่ลงทะเบียนไว้ เป็นผู้นำในไปป์ไลน์ ไม่ใช่ผู้ถือทะเบียนในตลาด",
      glossAssignee: "ผู้รับโอนที่บันทึกไว้: ผู้ที่ระบุในบันทึกการโอน ไม่ใช่ข้อความยืนยันความเป็นเจ้าของในปัจจุบัน",
      aliasTitle: "ชื่อที่รอการตรวจสอบ",
      aliasMeta: "เสนอไว้ ยังไม่ใช้",
      aliasLead: "ชื่อเรียกอื่นที่เสนอคือการเชื่อมการสะกดสองแบบของบริษัทเดียวกัน จนกว่าผู้ตรวจสอบจะยืนยัน ชื่อทั้งสองยังแยกจากกัน และไม่มีตัวนับใดเปลี่ยน",
      colAsWritten: "ตามที่บันทึก",
      colProposed: "ชื่อที่เสนอ",
      colStatus: "สถานะ",
      needsConfirm: "ต้องยืนยัน",
      reviewer: "งานของผู้ตรวจสอบ",
      reviewerOwner: "ผู้รับผิดชอบ: ผู้ตรวจสอบ",
      noActionYet: "การยืนยันชื่อเรียกอื่นถูกเลื่อนไปในรุ่นนี้ ข้อเสนอจึงยังไม่ถูกนำไปใช้ และทั้งสองชื่อยังแยกกัน",
      noAlias: "ไม่มีชื่อที่รอการตรวจสอบ",
      emptyPres: "ไม่มีรูปแบบผลิตภัณฑ์ที่บันทึกไว้สำหรับขอบเขตนี้",
      emptyRoles: "ไม่มีบทบาทของบริษัทที่บันทึกไว้สำหรับขอบเขตนี้",
      basisTitle: "รุ่นข้อมูลและแหล่งที่มา",
      edition: "รุ่น",
      asOf: "ณ วันที่",
      sourceHead: "แหล่งที่มา",
      locatorHead: "ตำแหน่งอ้างอิง",
      coverageHead: "สถานะความครอบคลุม",
      coverageNone: "ไม่ได้รายงาน",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      sourceFor: "แหล่งที่มาของ {what}",
      noRowSource: "ไม่มีแหล่งที่มา",
      empty: "ไม่มีแถวคู่แข่งสำหรับยา พื้นที่ และวันที่หลักฐานนี้ จึงไม่มีการประมาณค่า",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "หลักฐานคู่แข่งพร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านข้อมูลคู่แข่ง จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านข้อมูลคู่แข่งได้",
      loading: "กำลังโหลดข้อมูลคู่แข่ง",
    },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
  const region = (what: string) => (lang === "th" ? `ตาราง: ${what} เลื่อนไปด้านข้างได้` : `Table: ${what}. Scrolls sideways.`);
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const day = (v: string) => formatDay(v, lang);
  const thaiText = (v: string) => /[฀-๿]/.test(v);
  const nameLang = (v: string) => (thaiText(v) ? "th" : "en");

  const COUNTRY: Record<string, { en: string; th: string }> = {
    US: { en: "United States", th: "สหรัฐอเมริกา" },
    TH: { en: "Thailand", th: "ไทย" },
    SG: { en: "Singapore", th: "สิงคโปร์" },
  };
  const countryName = (c: string) => COUNTRY[c]?.[lang] ?? c;
  const FORM: Record<string, { en: string; th: string }> = {
    Tablet: { en: "Tablet", th: "ยาเม็ด" },
    Oral: { en: "Oral", th: "ทางปาก" },
  };
  const word = (v: string) => FORM[v]?.[lang] ?? v;

  const view = $derived(model.status === "ready" ? model.view : null);
  const sourcesOf = (r: ProjectedRow): RichSource[] => (Array.isArray(r.sourceRefs) ? (r.sourceRefs as RichSource[]) : []);

  interface Pres { id: string; country: string; authority: string; form: string; route: string; strength: string; reg: string; launch: string | null; row: ProjectedRow }
  interface Role { id: string; kind: string; role: string; country: string; name: string; trialId: string; presIds: string[]; row: ProjectedRow }
  interface Alias { id: string; country: string; name: string; candidate: string; status: string; row: ProjectedRow }

  const rows = $derived(view?.rows ?? []);
  const pres = $derived<Pres[]>(rows.filter((r) => r.kind === "presentation").map((r) => ({
    id: r.id, country: str(r.country), authority: str(r.authority), form: str(r.form), route: str(r.route), strength: str(r.strength),
    reg: str(r.registrationDate), launch: str(r.launchDate) || null, row: r,
  })));
  const roles = $derived<Role[]>(rows.filter((r) => r.kind === "company-role" || r.kind === "pipeline-lead").map((r) => ({
    id: r.id, kind: str(r.kind), role: str(r.role), country: str(r.country), name: str(r.originalName), trialId: str(r.trialId),
    presIds: Array.isArray(r.presentationIds) ? (r.presentationIds as unknown[]).filter((x): x is string => typeof x === "string") : [], row: r,
  })));
  const aliases = $derived<Alias[]>(rows.filter((r) => r.kind === "alias-proposal").map((r) => ({
    id: r.id, country: str(r.country), name: str(r.originalName), candidate: str(r.candidateName), status: str(r.status), row: r,
  })));

  const ROLE_ORDER = ["holder", "manufacturer", "applicant", "recorded-assignee", "sponsor"];
  const roleName = (r: Role) => (r.kind === "pipeline-lead" || r.role === "sponsor" ? t.roleSponsor : ({ holder: t.roleHolder, manufacturer: t.roleMan, applicant: t.roleApplicant, "recorded-assignee": t.roleAssignee } as Record<string, string>)[r.role] ?? t.roleOther);
  const roleKey = (r: Role) => (r.kind === "pipeline-lead" ? "sponsor" : r.role);
  const sortedRoles = $derived([...roles].sort((a, b) => ROLE_ORDER.indexOf(roleKey(a)) - ROLE_ORDER.indexOf(roleKey(b))));

  // The reader computes the counts (view.counts). Only a reader that sends none gets the listed-row figure, and then the page says so.
  const supplied = $derived((view as unknown as { counts?: Record<string, number> } | null)?.counts ?? null);
  const listed = (key: string) => roles.filter((r) => roleKey(r) === key && (key === "sponsor" ? r.kind === "pipeline-lead" : r.kind === "company-role")).length;
  const count = (key: string) => supplied?.[key] ?? (key === "presentations" ? pres.length : listed(key));

  const presLabel = (id: string) => {
    const p = pres.find((x) => x.id === id);
    return p ? `${p.strength} ${word(p.form)}` : id;
  };
  const taskFor = (rowId: string): OpenTask | undefined => view?.openTasks.find((x) => x.rowId === rowId);

  let drawer = $state<{ heading: string; entries: DrawerEntry[]; trigger: HTMLElement | null } | null>(null);
  function openSource(event: Event, heading: string, row: ProjectedRow) {
    drawer = { heading, entries: [{ label: heading, sources: sourcesOf(row) }], trigger: event.currentTarget as HTMLElement };
  }
  const synthetic = $derived((view?.sources ?? []).some((s) => s.synthetic) || rows.some((r) => sourcesOf(r).some((s) => s.synthetic)));

  $effect(() => {
    document.title = `${t.title} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });
</script>

<h1>{t.title}</h1>
<p class="lede mt">{t.lede}</p>
{#if drugId}<p class="chips"><span class="chip" lang="en">{drugId}</span>
    <span class="chip" class:chip-gap={synthetic}>{synthetic ? t.fixtureChip : t.scopedChip}</span></p>
  <p class="small mt"><a href={`#/drug/${encodeURIComponent(drugId)}`}>{t.back}</a></p>{/if}

{#if model.status === "ready" && view}<CoverageChips sources={allSources(view as never)} {lang} />{/if}

{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="competitor-unavailable">
    <p>{model.reason === "no-reader" ? t.noReader : `${t.failed} ${model.message}`}</p>
  </div>
{:else}
  {#if view && view.status !== "available"}
    <p class="notice" role="status">
      <svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
      {view.status === "unavailable" ? t.statusUnavailable : view.status === "incompatible" ? t.statusIncompatible : t.statusPartial}
    </p>
  {/if}

  {#if !view || view.status === "available" || view.status === "partial"}
    {#if rows.length === 0}
      <p class="empty panel mt" data-testid="competitor-empty">{t.empty}</p>
    {:else}
      <section class="panel answer" aria-labelledby="cp-ans-h">
        <div class="panel-head"><h2 id="cp-ans-h">{t.answerTitle}</h2><span class="panel-meta">{t.answerMeta}</span></div>
        <div class="panel-body">
          <p>{t.answerSentence}</p>
          <dl class="facts mt" data-testid="competitor-counts">
            <div class="row"><dt>{t.cPres}<small>{t.cPresSub}</small></dt><dd data-testid="count-presentations">{count("presentations")}</dd><dd class="who"></dd></div>
            <div class="row"><dt>{t.cHolder}<small>{t.cHolderSub}</small></dt><dd data-testid="count-holder">{count("holder")}</dd><dd class="who"></dd></div>
            <div class="row"><dt>{t.cMan}<small>{t.cManSub}</small></dt><dd data-testid="count-manufacturer">{count("manufacturer")}</dd><dd class="who"></dd></div>
            <div class="row"><dt>{t.cLead}<small>{t.cLeadSub}</small></dt><dd data-testid="count-lead">{count("sponsor")}</dd><dd class="who"></dd></div>
          </dl>
          <p class="small mt">{t.otherRoles}: {t.cApplicant} <b data-testid="count-applicant">{count("applicant")}</b>, {t.cAssignee} <b data-testid="count-assignee">{count("recorded-assignee")}</b></p>
          {#if !supplied}<p class="small mt" data-testid="counts-from-rows">{t.countsFromRows}</p>{/if}
        </div>
      </section>

      <section class="panel mt5" aria-labelledby="cp-pres-h">
        <div class="panel-head"><h2 id="cp-pres-h">{t.presTitle}</h2><span class="panel-meta">{t.presMeta}</span></div>
        {#if pres.length === 0}
          <p class="empty">{t.emptyPres}</p>
        {:else}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="twrap" tabindex="0" role="region" aria-label={region(t.presTitle)}>
            <table class="rows" data-testid="competitor-presentations">
              <caption class="sr-only">{t.presTitle}</caption>
              <thead><tr><th scope="col">{t.colStrength}</th><th scope="col">{t.colFormRoute}</th><th scope="col">{t.colAuthority}</th><th scope="col">{t.colReg}</th><th scope="col">{t.colLaunch}</th><th scope="col">{t.colSource}</th></tr></thead>
              <tbody>
                {#each pres as p (p.id)}
                  <tr>
                    <td data-label={t.colStrength}><b lang="en">{p.strength}</b></td>
                    <td data-label={t.colFormRoute}>{word(p.form)}, {word(p.route)}</td>
                    <td data-label={t.colAuthority}><span lang="en">{p.authority}</span> ({countryName(p.country)})</td>
                    <td data-label={t.colReg}>{p.reg ? day(p.reg) : "-"}</td>
                    <td data-label={t.colLaunch}>
                      {#if p.launch}
                        <b>{day(p.launch)}</b>
                      {:else}
                        <span class="tag st-none" data-testid="no-launch"><svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>{t.noLaunch}</span>
                        <span class="small block">{t.noLaunchNote}</span>
                      {/if}
                    </td>
                    <td data-label={t.colSource}>
                      {#if sourcesOf(p.row).length}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${p.strength} ${p.form}` })} onclick={(e) => openSource(e, `${p.strength} ${p.form}`, p.row)}>{t.colSource}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </section>

      <section class="panel mt5" aria-labelledby="cp-roles-h">
        <div class="panel-head"><h2 id="cp-roles-h">{t.rolesTitle}</h2><span class="panel-meta">{t.rolesMeta}</span></div>
        {#if roles.length === 0}
          <p class="empty">{t.emptyRoles}</p>
        {:else}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="twrap" tabindex="0" role="region" aria-label={region(t.rolesTitle)}>
            <table class="rows" data-testid="competitor-roles">
              <caption class="sr-only">{t.rolesTitle}</caption>
              <thead><tr><th scope="col">{t.colRole}</th><th scope="col">{t.colName}</th><th scope="col">{t.colCountry}</th><th scope="col">{t.colPres}</th><th scope="col">{t.colTrial}</th><th scope="col">{t.colSource}</th></tr></thead>
              <tbody>
                {#each sortedRoles as r (r.id)}
                  <tr data-role={roleKey(r)}>
                    <td data-label={t.colRole}><span class="tag {roleKey(r) === 'sponsor' ? 'tag-model' : 'st-role'}">{roleName(r)}</span></td>
                    <td data-label={t.colName}><b lang={nameLang(r.name)}>{r.name}</b></td>
                    <td data-label={t.colCountry}>{countryName(r.country)}</td>
                    <td data-label={t.colPres}>
                      {#if r.presIds.length}<ul class="plainlist">{#each r.presIds as id (id)}<li lang="en">{presLabel(id)}</li>{/each}</ul>{:else}<span class="small">{t.noLink}</span>{/if}
                    </td>
                    <td data-label={t.colTrial}>{#if r.trialId}<span lang="en">{r.trialId}</span>{:else}<span class="small">{t.noTrial}</span>{/if}</td>
                    <td data-label={t.colSource}>
                      {#if sourcesOf(r.row).length}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${roleName(r)} ${r.name}` })} onclick={(e) => openSource(e, `${roleName(r)}: ${r.name}`, r.row)}>{t.colSource}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
        <details class="more gloss">
          <summary>{t.glossTitle}</summary>
          <ul class="plainlist">
            <li>{t.glossHolder}</li><li>{t.glossMan}</li><li>{t.glossApplicant}</li><li>{t.glossSponsor}</li><li>{t.glossAssignee}</li>
          </ul>
        </details>
      </section>

      <section class="panel mt5" aria-labelledby="cp-alias-h">
        <div class="panel-head"><h2 id="cp-alias-h">{t.aliasTitle}</h2><span class="panel-meta">{t.aliasMeta}</span></div>
        <div class="panel-body">
          <p class="small">{t.aliasLead}</p>
          {#if aliases.length === 0}
            <p class="mt">{t.noAlias}</p>
          {:else}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <div class="twrap" tabindex="0" role="region" aria-label={region(t.aliasTitle)}>
              <table class="rows" data-testid="competitor-aliases">
                <caption class="sr-only">{t.aliasTitle}</caption>
                <thead><tr><th scope="col">{t.colAsWritten}</th><th scope="col">{t.colProposed}</th><th scope="col">{t.colStatus}</th><th scope="col">{t.colSource}</th></tr></thead>
                <tbody>
                  {#each aliases as a (a.id)}
                    {@const task = taskFor(a.id)}
                    <tr>
                      <td data-label={t.colAsWritten}><b lang={nameLang(a.name)}>{a.name}</b><span class="small block">{countryName(a.country)}</span></td>
                      <td data-label={t.colProposed}><span lang={nameLang(a.candidate)}>{a.candidate}</span></td>
                      <td data-label={t.colStatus}>
                        <span class="tag st-gap" data-testid="alias-status"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.needsConfirm}</span>
                        {#if task}<span class="small block">{t.reviewer}: <span lang="en">{task.label}</span></span>{/if}
                        {#if task?.owner}<span class="small block">{t.reviewerOwner}</span>{/if}
                        <span class="small block">{t.noActionYet}</span>
                      </td>
                      <td data-label={t.colSource}>
                        {#if sourcesOf(a.row).length}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: a.name })} onclick={(e) => openSource(e, a.name, a.row)}>{t.colSource}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </div>
      </section>
    {/if}

    <details class="more basis mt">
      <summary>{t.basisTitle}</summary>
      {#if view}
        <p class="small">{t.edition}: <code>{view.edition.id}</code>, {t.asOf} <code>{view.edition.asOf}</code></p>
        {#if view.sources.length === 0}
          <p class="small">{t.noSources}</p>
        {:else}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="twrap" tabindex="0" role="region" aria-label={region(t.basisTitle)}>
            <table>
              <thead><tr><th scope="col">{t.sourceHead}</th><th scope="col">{t.locatorHead}</th><th scope="col">{t.coverageHead}</th><th scope="col">SHA-256</th></tr></thead>
              <tbody>
                {#each view.sources as s (s.sourceId + s.locator + s.sha256)}
                  <tr><td lang="en">{s.sourceId} ({s.edition})</td><td lang="en">{s.locator}</td><td>{coverageLabel(lang, s as RichSource) || t.coverageNone}</td><td class="hash">{s.sha256}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      {/if}
    </details>
  {/if}
{/if}

<SourceDrawer open={drawer !== null} {lang} heading={drawer?.heading ?? ""} entries={drawer?.entries ?? []} trigger={drawer?.trigger ?? null} onclose={() => (drawer = null)} />

<style>
  .twrap { overflow-x: auto; }
  .twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .cite { white-space: nowrap; }
  .block { display: block; }
  .mt5 { margin-top: var(--s5); }
  .notice { margin-top: var(--s4); display: flex; gap: var(--s2); align-items: flex-start; padding: 8px 12px; border: 1px solid var(--amber-line); background: var(--amber-bg); color: var(--amber); border-radius: var(--r-control); font-weight: 700; font-size: var(--t-sm); max-width: 80ch; }
  .answer { margin-top: var(--s5); }
  .st-gap { background: var(--amber-bg); color: var(--amber); box-shadow: inset 0 0 0 1px var(--amber-line); }
  .st-none { background: var(--neutral-bg); color: var(--ink-2); box-shadow: inset 0 0 0 1px var(--ctl); }
  .st-role { background: var(--neutral-bg); color: var(--ink); box-shadow: inset 0 0 0 1px var(--ctl); }
  .plainlist li { padding: 1px 0; overflow-wrap: anywhere; }
  .gloss { padding: 0 var(--s4) var(--s3); }
  .rows td { min-width: 0; }
  .basis code { font-size: var(--t-xs); }
  @media (max-width: 640px) {
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows td { border: 0; padding: 4px var(--s4); }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-xs); font-weight: 700; color: var(--muted); }
  }
</style>
