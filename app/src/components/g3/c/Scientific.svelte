<script lang="ts">
  import PageHeader from "../../PageHeader.svelte";
  import { drugName, tr } from "../../../lib/state.svelte.ts";
  import type { ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "../a/ModuleHost.svelte";
  import { formatDay } from "../../../lib/dates.ts";
  import ExtLink from "../../ExtLink.svelte";
  import RegistryTrials, { isRegistered } from "./RegistryTrials.svelte";
  import SourceDrawer, { sourcesFor, type DrawerEntry, type RichSource } from "./SourceDrawer.svelte";

  let { model, lang, drugId }: ViewProps = $props();

  const S = {
    en: {
      title: "Scientific",
      lede: "The molecule identities, the routes of administration, the assay measurements and the registered trials recorded for this drug, each kept under its own identity. Nothing here estimates efficacy or says whether a product can be made.",
      ledePrepared: "The molecule record, the recorded mechanisms of action and the registered studies of this drug. Nothing here estimates efficacy or says whether a product can be made.",
      answerPrepared: "The molecule and its mechanisms come from ChEMBL. The studies come from ClinicalTrials.gov. Bioequivalence and bioavailability studies come first because they show how others have tested the same substance.",
      answerTitle: "What is recorded",
      answerMeta: "Records, not conclusions",
      answerSentence: "A salt and its base are separate molecule records linked by a parent reference. Each route has its own strength and its own linked trials. A trial with no posted results shows no efficacy estimate and becomes a task for R&D.",
      boundary: "Technical feasibility is an R&D task that needs the plant's own inputs. This page gives no verdict on it.",
      howToRead: "How to read this view",
      summaryDate: "Evidence date",
      statusTitle: "Source status",
      colStatusSource: "Source",
      colStatusState: "Status",
      colStatusDate: "Date",
      statusSourceFixture: "Market Window fixture",
      statusSourceOfficial: "ChEMBL 37",
      statusSourceTrials: "ClinicalTrials.gov",
      fixtureChip: "Fixture rows present (synthetic), not live coverage",
      officialChip: "Captured from the official release, scoped sample",
      trialChip: "ClinicalTrials.gov member coverage: {state}",
      covCaptured: "Captured, scoped sample",
      covPending: "Pending, not yet captured",
      covNotRun: "Not run (fixture only)",
      covUnavailable: "Source unavailable, no value shown",
      covNone: "Not reported",
      dsLicense: "Licence",
      memberTitle: "Registry member coverage",
      memberLine: "{issuer}: {state}, as of {d}.",
      memberTerms: "Source terms",
      back: "Back to the dossier",
      factIdentities: "Molecule identities",
      factIdentitiesSub: "separate records, salt and base counted apart",
      factRoutes: "Routes of administration",
      factRoutesSub: "each with its own strength",
      factAssays: "Assay rows listed",
      factAssaysSub: "bounded extract, not the full record",
      factTrials: "Registered trials listed",
      factTrialsSub: "trials with no posted results: {n}",
      factMech: "Mechanisms of action",
      factMechSub: "as recorded by ChEMBL",
      factBe: "Bioequivalence and bioavailability studies",
      factPhase3: "Phase 3 studies",
      factStudySub: "matched in the registry, listed below: {n}",
      registryChip: "Studies matched by the exact drug name",
      mechTitle: "Mechanism of action",
      mechMeta: "Recorded by ChEMBL",
      colMech: "Mechanism",
      colAction: "Action type",
      colMechTarget: "ChEMBL target ID",
      noMech: "ChEMBL records no mechanism of action for this molecule.",
      roleParent: "Parent molecule",
      parentNote: "ChEMBL groups the salts of this substance under this record.",
      identMetaPrepared: "One record for the substance",
      identTitle: "Molecule identities",
      identMeta: "Salt and base are kept apart",
      datasetFixture: "Fictional fixture (synthetic)",
      datasetOfficial: "ChEMBL 37, scoped offline extract",
      datasetOther: "Captured sample",
      roleBase: "Base",
      roleSalt: "Salt",
      saltOf: "Salt form of {name} (parent {id})",
      saltOfUnknown: "Salt form of parent {id}, parent record not listed",
      baseNote: "Parent molecule. No parent reference.",
      moleculeId: "Molecule ID",
      moiety: "Active moiety",
      formLabel: "Form",
      chemblNotice: "ChEMBL, EMBL-EBI, licence CC BY-SA 3.0. These rows are an adapted extract and keep the same licence. The source drawer on each row carries the full notice.",
      routesTitle: "Routes of administration",
      routesMeta: "Two routes are never merged",
      routeNote: "An assay describes a molecule. It does not state a formulation or a route, so no assay is attached to either route below.",
      routeOral: "Oral route",
      routeOphth: "Ophthalmic route",
      routeUnknown: "Route not recorded",
      routeOther: "{route} route",
      strength: "Strength",
      form: "Form",
      identity: "Identity",
      brand: "Trade name",
      approved: "US approval",
      appKey: "Application key",
      origin: "Origin",
      originFixture: "Fixture (synthetic)",
      originFda: "FDA Orange Book",
      originOther: "Recorded source",
      linkedTrials: "Trials linked at this route",
      noLinkedTrial: "No trial is linked at this route.",
      notRecorded: "Not recorded",
      assaysTitle: "Assay measurements",
      assaysMeta: "One table per molecule identity",
      assaysFor: "Assays for {name} ({id})",
      assaysCount: "Rows listed: {n}. Bounded extract, not the full record of this molecule.",
      colTarget: "Target",
      colAssay: "Assay",
      colMeasure: "Measurement",
      colValue: "Standard value",
      colDoc: "Document",
      colSource: "Source",
      assayType: "Assay type",
      typeF: "Functional",
      typeB: "Binding",
      typeA: "ADME",
      typeT: "Toxicity",
      typeP: "Physicochemical",
      typeU: "Unclassified",
      noValue: "No value recorded",
      unitWord: "unit",
      showMore: "Show {n} more",
      showFewer: "Show fewer",
      tableRegion: "{what}. Scroll sideways to read every column.",
      noAssays: "No assay rows are listed for this drug.",
      trialsTitle: "Registered trials",
      trialsMeta: "Design, population and endpoint as registered",
      colTrial: "Trial",
      colRoute: "Linked route",
      colDesign: "Design",
      colPop: "Population",
      colEndpoint: "Endpoint",
      colResults: "Results",
      noResults: "No posted results",
      noResultsSub: "No efficacy estimate is shown.",
      hasResults: "Results are posted at the registry",
      hasResultsSub: "This view still shows no efficacy estimate. Read the registry record.",
      resultsUnknown: "Results availability not recorded",
      rdTask: "R&D task",
      rdFallback: "Assign to R&D: assess technical feasibility with local plant inputs",
      unlinked: "Not linked to a route",
      noTrials: "No registered trial is listed for this drug in this edition. Nothing is estimated.",
      feasTitle: "Technical feasibility",
      feasMeta: "A task for R&D, not a verdict",
      feasBody: "Whether the plant can make a given presentation depends on local equipment and capability. That input stays on the team's own device and is not part of this record.",
      feasOwner: "Owner",
      feasNone: "No technical feasibility task is open for this view.",
      tasksTitle: "Open tasks",
      noTasks: "No open task for this view.",
      basisTitle: "Edition and sources",
      edition: "Edition",
      asOf: "as of",
      dsHead: "Source group",
      dsIssuer: "Issuer",
      dsEdition: "Edition",
      dsCount: "Source records",
      dsCoverage: "Coverage",
      covFixture: "Fixture (synthetic), not live coverage",
      covOfficial: "Captured from the official release, scoped sample",
      covReplay: "Pinned development replay, scoped",
      noSources: "No source is listed for this view.",
      sourceFor: "Source for {what}",
      noRowSource: "No source",
      empty: "No scientific rows for this drug and evidence date. Nothing is estimated.",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of the scientific evidence is available for this edition.",
      noReader: "The Scientific reader is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "Scientific could not be read.",
      loading: "Loading Scientific",
      noDrug: "Choose a drug to see its scientific record. This view has no cross-drug summary.",
    },
    th: {
      title: "ข้อมูลวิทยาศาสตร์",
      lede: "เอกลักษณ์ของโมเลกุล ทางให้ยา ผลการทดสอบฤทธิ์ และการทดลองที่ขึ้นทะเบียนไว้ของยานี้ โดยแต่ละรายการเก็บแยกตามเอกลักษณ์ของตนเอง หน้านี้ไม่ได้ประมาณประสิทธิผล และไม่ได้บอกว่าผลิตภัณฑ์ใดผลิตได้หรือไม่",
      ledePrepared: "ระเบียนโมเลกุล กลไกการออกฤทธิ์ที่บันทึกไว้ และการศึกษาที่ขึ้นทะเบียนของยานี้ หน้านี้ไม่ได้ประมาณประสิทธิผล และไม่ได้บอกว่าผลิตภัณฑ์ใดผลิตได้หรือไม่",
      answerPrepared: "ข้อมูลโมเลกุลและกลไกมาจาก ChEMBL ส่วนการศึกษามาจาก ClinicalTrials.gov หน้านี้แสดงการศึกษาชีวสมมูลและชีวปริมาณออกฤทธิ์ก่อน เพราะบอกได้ว่าผู้อื่นเคยทดสอบสารเดียวกันนี้อย่างไร",
      answerTitle: "สิ่งที่บันทึกไว้",
      answerMeta: "เป็นบันทึก ไม่ใช่ข้อสรุป",
      answerSentence: "เกลือและเบสเป็นระเบียนโมเลกุลแยกกัน เชื่อมกันด้วยการอ้างอิงโมเลกุลแม่ แต่ละทางให้ยามีความแรงและการทดลองที่เชื่อมโยงของตนเอง การทดลองที่ไม่มีผลที่เผยแพร่จะไม่แสดงค่าประมาณประสิทธิผล และกลายเป็นงานของฝ่ายวิจัยและพัฒนา",
      boundary: "ความเป็นไปได้ทางเทคนิคเป็นงานของฝ่ายวิจัยและพัฒนา ซึ่งต้องใช้ข้อมูลของโรงงานเอง หน้านี้ไม่ได้ให้ข้อสรุปเรื่องนี้",
      howToRead: "วิธีอ่านหน้านี้",
      summaryDate: "วันที่หลักฐาน",
      statusTitle: "สถานะแหล่งข้อมูล",
      colStatusSource: "แหล่งข้อมูล",
      colStatusState: "สถานะ",
      colStatusDate: "วันที่",
      statusSourceFixture: "ข้อมูลตัวอย่าง Market Window",
      statusSourceOfficial: "ChEMBL 37",
      statusSourceTrials: "ClinicalTrials.gov",
      fixtureChip: "มีแถวตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง",
      officialChip: "เก็บจากรุ่นทางการ เฉพาะขอบเขตตัวอย่าง",
      trialChip: "ความครอบคลุมของ ClinicalTrials.gov: {state}",
      covCaptured: "เก็บข้อมูลแล้ว เฉพาะขอบเขตตัวอย่าง",
      covPending: "รอดำเนินการ ยังไม่ได้เก็บข้อมูล",
      covNotRun: "ยังไม่ได้รัน (เฉพาะข้อมูลตัวอย่าง)",
      covUnavailable: "แหล่งข้อมูลไม่พร้อมใช้งาน ไม่แสดงค่า",
      covNone: "ไม่ได้รายงาน",
      dsLicense: "ใบอนุญาต",
      memberTitle: "ความครอบคลุมของทะเบียนการทดลอง",
      memberLine: "{issuer}: {state} ณ วันที่ {d}",
      memberTerms: "เงื่อนไขของแหล่งข้อมูล",
      back: "กลับไปแฟ้มข้อมูลยา",
      factIdentities: "เอกลักษณ์โมเลกุล",
      factIdentitiesSub: "ระเบียนแยกกัน นับเกลือและเบสแยกกัน",
      factRoutes: "ทางให้ยา",
      factRoutesSub: "แต่ละทางมีความแรงของตนเอง",
      factAssays: "แถวผลทดสอบฤทธิ์ที่แสดง",
      factAssaysSub: "ชุดที่คัดมาแบบมีขอบเขต ไม่ใช่ระเบียนฉบับเต็ม",
      factTrials: "การทดลองที่ขึ้นทะเบียนและแสดงไว้",
      factTrialsSub: "การทดลองที่ไม่มีผลเผยแพร่: {n}",
      factMech: "กลไกการออกฤทธิ์",
      factMechSub: "ตามที่ ChEMBL บันทึกไว้",
      factBe: "การศึกษาชีวสมมูลและชีวปริมาณออกฤทธิ์",
      factPhase3: "การศึกษาระยะที่ 3",
      factStudySub: "จำนวนที่พบในทะเบียน แสดงด้านล่าง {n} รายการ",
      registryChip: "การศึกษาที่ระบุชื่อยานี้ตรงตัว",
      mechTitle: "กลไกการออกฤทธิ์",
      mechMeta: "บันทึกโดย ChEMBL",
      colMech: "กลไก",
      colAction: "ลักษณะการออกฤทธิ์",
      colMechTarget: "รหัสเป้าหมายใน ChEMBL",
      noMech: "ChEMBL ไม่ได้บันทึกกลไกการออกฤทธิ์ของโมเลกุลนี้",
      roleParent: "โมเลกุลแม่",
      parentNote: "ChEMBL รวมรูปเกลือของสารนี้ไว้ภายใต้ระเบียนนี้",
      identMetaPrepared: "หนึ่งระเบียนต่อหนึ่งสาร",
      identTitle: "เอกลักษณ์ของโมเลกุล",
      identMeta: "เก็บเกลือและเบสแยกกัน",
      datasetFixture: "ชุดตัวอย่างสมมติ",
      datasetOfficial: "ChEMBL 37 ชุดที่คัดมาแบบออฟไลน์ตามขอบเขต",
      datasetOther: "ตัวอย่างที่เก็บมา",
      roleBase: "เบส",
      roleSalt: "เกลือ",
      saltOf: "รูปเกลือของ {name} (โมเลกุลแม่ {id})",
      saltOfUnknown: "รูปเกลือของโมเลกุลแม่ {id} ไม่มีระเบียนโมเลกุลแม่ในรายการ",
      baseNote: "โมเลกุลแม่ ไม่มีการอ้างอิงโมเลกุลแม่",
      moleculeId: "รหัสโมเลกุล",
      moiety: "ส่วนออกฤทธิ์",
      formLabel: "รูปแบบ",
      chemblNotice: "ChEMBL โดย EMBL-EBI ใบอนุญาต CC BY-SA 3.0 แถวเหล่านี้เป็นส่วนที่คัดมาและปรับ จึงใช้ใบอนุญาตเดียวกัน ลิ้นชักแหล่งข้อมูลของแต่ละแถวมีประกาศฉบับเต็ม",
      routesTitle: "ทางให้ยา",
      routesMeta: "ไม่รวมสองทางเข้าด้วยกัน",
      routeNote: "ผลทดสอบฤทธิ์อธิบายโมเลกุล ไม่ได้ระบุสูตรตำรับหรือทางให้ยา จึงไม่ผูกผลทดสอบกับทางใดทางหนึ่งด้านล่าง",
      routeOral: "ทางปาก",
      routeOphth: "ทางตา",
      routeUnknown: "ไม่ได้บันทึกทางให้ยา",
      routeOther: "ทาง{route}",
      strength: "ความแรง",
      form: "รูปแบบยา",
      identity: "เอกลักษณ์",
      brand: "ชื่อการค้า",
      approved: "การอนุมัติในสหรัฐฯ",
      appKey: "รหัสใบสมัคร",
      origin: "ที่มา",
      originFixture: "ตัวอย่างสมมติ",
      originFda: "FDA Orange Book",
      originOther: "แหล่งที่บันทึกไว้",
      linkedTrials: "การทดลองที่เชื่อมกับทางนี้",
      noLinkedTrial: "ไม่มีการทดลองที่เชื่อมกับทางนี้",
      notRecorded: "ไม่ได้บันทึก",
      assaysTitle: "ผลทดสอบฤทธิ์",
      assaysMeta: "หนึ่งตารางต่อหนึ่งเอกลักษณ์โมเลกุล",
      assaysFor: "ผลทดสอบฤทธิ์ของ {name} ({id})",
      assaysCount: "แสดง {n} แถว เป็นชุดที่คัดมาแบบมีขอบเขต ไม่ใช่ระเบียนฉบับเต็มของโมเลกุลนี้",
      colTarget: "เป้าหมาย",
      colAssay: "การทดสอบ",
      colMeasure: "ชนิดการวัด",
      colValue: "ค่ามาตรฐาน",
      colDoc: "เอกสาร",
      colSource: "แหล่งที่มา",
      assayType: "ชนิดการทดสอบ",
      typeF: "เชิงหน้าที่",
      typeB: "การจับ",
      typeA: "ADME",
      typeT: "ความเป็นพิษ",
      typeP: "สมบัติทางกายภาพและเคมี",
      typeU: "ยังไม่จัดประเภท",
      noValue: "ไม่มีค่าที่บันทึกไว้",
      unitWord: "หน่วย",
      showMore: "แสดงเพิ่มอีก {n} แถว",
      showFewer: "แสดงน้อยลง",
      tableRegion: "{what} เลื่อนไปทางข้างเพื่ออ่านทุกคอลัมน์",
      noAssays: "ไม่มีแถวผลทดสอบฤทธิ์ของยานี้ในรายการ",
      trialsTitle: "การทดลองที่ขึ้นทะเบียน",
      trialsMeta: "รูปแบบการศึกษา ประชากร และจุดสิ้นสุดตามที่ลงทะเบียน",
      colTrial: "การทดลอง",
      colRoute: "ทางให้ยาที่เชื่อม",
      colDesign: "รูปแบบการศึกษา",
      colPop: "ประชากร",
      colEndpoint: "จุดสิ้นสุด",
      colResults: "ผลการทดลอง",
      noResults: "ไม่มีผลที่เผยแพร่",
      noResultsSub: "จึงไม่แสดงค่าประมาณประสิทธิผล",
      hasResults: "มีผลเผยแพร่ในทะเบียน",
      hasResultsSub: "มุมมองนี้ยังไม่แสดงค่าประมาณประสิทธิผล โปรดอ่านระเบียนในทะเบียน",
      resultsUnknown: "ไม่ได้บันทึกว่ามีผลเผยแพร่หรือไม่",
      rdTask: "งานของฝ่ายวิจัยและพัฒนา",
      rdFallback: "มอบให้ฝ่ายวิจัยและพัฒนา: ประเมินความเป็นไปได้ทางเทคนิคด้วยข้อมูลของโรงงาน",
      unlinked: "ไม่ได้เชื่อมกับทางให้ยา",
      noTrials: "ไม่มีการทดลองที่ขึ้นทะเบียนของยานี้ในรุ่นข้อมูลนี้ จึงไม่มีการประมาณค่า",
      feasTitle: "ความเป็นไปได้ทางเทคนิค",
      feasMeta: "เป็นงานของฝ่ายวิจัยและพัฒนา ไม่ใช่ข้อสรุป",
      feasBody: "โรงงานจะผลิตผลิตภัณฑ์รูปแบบใดได้หรือไม่ ขึ้นอยู่กับเครื่องมือและความสามารถในพื้นที่ ข้อมูลส่วนนี้เก็บบนอุปกรณ์ของทีมเอง และไม่อยู่ในระเบียนนี้",
      feasOwner: "ผู้รับผิดชอบ",
      feasNone: "ไม่มีงานด้านความเป็นไปได้ทางเทคนิคที่เปิดอยู่สำหรับมุมมองนี้",
      tasksTitle: "งานที่ยังเปิดอยู่",
      noTasks: "ไม่มีงานที่เปิดอยู่สำหรับมุมมองนี้",
      basisTitle: "รุ่นข้อมูลและแหล่งที่มา",
      edition: "รุ่น",
      asOf: "ณ วันที่",
      dsHead: "กลุ่มแหล่งข้อมูล",
      dsIssuer: "ผู้เผยแพร่",
      dsEdition: "รุ่น",
      dsCount: "ระเบียนแหล่งข้อมูล",
      dsCoverage: "ความครอบคลุม",
      covFixture: "ข้อมูลตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง",
      covOfficial: "เก็บจากรุ่นทางการ เฉพาะขอบเขตตัวอย่าง",
      covReplay: "ชุดย้อนรอยสำหรับพัฒนาที่ตรึงไว้ เฉพาะขอบเขตที่กำหนด",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      sourceFor: "แหล่งที่มาของ {what}",
      noRowSource: "ไม่มีแหล่งที่มา",
      empty: "ไม่มีแถวข้อมูลวิทยาศาสตร์สำหรับยาและวันที่หลักฐานนี้ จึงไม่มีการประมาณค่า",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "หลักฐานด้านวิทยาศาสตร์พร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านข้อมูลวิทยาศาสตร์ จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านข้อมูลวิทยาศาสตร์ได้",
      loading: "กำลังโหลดข้อมูลวิทยาศาสตร์",
      noDrug: "เลือกยาเพื่อดูระเบียนวิทยาศาสตร์ของยานั้น มุมมองนี้ไม่มีสรุปข้ามยา",
    },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const nonEmpty = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v : null);
  const day = (v: string) => (/^\d{4}-\d{2}-\d{2}/.test(v) ? formatDay(v.slice(0, 10), lang) : v);

  const WORD: Record<string, { en: string; th: string }> = {
    tablet: { en: "Tablet", th: "ยาเม็ด" },
    solution: { en: "Solution", th: "สารละลาย" },
    "solution/drops": { en: "Solution, drops", th: "สารละลาย ยาหยอด" },
    oral: { en: "Oral", th: "ทางปาก" },
    ophthalmic: { en: "Ophthalmic", th: "ทางตา" },
    hydrochloride: { en: "hydrochloride", th: "ไฮโดรคลอไรด์" },
  };
  // ChEMBL action types. A type that is not listed here is shown as recorded.
  const ACTIONS: Record<string, string> = {
    INHIBITOR: "ยับยั้ง", ANTAGONIST: "ต้านตัวรับ", AGONIST: "กระตุ้นตัวรับ", "PARTIAL AGONIST": "กระตุ้นตัวรับบางส่วน",
    BLOCKER: "ปิดกั้น", OPENER: "เปิดช่องไอออน", ACTIVATOR: "กระตุ้นการทำงาน", MODULATOR: "ปรับการทำงาน",
    "POSITIVE MODULATOR": "ปรับการทำงานเชิงบวก", "NEGATIVE MODULATOR": "ปรับการทำงานเชิงลบ",
    "POSITIVE ALLOSTERIC MODULATOR": "ปรับการทำงานเชิงบวกแบบอัลโลสเตอริก", "NEGATIVE ALLOSTERIC MODULATOR": "ปรับการทำงานเชิงลบแบบอัลโลสเตอริก",
  };
  const action = (v: unknown) =>
    !str(v) ? t.notRecorded : (lang === "th" ? ACTIONS[str(v)] : null) ?? str(v).charAt(0) + str(v).slice(1).toLowerCase().replace(/^nai /, "NAi ");
  const word = (v: string) => WORD[v.toLowerCase()]?.[lang] ?? v;
  const TASKS: Record<string, { en: string; th: string }> = {
    "technical-feasibility": { en: "Assess technical feasibility using local plant inputs", th: "ประเมินความเป็นไปได้ทางเทคนิคด้วยข้อมูลของโรงงาน" },
  };

  // Derived records (projection only; every number below is a count of listed rows).
  const view = $derived(model.status === "ready" ? model.view : null);
  const allSources = $derived((view?.sources ?? []) as RichSource[]);
  const rows = $derived<ProjectedRow[]>(view?.rows ?? []);
  const ofKind = (k: string) => rows.filter((r) => r.kind === k);
  const assays = $derived(ofKind("assay"));
  const presentations = $derived(ofKind("presentation"));
  const trials = $derived(ofKind("trial"));
  const registered = $derived(trials.filter(isRegistered));
  const otherTrials = $derived(trials.filter((r) => !isRegistered(r)));
  const mechanisms = $derived(ofKind("mechanism"));
  /** Drugs read from the prepared members, which hold no route and no assay. */
  const prepared = $derived(rows.length > 0 && assays.length + presentations.length === 0 && rows.every((r) => r.synthetic !== true));
  const studyGroup = (group: string) => {
    const items = registered.filter((r) => r.group === group);
    return { listed: items.length, total: Number(items[0]?.groupTotal ?? 0) };
  };
  const registryDate = $derived(str(registered.find((r) => str(r.processed))?.processed));
  const task = (id: string) => view?.openTasks.find((x) => x.id === id);

  interface Ident { key: string; moleculeId: string; name: string; parentId: string | null; form: string; moiety: string; synthetic: boolean; row: ProjectedRow }
  const idents = $derived.by<Ident[]>(() => {
    const map = new Map<string, Ident>();
    for (const r of rows) {
      if (!["molecule", "assay", "presentation", "trial"].includes(str(r.kind))) continue;
      const moleculeId = str(r.moleculeId);
      if (!moleculeId) continue;
      const synthetic = r.synthetic === true;
      const key = `${synthetic}|${moleculeId}`;
      if (map.has(key) && r.kind !== "molecule") continue;
      map.set(key, {
        key, moleculeId, name: str(r.identity) || moleculeId, parentId: nonEmpty(r.parentMoleculeId), synthetic,
        form: str(r.moleculeForm), moiety: str(r.moiety), row: r,
      });
    }
    return [...map.values()].sort((a, b) => Number(a.synthetic) - Number(b.synthetic) || Number(a.parentId !== null) - Number(b.parentId !== null) || a.moleculeId.localeCompare(b.moleculeId));
  });
  const datasets = $derived(
    [false, true]
      .map((synthetic) => ({ synthetic, items: idents.filter((i) => i.synthetic === synthetic) }))
      .filter((d) => d.items.length > 0),
  );
  const parentOf = (i: Ident) => idents.find((p) => p.synthetic === i.synthetic && p.moleculeId === i.parentId);
  const isOfficial = (items: Ident[]) => items.some((i) => (i.row.sourceIds as string[] | undefined)?.some((id) => /^chembl37\//.test(id)));

  interface Route { key: string; items: ProjectedRow[] }
  const routes = $derived.by<Route[]>(() => {
    const map = new Map<string, ProjectedRow[]>();
    for (const p of presentations) {
      const key = str(p.route) || "";
      map.set(key, [...(map.get(key) ?? []), p]);
    }
    return [...map.entries()].map(([key, items]) => ({ key, items })).sort((a, b) => a.key.localeCompare(b.key));
  });
  const routeName = (key: string) =>
    key === "oral" ? t.routeOral : key === "ophthalmic" ? t.routeOphth : key === "" ? t.routeUnknown : fill(t.routeOther, { route: key });
  const originOf = (r: ProjectedRow) => (r.synthetic === true ? t.originFixture : /^orange-book\//.test(str(r.id)) ? t.originFda : t.originOther);
  const trialsAt = (p: ProjectedRow) => trials.filter((x) => str(x.presentationId) === p.id);
  const routeLabelOf = (x: ProjectedRow) => {
    const p = presentations.find((q) => q.id === str(x.presentationId));
    return p ? `${routeName(str(p.route))}, ${str(p.strength) || t.notRecorded}` : t.unlinked;
  };

  interface AssayGroup { key: string; ident: Ident | undefined; moleculeId: string; synthetic: boolean; items: ProjectedRow[] }
  const assayGroups = $derived.by<AssayGroup[]>(() => {
    const map = new Map<string, AssayGroup>();
    for (const r of assays) {
      const synthetic = r.synthetic === true;
      const moleculeId = str(r.moleculeId);
      const key = `${synthetic}|${moleculeId}`;
      const g = map.get(key) ?? { key, ident: idents.find((i) => i.key === key), moleculeId, synthetic, items: [] };
      g.items.push(r);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => Number(a.synthetic) - Number(b.synthetic) || Number(a.ident?.parentId !== null) - Number(b.ident?.parentId !== null) || a.moleculeId.localeCompare(b.moleculeId));
  });

  const PAGE = 10;
  const STEP = 25;
  let shown = $state<Record<string, number>>({});
  const limit = (g: AssayGroup) => Math.min(shown[g.key] ?? PAGE, g.items.length);
  const more = (g: AssayGroup) => (shown[g.key] = Math.min(limit(g) + STEP, g.items.length));
  const fewer = (g: AssayGroup) => (shown[g.key] = PAGE);

  const typeName = (v: string) => {
    const m: Record<string, string> = { F: t.typeF, B: t.typeB, A: t.typeA, T: t.typeT, P: t.typeP, U: t.typeU };
    return m[v] ?? v;
  };
  function valueOf(r: ProjectedRow): { text: string; none: boolean } {
    const unit = str(r.assayUnit);
    if (typeof r.assayValue !== "number") return { text: unit ? `${t.noValue} (${t.unitWord} ${unit})` : t.noValue, none: true };
    const rel = str(r.relation);
    const num = r.assayValue.toLocaleString("en-US", { maximumFractionDigits: 6 });
    return { text: `${rel ? rel + " " : ""}${num}${unit ? " " + unit : ""}`, none: false };
  }
  const resultsOf = (x: ProjectedRow): "none" | "posted" | "unknown" => (x.hasResults === false ? "none" : x.hasResults === true ? "posted" : "unknown");
  const feasibility = $derived(task("technical-feasibility"));
  const taskText = (id: string, label: string) => TASKS[id]?.[lang] ?? label;
  const rdText = $derived(feasibility ? taskText(feasibility.id, feasibility.label) : t.rdFallback);

  const syntheticSeen = $derived(rows.some((r) => r.synthetic === true) || allSources.some((s) => s.synthetic));
  // Coverage and licence come from the reader's source projection. Nothing is derived from a source ID.
  const covText = (state?: string | null) => {
    const up = (state ?? "").toUpperCase().replace(/_/g, "-");
    if (!state) return t.covNone;
    if (up === "CAPTURED-SCOPED") return t.covCaptured;
    if (up === "PENDING-EVENING") return t.covPending;
    if (up === "NOT-RUN") return t.covNotRun;
    if (up === "SOURCE-UNAVAILABLE" || up === "UNAVAILABLE") return t.covUnavailable;
    return state;
  };
  const chemblSeen = $derived(allSources.some((s) => !s.synthetic && /^chembl37\//.test(s.sourceId)));
  const officialSeen = $derived(allSources.some((s) => !s.synthetic && (s.coverageState ?? "").toUpperCase() === "CAPTURED-SCOPED"));
  const sharealike = $derived(allSources.some((s) => /CC BY-SA/i.test(s.license ?? "")));
  const trialMember = $derived((view as unknown as { memberCoverage?: Record<string, { asOf: string; issuer: string; coverageState: string; termsUrl: string }> } | null)?.memberCoverage?.["trials.json"] ?? null);

  // Source groups for the basis panel (one line per issuer and edition, never one per activity).
  const covOf = (s: RichSource) => covText(s.coverageState);
  const groups = $derived.by(() => {
    const map = new Map<string, { issuer: string; edition: string; count: number; coverage: string; license: string; terms: string }>();
    for (const s of allSources) {
      const issuer = s.issuer ?? (s.synthetic ? "Market Window" : "");
      const key = `${issuer}|${s.edition}|${s.synthetic === true}|${s.license ?? ""}|${s.coverageState ?? ""}`;
      const g = map.get(key) ?? { issuer, edition: s.edition, count: 0, coverage: covOf(s), license: s.license ?? "", terms: s.termsUrl ?? "" };
      g.count += 1;
      map.set(key, g);
    }
    return [...map.values()];
  });
  const coverageParts = $derived.by(() => {
    const parts: string[] = [];
    if (syntheticSeen) parts.push(t.covFixture);
    if (officialSeen) parts.push(t.covOfficial);
    if (parts.length === 0) {
      const groupStates = groups.map((g) => g.coverage).filter((v) => v !== "");
      if (groupStates.length > 0) parts.push(...groupStates);
      else if (trialMember) parts.push(covText(trialMember.coverageState));
      else parts.push(t.covNone);
    }
    return [...new Set(parts)];
  });
  const statusRows = $derived.by(() => {
    if (!view) return [];
    const asOf = day(view.edition.asOf);
    const out: { key: string; source: string; status: string; date: string; testid: string | null }[] = [];
    if (syntheticSeen) out.push({ key: "fixture", source: t.statusSourceFixture, status: t.fixtureChip, date: asOf, testid: null });
    if (chemblSeen) out.push({ key: "official", source: t.statusSourceOfficial, status: t.officialChip, date: asOf, testid: null });
    if (registryDate) {
      out.push({ key: "registry", source: t.statusSourceTrials, status: t.registryChip, date: day(registryDate), testid: "registry-status" });
    } else if (trialMember) {
      out.push({
        key: "trials", source: t.statusSourceTrials, status: fill(t.trialChip, { state: covText(trialMember.coverageState) }),
        date: day(trialMember.asOf), testid: "trial-coverage",
      });
    }
    // Keep a source's exceptional coverage visible even when other sources exist.
    for (const g of groups) {
      if (![t.covPending, t.covUnavailable].includes(g.coverage)) continue;
      const source = g.issuer || t.notRecorded;
      const key = `coverage|${source}|${g.coverage}`;
      if (!out.some((row) => row.key === key)) out.push({ key, source, status: g.coverage, date: asOf, testid: null });
    }
    if (out.length === 0) {
      const seen = new Set<string>();
      for (const g of groups) {
        const source = g.issuer || t.notRecorded;
        const key = `${source}|${g.coverage}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ key, source, status: g.coverage, date: asOf, testid: null });
      }
    }
    return out;
  });

  let drawer = $state<{ heading: string; entries: DrawerEntry[]; trigger: HTMLElement | null } | null>(null);
  function openSource(event: Event, label: string, r: ProjectedRow) {
    drawer = { heading: label, entries: [{ label, sources: sourcesFor(r.sourceIds, allSources) }], trigger: event.currentTarget as HTMLElement };
  }
  const hasSource = (r: ProjectedRow) => sourcesFor(r.sourceIds, allSources).length > 0;

  $effect(() => {
    document.title = `${t.title} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });
</script>

<PageHeader title={t.title}>
  {#snippet pretitle()}
    {#if drugId}<nav class="crumb" aria-label={tr("crumbLabel")}><a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><span>{tr("railCase")}</span></nav>
    {:else}<p>{tr("railMarketPatents")}</p>{/if}
  {/snippet}
</PageHeader>
{#if drugId}
  <div class="case-bar mt">
    <p class="case-id"><code class="ident" lang="en">{drugName(drugId)}</code></p>
    <p class="small"><a href={`#/drug/${encodeURIComponent(drugId)}`}>{t.back}</a></p>
  </div>
{/if}

{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="scientific-unavailable">
    <p>{model.reason === "no-reader" ? t.noReader : `${t.failed} ${model.message}`}</p>
  </div>
{:else}
  {#if view && view.status !== "available"}
    <p class="notice" role="status">
      <svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
      {#if view.status === "incompatible" && lang === "th"}
        <span>รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก <span class="no-break">มุมมอง</span>นี้จึงปิดไว้</span>
      {:else}
        {view.status === "unavailable" ? t.statusUnavailable : view.status === "incompatible" ? t.statusIncompatible : t.statusPartial}
      {/if}
    </p>
  {/if}

  {#if view && (view.status === "available" || view.status === "partial")}
    {#if !drugId}
      <p class="empty panel mt" data-testid="scientific-nodrug">{t.noDrug}</p>
    {:else if rows.length === 0}
      <p class="empty panel mt" data-testid="scientific-empty">{t.empty}</p>
    {:else}
      <section class="panel answer" aria-labelledby="sc-ans-h">
        <div class="panel-head"><h2 id="sc-ans-h">{t.answerTitle}</h2><span class="panel-meta">{t.answerMeta}</span></div>
        <div class="panel-body">
          <dl class="rmeta">
            <div><dt>{t.summaryDate}</dt><dd>{day(view.edition.asOf)}</dd></div>
            <div><dt>{t.dsCoverage}</dt><dd>{coverageParts.join(" ")}</dd></div>
          </dl>
          <dl class="fb" data-testid="scientific-facts">
            {#if prepared}
              <div><dt>{t.factMech}<span class="sub">{t.factMechSub}</span></dt><dd class="fig">{mechanisms.length}</dd></div>
              {#each [["be", t.factBe], ["phase3", t.factPhase3]] as [group, label] (group)}
                {@const g = studyGroup(group)}
                <div><dt>{label}<span class="sub">{fill(t.factStudySub, { n: g.listed })}</span></dt><dd class="fig" data-fact={group}>{g.total.toLocaleString("en-US")}</dd></div>
              {/each}
            {:else}
            <div><dt>{t.factIdentities}<span class="sub">{t.factIdentitiesSub}</span></dt><dd class="fig">{idents.length}</dd></div>
            <div><dt>{t.factRoutes}<span class="sub">{t.factRoutesSub}</span></dt><dd class="fig">{routes.length}</dd></div>
            <div><dt>{t.factAssays}<span class="sub">{t.factAssaysSub}</span></dt><dd class="fig">{assays.length}</dd></div>
            <div><dt>{t.factTrials}<span class="sub">{fill(t.factTrialsSub, { n: trials.filter((x) => x.hasResults !== true).length })}</span></dt><dd class="fig">{trials.length}</dd></div>
            {/if}
          </dl>
          <p class="sep mt"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg><span>{t.boundary}</span></p>
        </div>
      </section>

      {#if statusRows.length > 0}
        <section class="status-section mt" aria-labelledby="sc-status-h">
          <h2 id="sc-status-h" class="subhead">{t.statusTitle}</h2>
          <table class="status-table">
            <caption class="sr-only">{t.statusTitle}</caption>
            <thead><tr>
              <th scope="col">{t.colStatusSource}</th><th scope="col">{t.colStatusState}</th><th scope="col">{t.colStatusDate}</th>
            </tr></thead>
            <tbody>
              {#each statusRows as row (row.key)}
                <tr>
                  <td data-label={t.colStatusSource}>{row.source}</td>
                  {#if row.testid}
                    <td data-label={t.colStatusState} data-testid={row.testid}>{row.status}</td>
                  {:else}
                    <td data-label={t.colStatusState}>{row.status}</td>
                  {/if}
                  <td data-label={t.colStatusDate}>{row.date}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </section>
      {/if}

      <details class="more howto mt">
        <summary>{t.howToRead}</summary>
        <div class="howto-body">
          <p>{prepared ? t.ledePrepared : t.lede}</p>
          <p>{prepared ? t.answerPrepared : t.answerSentence}</p>
        </div>
      </details>

      {#if idents.length > 0 || !prepared}
      <section class="panel mt5" aria-labelledby="sc-id-h">
        <div class="panel-head"><h2 id="sc-id-h">{t.identTitle}</h2><span class="panel-meta">{prepared ? t.identMetaPrepared : t.identMeta}</span></div>
        <div class="panel-body stackb">
          {#each datasets as ds (ds.synthetic)}
            <div class="dataset" data-testid="identity-group">
              <p class="gh">{ds.synthetic ? t.datasetFixture : isOfficial(ds.items) ? (prepared ? "ChEMBL 37" : t.datasetOfficial) : t.datasetOther}</p>
              <div class="idgrid">
                {#each ds.items as i (i.key)}
                  {@const parent = parentOf(i)}
                  <article class="idcard" data-molecule={i.moleculeId} data-role={i.parentId ? "salt" : "base"}>
                    <p class="idtop">
                      <span class="role-label">{i.parentId ? t.roleSalt : prepared ? t.roleParent : t.roleBase}</span>
                      {#if i.synthetic}<span class="status">{t.originFixture}</span>{/if}
                    </p>
                    <h3 lang="en">{i.name}</h3>
                    <dl class="kv">
                      <dt>{t.moleculeId}</dt><dd class="hash" lang="en">{i.moleculeId}</dd>
                      {#if i.moiety}<dt>{t.moiety}</dt><dd lang="en">{i.moiety}</dd>{/if}
                      {#if i.form}<dt>{t.formLabel}</dt><dd>{word(i.form)}</dd>{/if}
                    </dl>
                    <p class="rel small">
                      {#if i.parentId}
                        {parent ? fill(t.saltOf, { name: parent.name, id: i.parentId }) : fill(t.saltOfUnknown, { id: i.parentId })}
                      {:else}
                        {prepared ? t.parentNote : t.baseNote}
                      {/if}
                    </p>
                    {#if hasSource(i.row)}
                      <button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${i.name} ${i.moleculeId}` })} onclick={(e) => openSource(e, `${i.name} (${i.moleculeId})`, i.row)}>{t.colSource}</button>
                    {:else}<span class="small">{t.noRowSource}</span>{/if}
                  </article>
                {/each}
              </div>
            </div>
          {/each}
          {#if sharealike}<p class="small" data-testid="chembl-notice">{t.chemblNotice}</p>{/if}
        </div>
      </section>

      {/if}

      {#if prepared && idents.length > 0}
        <section class="panel mt5" aria-labelledby="sc-me-h" data-testid="mechanisms">
          <div class="panel-head"><h2 id="sc-me-h">{t.mechTitle}</h2><span class="panel-meta">{t.mechMeta}</span></div>
          {#if mechanisms.length === 0}
            <p class="empty">{t.noMech}</p>
          {:else}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: t.mechTitle })}>
              <table class="rows">
                <caption class="sr-only">{t.mechTitle}</caption>
                <thead><tr><th scope="col">{t.colMech}</th><th scope="col">{t.colAction}</th><th scope="col">{t.colMechTarget}</th><th scope="col">{t.colSource}</th></tr></thead>
                <tbody>
                  {#each mechanisms as m (m.id)}
                    <tr data-row={m.id}>
                      <td data-label={t.colMech}><span lang="en">{str(m.mechanism)}</span></td>
                      <td data-label={t.colAction}>{action(m.actionType)}</td>
                      <td data-label={t.colMechTarget}><span class="hash" lang="en">{str(m.targetId) || t.notRecorded}</span></td>
                      <td data-label={t.colSource}><button type="button" class="cite" aria-label={fill(t.sourceFor, { what: str(m.mechanism) })} onclick={(e) => openSource(e, str(m.mechanism), m)}>{t.colSource}</button></td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>
      {/if}

      {#if !prepared}
      <section class="panel mt5" aria-labelledby="sc-rt-h">
        <div class="panel-head"><h2 id="sc-rt-h">{t.routesTitle}</h2><span class="panel-meta">{t.routesMeta}</span></div>
        <div class="panel-body">
          <p class="small">{t.routeNote}</p>
          {#if routes.length === 0}
            <p class="empty">{t.notRecorded}</p>
          {:else}
            <div class="routes" data-testid="routes">
              {#each routes as rt (rt.key)}
                <section class="route" aria-label={routeName(rt.key)} data-route={rt.key}>
                  <h3>{routeName(rt.key)}</h3>
                  {#each rt.items as p (p.id)}
                    {@const linked = trialsAt(p)}
                    <article class="pres">
                      <p class="idtop">
                        <span class="status">{originOf(p)}</span>
                      </p>
                      <dl class="kv">
                        <dt>{t.strength}</dt><dd class="strong" lang="en">{str(p.strength) || t.notRecorded}</dd>
                        <dt>{t.form}</dt><dd>{str(p.form) ? word(str(p.form)) : t.notRecorded}</dd>
                        <dt>{t.identity}</dt><dd lang="en">{str(p.identity) || t.notRecorded}</dd>
                        {#if str(p.tradeName)}<dt>{t.brand}</dt><dd lang="en">{str(p.tradeName)}</dd>{/if}
                        {#if str(p.approvalDate)}<dt>{t.approved}</dt><dd>{day(str(p.approvalDate))}</dd>{/if}
                        {#if str(p.productKey)}<dt>{t.appKey}</dt><dd class="hash" lang="en">{str(p.productKey)}</dd>{/if}
                        <dt>{t.linkedTrials}</dt>
                        <dd>{#if linked.length}{#each linked as x (x.id)}<span class="hash" lang="en">{str(x.trialId) || x.id}</span> {/each}{:else}{t.noLinkedTrial}{/if}</dd>
                      </dl>
                      {#if hasSource(p)}
                        <button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${routeName(rt.key)} ${str(p.strength)}` })} onclick={(e) => openSource(e, `${routeName(rt.key)}, ${str(p.strength)}`, p)}>{t.colSource}</button>
                      {:else}<span class="small">{t.noRowSource}</span>{/if}
                    </article>
                  {/each}
                </section>
              {/each}
            </div>
          {/if}
        </div>
      </section>

      <section class="panel mt5" aria-labelledby="sc-as-h">
        <div class="panel-head"><h2 id="sc-as-h">{t.assaysTitle}</h2><span class="panel-meta">{t.assaysMeta}</span></div>
        <div class="panel-body stackb">
          {#if assayGroups.length === 0}
            <p class="empty">{t.noAssays}</p>
          {/if}
          {#each assayGroups as g (g.key)}
            {@const name = g.ident?.name ?? g.moleculeId}
            {@const n = limit(g)}
            <div class="agroup" data-molecule={g.moleculeId}>
              <h3><span lang="en">{fill(t.assaysFor, { name, id: g.moleculeId })}</span></h3>
              <p class="small">{fill(t.assaysCount, { n: g.items.length })}</p>
            </div>
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: fill(t.assaysFor, { name, id: g.moleculeId }) })}>
              <table class="rows" data-testid="assay-table" data-molecule={g.moleculeId}>
                <caption class="sr-only">{fill(t.assaysFor, { name, id: g.moleculeId })}</caption>
                <thead><tr>
                  <th scope="col">{t.colTarget}</th><th scope="col">{t.colAssay}</th><th scope="col">{t.colMeasure}</th>
                  <th scope="col" class="num">{t.colValue}</th><th scope="col">{t.colDoc}</th><th scope="col">{t.colSource}</th>
                </tr></thead>
                <tbody>
                  {#each g.items.slice(0, n) as r (r.id)}
                    {@const v = valueOf(r)}
                    <tr data-row={r.id}>
                      <td data-label={t.colTarget}><span lang="en">{str(r.target) || t.notRecorded}</span>{#if str(r.targetId)}<span class="small block hash" lang="en">{str(r.targetId)}</span>{/if}</td>
                      <td data-label={t.colAssay}><span class="hash" lang="en">{str(r.assayId) || t.notRecorded}</span><span class="small block">{t.assayType}: {str(r.assayType) ? typeName(str(r.assayType)) : t.notRecorded}</span></td>
                      <td data-label={t.colMeasure}><span lang="en">{str(r.standardType) || t.notRecorded}</span></td>
                      <td data-label={t.colValue} class="val num">
                        {#if v.none}<span class="status status-none" data-testid="assay-novalue">{v.text}</span>{:else}<b data-testid="assay-value" lang="en">{v.text}</b>{/if}
                      </td>
                      <td data-label={t.colDoc}><span class="hash" lang="en">{str(r.documentId) || t.notRecorded}</span></td>
                      <td data-label={t.colSource}>
                        {#if hasSource(r)}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${name} ${str(r.assayId) || r.id}` })} onclick={(e) => openSource(e, `${name}, ${str(r.assayId) || r.id}`, r)}>{t.colSource}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            {#if g.items.length > PAGE}
              <p class="pager">
                {#if n < g.items.length}<button type="button" class="btn btn-2 btn-sm" onclick={() => more(g)}>{fill(t.showMore, { n: Math.min(STEP, g.items.length - n) })}</button>{/if}
                {#if n > PAGE}<button type="button" class="btn btn-2 btn-sm" onclick={() => fewer(g)}>{t.showFewer}</button>{/if}
                <span class="small" aria-live="polite">{n} / {g.items.length}</span>
              </p>
            {/if}
          {/each}
        </div>
      </section>

      {/if}

      {#if registered.length > 0}<RegistryTrials trials={registered} {lang} onsource={openSource} />{/if}
      {#if otherTrials.length > 0 || registered.length === 0}
      <section class="panel mt5" aria-labelledby="sc-tr-h">
        <div class="panel-head"><h2 id="sc-tr-h">{t.trialsTitle}</h2><span class="panel-meta">{t.trialsMeta}</span></div>
        {#if otherTrials.length === 0}
          <p class="empty" data-testid="trials-empty">{t.noTrials}</p>
        {:else}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: t.trialsTitle })}>
            <table class="rows" data-testid="trial-table">
              <caption class="sr-only">{t.trialsTitle}</caption>
              <thead><tr>
                <th scope="col">{t.colTrial}</th><th scope="col">{t.colRoute}</th><th scope="col">{t.colDesign}</th><th scope="col">{t.colPop}</th>
                <th scope="col">{t.colEndpoint}</th><th scope="col">{t.colResults}</th><th scope="col">{t.colSource}</th>
              </tr></thead>
              <tbody>
                {#each otherTrials as x (x.id)}
                  {@const res = resultsOf(x)}
                  <tr data-row={x.id}>
                    <td data-label={t.colTrial}><span class="hash" lang="en">{str(x.trialId) || x.id}</span><span class="small block" lang="en">{str(x.identity)}</span></td>
                    <td data-label={t.colRoute}>{routeLabelOf(x)}</td>
                    <td data-label={t.colDesign}><span lang="en">{str(x.design) || t.notRecorded}</span></td>
                    <td data-label={t.colPop}><span lang="en">{str(x.population) || t.notRecorded}</span></td>
                    <td data-label={t.colEndpoint}><span lang="en">{str(x.endpoint) || t.notRecorded}</span></td>
                    <td data-label={t.colResults}>
                      {#if res === "none"}
                        <span class="status status-warn" data-testid="no-results"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.noResults}</span>
                        <span class="small block">{t.noResultsSub}</span>
                        <span class="small block" data-testid="rd-task"><b>{t.rdTask}:</b> {rdText}</span>
                      {:else if res === "posted"}
                        <span class="status status-observed"><svg class="icon" aria-hidden="true"><use href="#i-check" /></svg>{t.hasResults}</span>
                        <span class="small block">{t.hasResultsSub}</span>
                      {:else}
                        <span class="status status-warn"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.resultsUnknown}</span>
                        <span class="small block">{t.noResultsSub}</span>
                      {/if}
                    </td>
                    <td data-label={t.colSource}>
                      {#if hasSource(x)}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: str(x.trialId) || x.id })} onclick={(e) => openSource(e, str(x.trialId) || x.id, x)}>{t.colSource}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </section>

      {/if}

      <section class="panel mt5" aria-labelledby="sc-ft-h">
        <div class="panel-head"><h2 id="sc-ft-h">{t.feasTitle}</h2><span class="panel-meta">{t.feasMeta}</span></div>
        <div class="panel-body">
          <p>{t.feasBody}</p>
          {#if feasibility}
            <p class="sep mt" data-testid="feasibility-task"><svg class="icon" aria-hidden="true"><use href="#i-flask" /></svg>
              <span><b>{t.rdTask}:</b> {taskText(feasibility.id, feasibility.label)}{#if feasibility.owner}. {t.feasOwner}: <span lang="en">{feasibility.owner}</span>{/if}</span></p>
          {:else}
            <p class="small mt">{t.feasNone}</p>
          {/if}
        </div>
      </section>
    {/if}

    <details class="more basis mt">
      <summary>{t.basisTitle}</summary>
      <p class="small">{t.edition}: <code>{view.edition.id}</code>, {t.asOf} <code>{view.edition.asOf}</code></p>
      <h3 class="cov">{t.tasksTitle}</h3>
      {#if view.openTasks.length === 0}
        <p class="small">{t.noTasks}</p>
      {:else}
        <ul class="plainlist">{#each view.openTasks as tk (tk.id)}<li>{taskText(tk.id, tk.label)}{#if tk.owner} (<span lang="en">{tk.owner}</span>){/if}</li>{/each}</ul>
      {/if}
      {#if trialMember && !registryDate}
        <h3 class="cov">{t.memberTitle}</h3>
        <p class="small" data-testid="trial-member-line">{fill(t.memberLine, { issuer: trialMember.issuer, state: covText(trialMember.coverageState), d: trialMember.asOf })}
          {#if trialMember.termsUrl}<ExtLink href={trialMember.termsUrl}>{t.memberTerms}</ExtLink>{/if}</p>
      {/if}
      {#if groups.length === 0}
        <p class="small">{t.noSources}</p>
      {:else}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: t.basisTitle })}>
          <table>
            <caption class="sr-only">{t.basisTitle}</caption>
            <thead><tr><th scope="col">{t.dsIssuer}</th><th scope="col">{t.dsEdition}</th><th scope="col" class="num">{t.dsCount}</th><th scope="col">{t.dsLicense}</th><th scope="col">{t.dsCoverage}</th></tr></thead>
            <tbody>
              {#each groups as g (g.issuer + g.edition + g.coverage)}
                <tr><td lang="en">{g.issuer || t.notRecorded}</td><td lang="en">{g.edition}</td><td class="num">{g.count}</td><td>{#if g.license}<span lang="en">{g.license}</span>{:else}{t.covNone}{/if}{#if g.terms} (<ExtLink href={g.terms}>{t.memberTerms}</ExtLink>){/if}</td><td>{g.coverage}</td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </details>
  {/if}
{/if}

<SourceDrawer open={drawer !== null} {lang} heading={drawer?.heading ?? ""} entries={drawer?.entries ?? []} trigger={drawer?.trigger ?? null} onclose={() => (drawer = null)} />

<style>
  .twrap { overflow-x: auto; }
  .twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .block { display: block; }
  .mt5 { margin-top: var(--s5); }
  .panel-meta { font-size: var(--t-md); }
  .small { font-size: var(--t-md); }
  .hash, code, .ident { overflow-wrap: anywhere; word-break: break-word; }
  .notice { margin-top: var(--s4); display: flex; gap: var(--s2); align-items: flex-start; padding: 10px 12px; border: 1px solid var(--amber-line); background: var(--amber-bg); color: var(--amber); border-radius: var(--r-control); font-weight: 700; font-size: var(--t-md); max-width: 80ch; }
  .notice .icon { flex: none; margin-top: 3px; }
  .no-break { white-space: nowrap; }
  .answer { margin-top: var(--s5); }
  .sep { display: flex; gap: var(--s2); align-items: flex-start; max-width: 80ch; padding: 10px 12px; border: 1px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); font-size: var(--t-md); }
  .sep .icon { flex: none; margin-top: 3px; }
  .case-bar { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--s2) var(--s4); padding: 0 0 var(--s3); border-bottom: 1px solid var(--line); }
  .case-id { margin: 0; }
  .case-id .ident { font-size: var(--t-lg); font-weight: 700; color: var(--head); }

  /* Record summary: date and coverage above the ruled counts. */
  .rmeta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s2) var(--s5); margin: 0 0 var(--s4); padding: 0 0 var(--s3); border-bottom: 1px solid var(--line); }
  .rmeta > div { min-width: 0; }
  .rmeta dt { font-size: var(--t-md); font-weight: 600; color: var(--muted); }
  .rmeta dd { margin: 2px 0 0; font-size: var(--t-md); font-weight: 600; color: var(--head); }

  .subhead { font-size: var(--t-lg); color: var(--head); margin: 0 0 var(--s2); }
  .status-table { width: 100%; border-collapse: collapse; border-top: 2px solid var(--head); border-bottom: 1px solid var(--line); }
  table.status-table th, table.status-table td { padding: 10px 12px; text-align: left; vertical-align: top; font-size: var(--t-md); }
  .status-table th { font-weight: 700; color: var(--head); border-bottom: 1px solid var(--line); }
  .status-table td { border-bottom: 1px solid var(--line); }
  .status-table tr:last-child td { border-bottom: 0; }
  .status-table th:first-child, .status-table td:first-child { width: 28%; }
  .status-table th:last-child, .status-table td:last-child { width: 1%; white-space: nowrap; font-variant-numeric: tabular-nums; }

  .howto { border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
  .howto summary { cursor: pointer; font-size: var(--t-md); font-weight: 700; color: var(--head); min-height: 32px; padding: 4px 0; }
  .howto-body { max-width: 80ch; padding-top: var(--s2); display: grid; gap: var(--s2); }
  .howto-body p { margin: 0; font-size: var(--t-md); }
  .basis summary { font-size: var(--t-md); }
  .plainlist li { padding: 2px 0; overflow-wrap: anywhere; }
  .cov { font-size: var(--t-md); color: var(--head); margin-top: var(--s3); }
  .basis code { font-size: var(--t-xs); overflow-wrap: anywhere; }
  .cite { white-space: nowrap; font-size: var(--t-md); min-height: 32px; line-height: 32px; }
  .stackb { display: grid; gap: var(--s4); }

  /* Facts box: ruled definition rows opened by a 2px navy rule. */
  .fb { margin-top: var(--s4); border-top: 2px solid var(--head); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--s5); }
  .fb > div { display: flex; justify-content: space-between; align-items: baseline; gap: var(--s3); padding: 10px 0; border-bottom: 1px solid var(--line); min-width: 0; }
  .fb dt { font-weight: 600; color: var(--ink); font-size: var(--t-md); min-width: 0; overflow-wrap: anywhere; }
  .fb .sub { display: block; font-size: var(--t-md); font-weight: 400; color: var(--muted); }
  .fb .fig { font-size: var(--t-lg); font-weight: 700; color: var(--head); font-variant-numeric: tabular-nums; text-align: right; }

  .gh { font-size: var(--t-md); font-weight: 700; color: var(--muted); margin-bottom: var(--s2); }
  .idgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: var(--s3); }
  .idcard, .pres { display: grid; gap: var(--s2); align-content: start; min-width: 0; padding: var(--s3); border: 1px solid var(--line); border-radius: var(--r-control); background: var(--surface); }
  .idcard .cite { justify-self: start; }
  .idcard h3 { font-size: var(--t-md); color: var(--head); overflow-wrap: anywhere; }
  .idtop { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s2) var(--s3); }
  .role-label { font-size: var(--t-md); font-weight: 700; color: var(--head); }
  .status { display: inline-flex; align-items: center; gap: 5px; font-size: var(--t-md); font-weight: 600; line-height: 1.45; color: var(--ink); background: none; border: 0; border-radius: 0; padding: 0; }
  .status .icon { width: 16px; height: 16px; flex: none; }
  .status-warn { color: var(--amber); }
  .status-observed { color: var(--green); }
  .status-none { font-weight: 400; color: var(--muted); }
  .rel { max-width: 48ch; }
  .kv { display: grid; grid-template-columns: minmax(110px, 36%) minmax(0, 1fr); gap: 6px var(--s3); font-size: var(--t-md); }
  .kv dt { color: var(--muted); font-size: var(--t-md); font-weight: 600; }
  .kv dd { margin: 0; overflow-wrap: anywhere; min-width: 0; }
  .kv .strong { font-weight: 700; color: var(--head); }

  .routes { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: var(--s4); margin-top: var(--s3); align-items: start; }
  .route { display: grid; gap: var(--s3); min-width: 0; padding: var(--s3); border: 1.5px solid var(--ctl); border-radius: var(--r-panel); }
  .route h3 { font-size: var(--t-md); color: var(--head); }

  .agroup h3 { font-size: var(--t-md); color: var(--head); overflow-wrap: anywhere; }
  .val { min-width: 130px; }
  .rows td { min-width: 0; }
  .rows th.num, .rows td.num, table th.num, table td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .pager { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); }
  .pager .btn { font-size: var(--t-md); min-height: 36px; padding: 0 12px; }

  @media (max-width: 760px) { .fb, .rmeta { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 640px) {
    .rows thead, .status-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td,
    .status-table, .status-table tbody, .status-table tr, .status-table td { display: block; width: 100%; }
    .rows tr, .status-table tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows td, .status-table td { border: 0; padding: 4px var(--s4); text-align: left; }
    .status-table th:first-child, .status-table td:first-child,
    .status-table th:last-child, .status-table td:last-child { width: 100%; white-space: normal; }
    .rows th.num, .rows td.num, table th.num, table td.num { text-align: left; }
    .rows td::before, .status-table td::before { content: attr(data-label); display: block; font-size: var(--t-md); font-weight: 700; color: var(--muted); }
    .idgrid, .routes { grid-template-columns: minmax(0, 1fr); }
    .kv { grid-template-columns: minmax(0, 1fr); }
  }
</style>
