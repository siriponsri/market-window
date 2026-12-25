<script lang="ts">
  import { tick } from "svelte";
  import SourceCell from "../SourceCell.svelte";
  import { sourceName } from "../../../lib/sourceNames.ts";
  import PageHeader from "../../PageHeader.svelte";
  import PaperLinks from "../../papers/PaperLinks.svelte";
  import type { ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "../a/ModuleHost.svelte";
  import { formatDay } from "../../../lib/dates.ts";
  import { drugHash, drugName, returnToOverview, tr } from "../../../lib/state.svelte.ts";
  import Documents from "../../Documents.svelte";
  import ExtLink from "../../ExtLink.svelte";
  import SourceDrawer, { sourcesFor, type DrawerEntry, type RichSource } from "./SourceDrawer.svelte";

  let { model, lang, drugId, target = "", onaction, onscope, evidenceCutoff }: ViewProps = $props();

  const DISCLAIMER = { en: "Decision support only. Qualified counsel determines freedom to operate.", th: "ใช้สนับสนุนการตัดสินใจเท่านั้น ที่\u2060ปรึกษา\u2060กฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)" };

  const S = {
    en: {
      yourName: "Your name",
      nameHelp: "This name is declared on this device. Your identity is unverified.",
      nameRequired: "Enter your name to continue.",
      nameInvalid: "Enter a name of 1 to 80 characters.",
      flag: "Flag an issue",
      unflag: "Resolve flag",
      reasonFlagged: "Resolve the flag before verifying or locking this row.",
      signoff: "Sign off",
      editSignoff: "Update sign-off",
      statusFlagged: "Issue flagged",
      flaggedBy: "Flagged by {who}, {d}",
      signedBy: "Signed off by {who}, {d}",
      notRecorded: "Name and time were not recorded.",
      reason: "Reason for flagging",
      question: "Question reviewed",
      recipient: "Who will receive this review?",
      gaps: "What is still open?",
      reasonLength: "Enter 3 to 500 characters.",
      signoffLength: "Enter 1 to 500 characters.",
      saveReview: "Save record",
      cancelReview: "Cancel",
      saveFailed: "Could not save this action. Try again.",
    rowChanged: "This row changed after you opened it. It now shows the latest record. Check it, then save again.",
      done_flag: "Issue flagged",
      done_unflag: "Flag resolved",
      done_signoff: "Sign-off saved",
      title: "FTO Workspace",
      lede: "A review table for scarce freedom-to-operate evaluators. Each row is one product feature for one intended act and territory, with the original claim text, its parent and a dated status. A person assigns, verifies and locks each row. The page never states a conclusion.",
      answerTitle: "Review state",
      answerMeta: "Counts of listed rows",
      answerSentence: "A row is verified for its own scope and then locked to that revision. When a source changes, only the rows that depend on it reopen. Other rows keep their review.",
      fixtureChip: "Fixture rows present (synthetic spans are labelled)",
      back: "Back to the dossier",
      factRows: "Rows in the table",
      factRowsSub: "one row per feature and scope",
      factDone: "Verified or locked",
      factDoneSub: "for the scope and revision shown",
      factOpen: "Waiting on a lookup or evidence",
      factOpenSub: "claim text, matching evidence or national record",
      factReopen: "Reopened for review",
      factReopenSub: "needs a new verification",
      reopenTitle: "Rows reopened for review",
      reopenBody: "Each of these rows needs a new verification. The other {n} rows keep their current state.",
      referralShortcut: "Export the unresolved Thai referral",
      scopeTitle: "Evidence date",
      scopeHelp: "Show the review as the evidence stood on an earlier date. When you return to the current evidence, rows whose source changed since then reopen.",
      scopeLabel: "Show the review as of",
      scopeHint: "Format yyyy-mm-dd",
      scopeApply: "Show this date",
      scopeReset: "Back to current evidence",
      scopeCurrent: "Showing the current evidence, as of {d}.",
      scopeEarlier: "Showing an earlier snapshot, as of {d}. Review actions are off while an earlier date is shown.",
      scopeInvalid: "Enter a date as yyyy-mm-dd.",
      tableTitle: "Review table",
      tableMeta: "Columns: act and territory, feature, original claim, parent, dated status, reviewer, review action",
      tableRegion: "{what}. Scroll sideways to read every column.",
      colAct: "Intended act and territory",
      colFeature: "Feature",
      colClaim: "Original claim number and span",
      colParent: "Parent",
      colStatus: "Dated status",
      colReviewer: "Reviewer",
      colAction: "Review action",
      act_manufacture: "Manufacture",
      actionLabel: "Act",
      territory: "Territory",
      form: "Form",
      route: "Route",
      claim: "Claim",
      claimNone: "Not a claim row. This is a comparison of scope.",
      claimMissing: "The claim text for this patent is not in our source yet. Read it in the official USPTO record.",
      claimNoneThai: "Not a claim row. This is a national record lookup.",
      origLang: "Original text, English",
      fictionalSpan: "Fictional span",
      noParent: "No parent claim",
      parentNeeded: "Parent lookup needed",
      parentNeededSub: "The text of claim {n} is not in the evidence, so this row cannot be verified.",
      parentOk: "Claim {n}, text available",
      notApplicable: "Not applicable",
      statusUnreviewed: "Unreviewed",
      statusVerified: "Verified for this scope",
      statusLocked: "Locked",
      statusReopened: "Reopened for review",
      statusRejected: "Rejected as support",
      statusParent: "Parent lookup needed",
      statusClaim: "Claim text needed",
      statusUnresolved: "Unresolved, for counsel",
      statusOther: "Status as recorded",
      dsOriginal: "original comparison entry",
      dsSuperseding: "superseding comparison entry",
      dsScope: "application scope comparison",
      dsUnresolved: "unresolved",
      dsListed: "Expiry listed by the US FDA",
      dsNotSearched: "Thai record not searched yet",
      listedAs: "Listed as",
      type_substance: "drug substance",
      type_product: "drug product",
      type_use: "method of use",
      type_none: "no type given by the FDA",
      shortened: "Shortened. Read the full claim at the source.",
      drawingNote: "[drawing] marks a structure or figure shown in the original. Some drawings may have no mark.",
      usNote: "The United States rows come from the FDA Orange Book. They are not Thai patents. The Orange Book leaves out manufacturing process patents and most biological products, so a short list does not mean there are no other patents.",
      showMore: "Show {n} more",
      shownOf: "Showing {a} of {n}",
      indexTitle: "Choose a drug to review",
      indexMeta: "{n} drugs with an unexpired US listing",
      indexFilter: "Find a drug by name",
      indexNone: "No drug matches this name.",
      colDrug: "Drug",
      colPatents: "US patents listed",
      colFirst: "First expiry",
      colLast: "Last expiry",
      colReviewed: "Verified or locked",
      edition: "Evidence edition",
      dated: "Dated",
      assigned: "Assigned to",
      verifiedBy: "Verified by {who}, {d}",
      lockedBy: "Locked by {who}, {d}",
      notVerified: "Not verified",
      role: "Role for this row",
      roleAnalyst: "Patent analyst",
      roleRegulatory: "Regulatory affairs",
      roleCounsel: "Counsel",
      next: "Next step",
      nextVerify: "Verify against the original span",
      nextLock: "Lock the verified row",
      nextParent: "Look up the parent claim",
      nextClaim: "Look up the claim text",
      nextEvidence: "Find evidence for the intended presentation",
      nextThai: "Look up the Thai record with the national authority",
      nextNone: "None",
      assign: "Assign",
      verify: "Verify",
      lock: "Lock",
      exportReferral: "Export referral",
      working: "Working",
      reasonVerifyLocked: "Verify is complete for this locked revision.",
      reasonVerified: "Already verified for this scope.",
      reasonRejected: "Cannot verify: the evidence is for another presentation.",
      reasonParent: "Cannot verify: the parent claim text is missing.",
      reasonClaim: "Cannot verify: there is no claim text to check.",
      reasonUnresolved: "Cannot verify: the national record is unresolved.",
      reasonLock: "Lock is disabled until this revision is verified.",
      reasonNoReferral: "No outstanding referral on this row.",
      reasonLocked: "Locked to this revision.",
      done_verify: "Verified for this scope: {what}",
      done_lock: "Locked: {what}",
      done_assign: "Assigned: {what}",
      rejTitle: "Rejected as tablet support",
      rejBody: "The intended presentation is {form}, {route}. The evidence concerns the {ev} route, so it does not support this feature. Both sources stay attached.",
      rejSources: "Both sources",
      pub: "Published",
      refTitle: "Referral preview",
      refMeta: "Local preview, nothing is sent",
      refUnresolved: "Unresolved task",
      refOwner: "Owner",
      refScope: "Scope",
      refStatus: "Status",
      refEdition: "Edition",
      refEvidence: "Evidence edition",
      refSources: "Sources",
      refSynthetic: "Contains a fictional fixture row",
      refClose: "Close preview",
      refCopy: "Copy as text",
      refCopied: "Copied",
      refCopyFailed: "Copy was blocked by the browser. Select the text instead.",
      source: "Source",
      sourceFor: "Source for {what}",
      noRowSource: "No source",
      tasksTitle: "Open tasks",
      noTasks: "No open task for this view.",
      basisTitle: "Edition and sources",
      asOf: "as of",
      sourceHead: "Source",
      locatorHead: "Locator",
      noSources: "No source is listed for this view.",
      empty: "No FTO review rows for this scope and evidence date. Nothing is estimated.",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of the FTO review evidence is available for this edition.",
      noReader: "The FTO reader is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "FTO Workspace could not be read.",
      loading: "Loading FTO Workspace",
      errorFor: "Could not apply the action",
      leadTitle: "Scope and counsel review",
      leadScope: "Scope: {drug}, {n} rows. Intended act: {act}. Territory: {territory}.",
      leadDrugUnknown: "this product",
      leadEvidence: "Evidence edition {id}, as of {d}.",
      leadEarlier: "Showing an earlier snapshot as of {d}. Evidence edition {id}.",
      counselLabel: "Counsel and referral",
      counselReferral: "Counsel review needed. The Thai record row is unresolved and a referral is ready for export. Referral owner: {who}. Nothing has been sent yet.",
      counselPreviewOpen: "Referral preview is open. Referral owner: {who}. Nothing has been sent yet.",
      counselNoReferral: "Counsel review needed. The Thai record row is unresolved, and no referral task is open for this row. Assigned owner: {who}.",
      counselUnresolved: "{n} rows are unresolved and need counsel review.",
      counselReopened: "No row is marked unresolved. {n} reopened rows need a new verification.",
      counselOpen: "No row is marked unresolved. {n} rows have an open issue or need more evidence.",
      counselDone: "No row is marked unresolved. All {n} rows are verified or locked for the scope shown. Counsel still decides freedom to operate.",
      counselNote: "Qualified counsel determines freedom to operate. This page records review state and never states a legal conclusion.",
      incompatibleState: "Evidence state: incompatible",
      incompatTitle: "Incompatible evidence",
      incompatBody: "{n} rows were rejected as support for this scope. The table gives the reason for each row.",
      incompatStateLabel: "State: rejected as support.",
      reviewReopened: "Review reopened rows",
      statusCode: "Recorded code",
    },
    th: {
      yourName: "ชื่อของคุณ",
      nameHelp: "ชื่อที่กรอกเป็นชื่อที่คุณระบุบนอุปกรณ์นี้ ระบบไม่ได้ยืนยันตัวตน",
      nameRequired: "กรอกชื่อของคุณก่อนดำเนินการต่อ",
      nameInvalid: "กรอกชื่อความยาว 1 ถึง 80 ตัวอักษร",
      flag: "แจ้งปัญหา",
      unflag: "ปิดประเด็น",
      reasonFlagged: "ปิดประเด็นก่อนยืนยันหรือล็อกแถวนี้",
      signoff: "ลงชื่อรับรองการตรวจ",
      editSignoff: "แก้ไขการลงชื่อ",
      statusFlagged: "มีประเด็นค้าง",
      flaggedBy: "{who} แจ้งปัญหาเมื่อ {d}",
      signedBy: "{who} ลงชื่อรับรองการตรวจเมื่อ {d}",
      notRecorded: "ไม่มีการบันทึกชื่อและเวลา",
      reason: "เหตุผลที่แจ้งปัญหา",
      question: "คำถามที่ตรวจสอบ",
      recipient: "ใครเป็นผู้รับผลการตรวจ",
      gaps: "ยังมีประเด็นใดค้างอยู่",
      reasonLength: "กรอกข้อความความยาว 3 ถึง 500 ตัวอักษร",
      signoffLength: "กรอกข้อความความยาว 1 ถึง 500 ตัวอักษร",
      saveReview: "บันทึกผลการตรวจ",
      cancelReview: "ยกเลิก",
      saveFailed: "บันทึกไม่สำเร็จ โปรดลองอีกครั้ง",
    rowChanged: "มีการแก้ไขแถวนี้หลังจากที่คุณเปิดหน้า ตอนนี้แสดงข้อมูลล่าสุดแล้ว โปรดตรวจสอบก่อนบันทึกอีกครั้ง",
      done_flag: "บันทึกประเด็นแล้ว",
      done_unflag: "ปิดประเด็นแล้ว",
      done_signoff: "บันทึกการลงชื่อแล้ว",
      title: "พื้นที่ทำงาน FTO",
      lede: "ตารางตรวจสอบสำหรับผู้ประเมินเสรีภาพในการดำเนินการ (FTO) ที่มีจำกัด แต่ละแถวคือคุณลักษณะผลิตภัณฑ์หนึ่งอย่างสำหรับการกระทำและดินแดนที่ตั้งใจไว้ พร้อมข้อความข้อถือสิทธิเดิม ข้อถือสิทธิแม่ และสถานะที่ระบุวันที่ ผู้ตรวจมอบหมาย ยืนยัน และล็อกทีละแถว หน้านี้ไม่ระบุข้อสรุปใด",
      answerTitle: "สถานะการตรวจ",
      answerMeta: "จำนวนแถวที่แสดง",
      answerSentence: "แถวหนึ่งได้รับการยืนยันภายในขอบเขตของตนเอง แล้วล็อกไว้กับฉบับนั้น เมื่อแหล่งข้อมูลเปลี่ยน จะเปิดซ้ำเฉพาะแถวที่พึ่งพาแหล่งนั้น แถวอื่นยังคงผลการตรวจเดิม",
      fixtureChip: "มีแถวตัวอย่างสมมติ (ข้อความสมมติมีป้ายกำกับ)",
      back: "กลับไปแฟ้มข้อมูลยา",
      factRows: "แถวในตาราง",
      factRowsSub: "หนึ่งแถวต่อหนึ่งคุณลักษณะและขอบเขต",
      factDone: "ยืนยันแล้วหรือล็อกแล้ว",
      factDoneSub: "ตามขอบเขตและฉบับที่แสดง",
      factOpen: "รอการค้นหาหรือหลักฐาน",
      factOpenSub: "ข้อความข้อถือสิทธิ หลักฐานที่ตรงกัน หรือระเบียนของชาติ",
      factReopen: "เปิดให้ตรวจใหม่",
      factReopenSub: "ต้องยืนยันใหม่",
      reopenTitle: "แถวที่ต้องตรวจใหม่",
      reopenBody: "แถวเหล่านี้ต้องยืนยันใหม่ อีก {n} แถวยังอยู่ในสถานะเดิม",
      referralShortcut: "ส่งออกใบส่งต่อเรื่องไทยที่ยังไม่ได้ข้อสรุป",
      scopeTitle: "วันที่ของหลักฐาน",
      scopeHelp: "ดูการตรวจตามหลักฐานที่มีอยู่ ณ วันที่ก่อนหน้า เมื่อกลับมาที่หลักฐานปัจจุบัน แถวที่แหล่งข้อมูลเปลี่ยนไปนับจากวันนั้นจะเปิดซ้ำ",
      scopeLabel: "ดูการตรวจ ณ วันที่",
      scopeHint: "รูปแบบ yyyy-mm-dd",
      scopeApply: "แสดงวันที่นี้",
      scopeReset: "กลับไปหลักฐานปัจจุบัน",
      scopeCurrent: "กำลังแสดงหลักฐานปัจจุบัน ณ วันที่ {d}",
      scopeEarlier: "กำลังแสดงภาพรวมก่อนหน้า ณ วันที่ {d} ขณะดูข้อมูลย้อนหลังจะแก้ไขผลการตรวจไม่ได้",
      scopeInvalid: "กรอกวันที่ในรูปแบบ yyyy-mm-dd",
      tableTitle: "ตารางตรวจสอบ",
      tableMeta: "คอลัมน์: การกระทำและดินแดน คุณลักษณะ ข้อถือสิทธิเดิม ข้อถือสิทธิแม่ สถานะตามวันที่ ผู้ตรวจ การดำเนินการตรวจ",
      tableRegion: "{what} เลื่อนไปทางข้างเพื่ออ่านทุกคอลัมน์",
      colAct: "การกระทำที่ตั้งใจและดินแดน",
      colFeature: "คุณลักษณะ",
      colClaim: "เลขข้อถือสิทธิเดิมและข้อความ",
      colParent: "ข้อถือสิทธิแม่",
      colStatus: "สถานะตามวันที่",
      colReviewer: "ผู้ตรวจ",
      colAction: "การดำเนินการตรวจ",
      act_manufacture: "ผลิต",
      actionLabel: "การกระทำ",
      territory: "ดินแดน",
      form: "รูปแบบยา",
      route: "ทางให้ยา",
      claim: "ข้อถือสิทธิ",
      claimNone: "ไม่ใช่แถวข้อถือสิทธิ เป็นการเทียบขอบเขต",
      claimMissing: "แหล่งข้อมูลของเรายังไม่มีข้อความข้อถือสิทธิของสิทธิบัตรนี้ โปรดอ่านจากบันทึกทางการของ USPTO",
      claimNoneThai: "ไม่ใช่แถวข้อถือสิทธิ เป็นการค้นระเบียนของชาติ",
      origLang: "ข้อความเดิม ภาษาอังกฤษ",
      fictionalSpan: "ข้อความสมมติ",
      noParent: "ไม่มีข้อถือสิทธิแม่",
      parentNeeded: "ต้องค้นข้อถือสิทธิแม่",
      parentNeededSub: "ไม่มีข้อความของข้อถือสิทธิที่ {n} ในหลักฐาน จึงยืนยันแถวนี้ไม่ได้",
      parentOk: "ข้อถือสิทธิที่ {n} มีข้อความแล้ว",
      notApplicable: "ไม่เกี่ยวข้อง",
      statusUnreviewed: "ยังไม่ได้ตรวจ",
      statusVerified: "ยืนยันแล้วตามขอบเขตนี้",
      statusLocked: "ล็อกแล้ว",
      statusReopened: "เปิดให้ตรวจใหม่",
      statusRejected: "ไม่รับเป็นหลักฐานสนับสนุน",
      statusParent: "ต้องค้นข้อถือสิทธิแม่",
      statusClaim: "ต้องหาข้อความข้อถือสิทธิ",
      statusUnresolved: "ยังไม่ได้ข้อสรุป ส่งที่\u2060ปรึกษา\u2060กฎหมาย",
      statusOther: "สถานะตามที่บันทึก",
      dsOriginal: "รายการเปรียบเทียบเดิม",
      dsSuperseding: "รายการเปรียบเทียบที่แทนที่",
      dsScope: "การเปรียบเทียบขอบเขตใบสมัคร",
      dsUnresolved: "ยังไม่ได้ข้อสรุป",
      dsListed: "วันหมดอายุตามรายการของ FDA สหรัฐฯ",
      dsNotSearched: "ยังไม่ได้ค้นระเบียนไทย",
      listedAs: "ประเภทในรายการ",
      type_substance: "ตัวยาสำคัญ",
      type_product: "ผลิตภัณฑ์ยา",
      type_use: "วิธีใช้",
      type_none: "FDA ไม่ได้ระบุประเภท",
      shortened: "ข้อความถูกย่อ อ่านฉบับเต็มได้ที่แหล่งข้อมูล",
      drawingNote: "[drawing] คือตำแหน่งของภาพโครงสร้างหรือรูปในต้นฉบับ บางภาพอาจไม่มีเครื่องหมายนี้",
      usNote: "แถวของสหรัฐอเมริกามาจาก Orange Book ของ FDA ไม่ใช่สิทธิบัตรไทย และ Orange Book ไม่รวมสิทธิบัตรกรรมวิธีการผลิตกับยาชีววัตถุส่วนใหญ่ รายการที่สั้นจึงไม่ได้แปลว่าไม่มีสิทธิบัตรอื่น",
      showMore: "แสดงเพิ่มอีก {n} รายการ",
      shownOf: "แสดง {a} จาก {n} รายการ",
      indexTitle: "เลือกยาที่ต้องการตรวจ",
      indexMeta: "{n} ตัวยาที่มีรายการสิทธิบัตรสหรัฐฯ ซึ่งยังไม่หมดอายุ",
      indexFilter: "ค้นหายาจากชื่อ",
      indexNone: "ไม่พบยาที่ตรงกับชื่อนี้",
      colDrug: "ยา",
      colPatents: "สิทธิบัตรสหรัฐฯ ในรายการ",
      colFirst: "หมดอายุแรกสุด",
      colLast: "หมดอายุหลังสุด",
      colReviewed: "ยืนยันหรือล็อกแล้ว",
      edition: "รุ่นหลักฐาน",
      dated: "ลงวันที่",
      assigned: "มอบหมายให้",
      verifiedBy: "ยืนยันโดย {who} เมื่อ {d}",
      lockedBy: "ล็อกโดย {who} เมื่อ {d}",
      notVerified: "ยังไม่ได้ยืนยัน",
      role: "บทบาทสำหรับแถวนี้",
      roleAnalyst: "นักวิเคราะห์สิทธิบัตร",
      roleRegulatory: "งานกำกับดูแลด้านทะเบียน",
      roleCounsel: "ที่\u2060ปรึกษา\u2060กฎหมาย",
      next: "ขั้นตอนถัดไป",
      nextVerify: "ยืนยันเทียบกับข้อความเดิม",
      nextLock: "ล็อกแถวที่ยืนยันแล้ว",
      nextParent: "ค้นข้อถือสิทธิแม่",
      nextClaim: "ค้นข้อความข้อถือสิทธิ",
      nextEvidence: "หาหลักฐานสำหรับรูปแบบผลิตภัณฑ์ที่ตั้งใจไว้",
      nextThai: "ค้นระเบียนของไทยกับหน่วยงานของชาติ",
      nextNone: "ไม่มี",
      assign: "มอบหมาย",
      verify: "ยืนยัน",
      lock: "ล็อก",
      exportReferral: "ส่งออกใบส่งต่อ",
      working: "กำลังดำเนินการ",
      reasonVerifyLocked: "ยืนยันและล็อกข้อมูลฉบับนี้แล้ว",
      reasonVerified: "ยืนยันตามขอบเขตนี้แล้ว",
      reasonRejected: "ยืนยันไม่ได้: หลักฐานเป็นของรูปแบบผลิตภัณฑ์อื่น",
      reasonParent: "ยืนยันไม่ได้: ไม่มีข้อความของข้อถือสิทธิแม่",
      reasonClaim: "ยืนยันไม่ได้: ไม่มีข้อความข้อถือสิทธิให้ตรวจ",
      reasonUnresolved: "ยืนยันไม่ได้: ระเบียนของชาติยังไม่ได้ข้อสรุป",
      reasonLock: "ปุ่มล็อกใช้ไม่ได้จนกว่าจะยืนยันฉบับนี้",
      reasonNoReferral: "แถวนี้ไม่มีงานส่งต่อที่ค้างอยู่",
      reasonLocked: "ล็อกไว้กับฉบับนี้แล้ว",
      done_verify: "ยืนยันตามขอบเขตนี้แล้ว: {what}",
      done_lock: "ล็อกแล้ว: {what}",
      done_assign: "มอบหมายแล้ว: {what}",
      rejTitle: "ไม่รับเป็นหลักฐานสนับสนุนยาเม็ด",
      rejBody: "รูปแบบผลิตภัณฑ์ที่ตั้งใจไว้คือ {form} {route} แต่หลักฐานเกี่ยวกับ{ev} จึงไม่สนับสนุนคุณลักษณะนี้ แนบแหล่งข้อมูลไว้ทั้งสองแหล่ง",
      rejSources: "ทั้งสองแหล่ง",
      pub: "เผยแพร่เมื่อ",
      refTitle: "ตัวอย่างใบส่งต่อ",
      refMeta: "ตัวอย่างในเครื่อง ไม่มีการส่งออกไปที่ใด",
      refUnresolved: "งานที่ยังไม่ได้ข้อสรุป",
      refOwner: "ผู้รับผิดชอบ",
      refScope: "ขอบเขต",
      refStatus: "สถานะ",
      refEdition: "รุ่นข้อมูล",
      refEvidence: "รุ่นหลักฐาน",
      refSources: "แหล่งที่มา",
      refSynthetic: "มีแถวตัวอย่างสมมติ",
      refClose: "ปิดตัวอย่าง",
      refCopy: "คัดลอกเป็นข้อความ",
      refCopied: "คัดลอกแล้ว",
      refCopyFailed: "เบราว์เซอร์ไม่อนุญาตให้คัดลอก โปรดเลือกข้อความด้วยตนเอง",
      source: "แหล่งที่มา",
      sourceFor: "แหล่งที่มาของ {what}",
      noRowSource: "ไม่มีแหล่งที่มา",
      tasksTitle: "งานที่ยังเปิดอยู่",
      noTasks: "ไม่มีงานที่เปิดอยู่สำหรับมุมมองนี้",
      basisTitle: "รุ่นข้อมูลและแหล่งที่มา",
      asOf: "ณ วันที่",
      sourceHead: "แหล่งที่มา",
      locatorHead: "ตำแหน่งอ้างอิง",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      empty: "ไม่มีแถวตรวจ FTO สำหรับขอบเขตและวันที่หลักฐานนี้ จึงไม่มีการประมาณค่า",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "หลักฐานสำหรับตรวจ FTO พร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านข้อมูล FTO จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านพื้นที่ทำงาน FTO ได้",
      loading: "กำลังโหลดพื้นที่ทำงาน FTO",
      errorFor: "ดำเนินการไม่สำเร็จ",
      leadTitle: "ขอบเขตและการตรวจโดยที่\u2060ปรึกษา\u2060กฎหมาย",
      leadScope: "ขอบเขต: {drug} จำนวน {n} แถว การกระทำที่ตั้งใจ: {act} ดินแดน: {territory}",
      leadDrugUnknown: "ผลิตภัณฑ์นี้",
      leadEvidence: "รุ่นหลักฐาน {id} ณ วันที่ {d}",
      leadEarlier: "กำลังแสดงภาพรวมก่อนหน้า ณ วันที่ {d} รุ่นหลักฐาน {id}",
      counselLabel: "ที่\u2060ปรึกษา\u2060กฎหมายและการส่งต่อ",
      counselReferral: "ต้องให้ที่\u2060ปรึกษา\u2060กฎหมายตรวจ: แถวระเบียนของไทยยังไม่ได้ข้อสรุป และใบส่งต่อพร้อมส่งออกแล้ว ผู้รับผิดชอบใบส่งต่อ: {who} ยังไม่ได้ส่งออกไปที่ใด",
      counselPreviewOpen: "เปิดตัวอย่างใบส่งต่อแล้ว ผู้รับผิดชอบใบส่งต่อ: {who} ยังไม่ได้ส่งออกไปที่ใด",
      counselNoReferral: "ต้องให้ที่\u2060ปรึกษา\u2060กฎหมายตรวจ: แถวระเบียนของไทยยังไม่ได้ข้อสรุป และไม่มีงานส่งต่อที่เปิดอยู่สำหรับแถวนี้ ผู้รับผิดชอบ: {who}",
      counselUnresolved: "มี {n} แถวที่ยังไม่ได้ข้อสรุปและต้องให้ที่\u2060ปรึกษา\u2060กฎหมายตรวจ",
      counselReopened: "ไม่มีแถวที่ระบุว่ายังไม่ได้ข้อสรุป มี {n} แถวที่ต้องตรวจและยืนยันอีกครั้ง",
      counselOpen: "ไม่มีแถวที่ระบุว่ายังไม่ได้ข้อสรุป มี {n} แถวที่มีประเด็นค้างหรือต้องหาหลักฐานเพิ่ม",
      counselDone: "ไม่มีแถวที่ระบุว่ายังไม่ได้ข้อสรุป ทั้ง {n} แถวได้รับการยืนยันหรือล็อกแล้วตามขอบเขตที่แสดง ที่\u2060ปรึกษา\u2060กฎหมายยังเป็นผู้ตัดสินเรื่อง FTO",
      counselNote: "ที่\u2060ปรึกษา\u2060กฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO) หน้านี้บันทึกสถานะการตรวจและไม่ระบุข้อสรุปทางกฎหมายใด",
      incompatibleState: "สถานะหลักฐาน: เข้ากันไม่ได้",
      incompatTitle: "หลักฐานที่เข้ากันไม่ได้",
      incompatBody: "มี {n} แถวที่ไม่รับเป็นหลักฐานสนับสนุนขอบเขตนี้ เหตุผลของแต่ละแถวอยู่ในตาราง",
      incompatStateLabel: "สถานะ: ไม่รับเป็นหลักฐานสนับสนุน",
      reviewReopened: "ตรวจแถวที่เปิดซ้ำ",
      statusCode: "รหัสที่บันทึก",
    },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const nonEmpty = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v : null);
  const day = (v: string) => (/^\d{4}-\d{2}-\d{2}/.test(v) ? formatDay(v.slice(0, 10), lang) : v);
  const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

  const WORD: Record<string, { en: string; th: string }> = {
    tablet: { en: "tablet", th: "ยาเม็ด" },
    solution: { en: "solution", th: "สารละลาย" },
    oral: { en: "oral", th: "ทางปาก" },
    ophthalmic: { en: "ophthalmic", th: "ทางตา" },
    intravenous: { en: "intravenous", th: "ทางหลอดเลือดดำ" },
    subcutaneous: { en: "subcutaneous", th: "ใต้ผิวหนัง" },
    intramuscular: { en: "intramuscular", th: "เข้ากล้ามเนื้อ" },
    topical: { en: "topical", th: "ทาภายนอก" },
    inhalation: { en: "inhalation", th: "สูดพ่น" },
    intravitreal: { en: "intravitreal", th: "เข้าวุ้นตา" },
    injection: { en: "injection", th: "ฉีด" },
    intrathecal: { en: "intrathecal", th: "เข้าช่องไขสันหลัง" },
    nasal: { en: "nasal", th: "ทางจมูก" },
    transdermal: { en: "transdermal", th: "ผ่านผิวหนัง" },
    otic: { en: "otic", th: "ทางหู" },
    intrauterine: { en: "intrauterine", th: "ในโพรงมดลูก" },
    capsule: { en: "capsule", th: "แคปซูล" },
    powder: { en: "powder", th: "ผง" },
    granule: { en: "granule", th: "แกรนูล" },
    cream: { en: "cream", th: "ครีม" },
    pellets: { en: "pellets", th: "เพลเลต" },
    suspension: { en: "suspension", th: "ยาแขวนตะกอน" },
    injectable: { en: "injectable", th: "ยาฉีด" },
    gel: { en: "gel", th: "เจล" },
    emulsion: { en: "emulsion", th: "อิมัลชัน" },
    ointment: { en: "ointment", th: "ขี้ผึ้ง" },
    spray: { en: "spray", th: "สเปรย์" },
    film: { en: "film", th: "ฟิล์ม" },
    liquid: { en: "liquid", th: "ของเหลว" },
    foam: { en: "foam", th: "โฟม" },
    patch: { en: "patch", th: "แผ่นแปะ" },
    gas: { en: "gas", th: "แก๊ส" },
    aerosol: { en: "aerosol", th: "ละอองลอย" },
    implant: { en: "implant", th: "ยาฝัง" },
    lotion: { en: "lotion", th: "โลชัน" },
    metered: { en: "metered", th: "ปรับขนาดต่อครั้ง" },
    "solution/drops": { en: "solution/drops", th: "สารละลายชนิดหยด" },
    "suspension/drops": { en: "suspension/drops", th: "ยาแขวนตะกอนชนิดหยด" },
    "for solution": { en: "for solution", th: "สำหรับละลาย" },
    "for suspension": { en: "for suspension", th: "สำหรับเตรียมยาแขวนตะกอน" },
    "extended release": { en: "extended release", th: "ออกฤทธิ์นาน" },
    "delayed release": { en: "delayed release", th: "ปลดปล่อยช้า" },
    "orally disintegrating": { en: "orally disintegrating", th: "แตกตัวในปาก" },
    TH: { en: "Thailand", th: "ไทย" },
    US: { en: "United States", th: "สหรัฐอเมริกา" },
  };
  const word = (v: string) => WORD[v]?.[lang] ?? v.split(/([;,] )/).map((part) => WORD[part]?.[lang] ?? part).join("");
  const ROLES = ["Patent analyst", "Regulatory affairs", "Counsel"] as const;
  const roleName = (r: string) => (r === "Patent analyst" ? t.roleAnalyst : r === "Regulatory affairs" ? t.roleRegulatory : r === "Counsel" ? t.roleCounsel : r);
  const TASK_TH: Record<string, string> = {
    "Locate the original parent claim": "ค้นหาข้อถือสิทธิแม่ฉบับเดิม",
    "Find evidence for the tablet presentation": "หาหลักฐานสำหรับผลิตภัณฑ์รูปแบบยาเม็ด",
    "Verify Thai patent status with the national authority": "ตรวจสถานะสิทธิบัตรในไทยกับหน่วยงานของชาติ",
    "Reverify the revised evidence": "ยืนยันหลักฐานที่แก้ไขใหม่อีกครั้ง",
    "Review the claim evidence for this scope": "ตรวจหลักฐานข้อถือสิทธิสำหรับขอบเขตนี้",
    "Lock the verified row for this scope": "ล็อกแถวที่ยืนยันแล้วสำหรับขอบเขตนี้",
  };
  const KEY_TEXT: Record<string, { en: string; th: string }> = {
    "fto.flagged": { en: "Resolve the flagged issue", th: "ตรวจสอบและปิดประเด็นที่แจ้ง" },
    "fto.unreviewed": { en: "Review the claim evidence for this scope", th: "ตรวจหลักฐานข้อถือสิทธิสำหรับขอบเขตนี้" },
    "fto.verified": { en: "Lock the verified row for this scope", th: "ล็อกแถวที่ยืนยันแล้วสำหรับขอบเขตนี้" },
    "fto.reopened": { en: "Reverify the revised evidence", th: "ยืนยันหลักฐานที่แก้ไขใหม่อีกครั้ง" },
    "fto.parent-missing": { en: "Locate the original parent claim", th: "ค้นหาข้อถือสิทธิแม่ฉบับเดิม" },
    "fto.claim-missing": { en: "Locate the original claim text", th: "ค้นหาข้อความข้อถือสิทธิฉบับเดิม" },
    "fto.rejected": { en: "Find evidence for the tablet presentation", th: "หาหลักฐานสำหรับผลิตภัณฑ์รูปแบบยาเม็ด" },
    "fto.unresolved": { en: "Verify Thai patent status with the national authority", th: "ตรวจสถานะสิทธิบัตรในไทยกับหน่วยงานของชาติ" },
  };
  // The reader's language-independent key wins. The older English-label lookup is only a fallback for a reader that sends no key.
  const taskText = (label: string, key?: string | null) =>
    (key && KEY_TEXT[key]?.[lang]) || (lang === "th" ? TASK_TH[label] ?? label : label);
  const taskKey = (tk: unknown) => (tk && typeof tk === "object" && "labelKey" in tk && typeof (tk as { labelKey?: unknown }).labelKey === "string" ? (tk as { labelKey: string }).labelKey : null);
  const dsText = (v: string) => ({ "original comparison entry": t.dsOriginal, "superseding comparison entry": t.dsSuperseding, "application scope comparison": t.dsScope, unresolved: t.dsUnresolved, "listed expiry": t.dsListed, "not searched": t.dsNotSearched } as Record<string, string>)[v] ?? v;

  const view = $derived(model.status === "ready" ? model.view : null);

  // Evidence date: the host re-reads at another sidecar evidence date. Review actions stay off for an earlier snapshot.
  let dateInput = $state("");
  let applied = $state("");
  let dateError = $state("");
  const earlier = $derived(applied !== "");
  function applyDate() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput) || Number.isNaN(Date.parse(dateInput))) {
      dateError = t.scopeInvalid;
      return;
    }
    dateError = "";
    applied = dateInput;
    onscope?.({ evidenceCutoff: dateInput });
  }
  // The host drops the date when the drug changes, so drop the local copy too.
  let lastDrug: string | null = null;
  $effect(() => {
    const now = drugId;
    if (lastDrug !== null && now !== lastDrug) {
      applied = "";
      dateInput = "";
      dateError = "";
    }
    lastDrug = now;
  });
  function resetDate() {
    dateError = "";
    dateInput = "";
    applied = "";
    onscope?.({});
  }
  const allSources = $derived((view?.sources ?? []) as RichSource[]);
  const rows = $derived<ProjectedRow[]>(view?.rows ?? []);
  const statusOf = (r: ProjectedRow) => str(r.reviewStatus);
  const listedType = (r: ProjectedRow) => {
    const kinds = arr(r.listedTypes).map((kind) => (kind === "substance" ? t.type_substance : kind === "product" ? t.type_product : t.type_use));
    const codes = arr(r.useCodes);
    return (kinds.join(", ") || t.type_none) + (codes.length ? ` (${codes.join(", ")})` : "");
  };

  // Without a drug, many drugs share this page. It lists the drugs first, and the review happens one drug at a time.
  let limit = $state(10);
  let find = $state("");
  const drugs = $derived.by(() => {
    if (drugId) return [];
    const groups = new Map<string, ProjectedRow[]>();
    for (const r of rows) if (r.kind === "claimReview") groups.set(str(r.drugId), [...(groups.get(str(r.drugId)) ?? []), r]);
    if (groups.size < 2) return [];
    return [...groups].map(([id, own]) => {
      const dates = own.map((r) => str(r.statusDate)).sort();
      return { id, name: drugName(id), count: own.length, first: dates[0], last: dates.at(-1)!,
        done: own.filter((r) => ["verified", "locked"].includes(statusOf(r))).length };
    }).sort((a, b) => a.name.localeCompare(b.name));
  });
  // A review row is tall, so fewer of them open at once.
  const PAGE = $derived(drugs.length ? 25 : 10);
  const found = $derived(drugs.filter((d) => d.name.toLowerCase().includes(find.trim().toLowerCase())));
  const visible = $derived(rows.slice(0, limit));
  $effect(() => {
    void drugId;
    void find;
    limit = PAGE;
  });
  const taskOf = (r: ProjectedRow) => view?.openTasks.find((x) => x.rowId === r.id);

  const doneCount = $derived(rows.filter((r) => ["verified", "locked"].includes(statusOf(r))).length);
  const openCount = $derived(rows.filter((r) => ["flagged", "rejected", "parent-missing", "claim-missing", "unresolved"].includes(statusOf(r))).length);
  const reopened = $derived(rows.filter((r) => statusOf(r) === "reopened"));
  const thaiRow = $derived(rows.find((r) => r.kind === "thaiReview" && statusOf(r) === "unresolved"));
  const syntheticSeen = $derived(rows.some((r) => r.synthetic === true));

  type Tone = "ok" | "navy" | "gap" | "plain" | "outline";
  function statusTag(r: ProjectedRow): { text: string; tone: Tone } {
    switch (statusOf(r)) {
      case "verified": return { text: t.statusVerified, tone: "ok" };
      case "locked": return { text: t.statusLocked, tone: "navy" };
      case "flagged": return { text: t.statusFlagged, tone: "gap" };
      case "reopened": return { text: t.statusReopened, tone: "gap" };
      case "rejected": return { text: t.statusRejected, tone: "gap" };
      case "parent-missing": return { text: t.statusParent, tone: "gap" };
      case "claim-missing": return { text: t.statusClaim, tone: "gap" };
      case "unresolved": return { text: t.statusUnresolved, tone: "outline" };
      case "unreviewed": return { text: t.statusUnreviewed, tone: "plain" };
      default: return { text: t.statusOther, tone: "plain" };
    }
  }
  // Primary reading uses plain localized words. The verbatim code stays in a secondary line.
  function plainStatus(code: string): string {
    switch (code) {
      case "verified": return t.statusVerified;
      case "locked": return t.statusLocked;
      case "flagged": return t.statusFlagged;
      case "reopened": return t.statusReopened;
      case "rejected": return t.statusRejected;
      case "parent-missing": return t.statusParent;
      case "claim-missing": return t.statusClaim;
      case "unresolved": return t.statusUnresolved;
      case "unreviewed": return t.statusUnreviewed;
      default: return t.statusOther;
    }
  }
  const nextText = (r: ProjectedRow) => {
    switch (str(r.reviewAction)) {
      case "resolve-flag": return t.unflag;
      case "verify": return t.nextVerify;
      case "lock": return t.nextLock;
      case "lookup-parent": return t.nextParent;
      case "lookup-claim": return t.nextClaim;
      case "seek-matching-evidence": return t.nextEvidence;
      case "lookup": return t.nextThai;
      case "none": return t.nextNone;
      default: return str(r.reviewAction) || t.nextNone;
    }
  };

  // Why a control is off. The reader enforces the same rules, so the UI shows the reason instead of sending a doomed request.
  const canVerify = (r: ProjectedRow) => ["unreviewed", "reopened"].includes(statusOf(r));
  const canLock = (r: ProjectedRow) => statusOf(r) === "verified";
  const canExport = (r: ProjectedRow) => taskOf(r) !== undefined;
  function verifyReason(r: ProjectedRow): string | null {
    switch (statusOf(r)) {
      case "flagged": return t.reasonFlagged;
      case "locked": return t.reasonVerifyLocked;
      case "verified": return t.reasonVerified;
      case "rejected": return t.reasonRejected;
      case "parent-missing": return t.reasonParent;
      case "claim-missing": return t.reasonClaim;
      case "unresolved": return t.reasonUnresolved;
      default: return null;
    }
  }
  // A locked row already shows its reason once under Verify, so Lock has no second copy of it.
  const lockReason = (r: ProjectedRow) => (canLock(r) || ["locked", "flagged"].includes(statusOf(r)) ? null : canVerify(r) ? t.reasonLock : verifyReason(r));
  const lockDescribedBy = (r: ProjectedRow, lr: string | null, vr: string | null) => (lr ? `lr-${r.id}` : ["locked", "flagged"].includes(statusOf(r)) && vr ? `vr-${r.id}` : undefined);

  let roles = $state<Record<string, string>>({});
  const roleOf = (r: ProjectedRow) => roles[r.id] ?? (ROLES as readonly string[]).find((x) => x === str(r.owner)) ?? ROLES[0];
  let busy = $state<string | null>(null);
  let errors = $state<Record<string, string>>({});
  let live = $state("");

  type Act = "assign" | "verify" | "lock" | "flag" | "unflag" | "signoff";
  type ReviewField = "reason" | "question" | "recipient" | "gaps";
  const signoffFields = ["question", "recipient", "gaps"] as const;
  const nameKey = "market-window:fto-reviewer";
  let reviewer = $state("");
  try { reviewer = sessionStorage.getItem(nameKey) ?? ""; } catch { /* Optional storage. */ }
  let nameInput = $state<HTMLInputElement>();
  let nameError = $state<"nameRequired" | "nameInvalid" | null>(null);
  let editor = $state<{ rowId: string; action: "flag" | "signoff"; trigger: HTMLButtonElement } | null>(null);
  let formElement = $state<HTMLFormElement>();
  let draft = $state<Record<ReviewField, string>>({ reason: "", question: "", recipient: "", gaps: "" });
  let fieldErrors = $state<Partial<Record<ReviewField, string>>>({});

  function updateName(value: string) {
    reviewer = value;
    nameError = null;
    try { sessionStorage.setItem(nameKey, value); } catch { /* Input stays in memory. */ }
  }
  function requireName() {
    const length = [...reviewer.trim()].length;
    nameError = length === 0 ? "nameRequired" : length > 80 ? "nameInvalid" : null;
    if (nameError) nameInput?.focus();
    return !nameError;
  }
  const signed = (r: ProjectedRow) => (r.signoff ?? {}) as Record<string, unknown>;
  const timestamp = (date: string) => new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }).format(new Date(date)) + " UTC";
  const actorText = (label: string, name: unknown, on: unknown) =>
    nonEmpty(name) && nonEmpty(on) && Number.isFinite(Date.parse(str(on)))
      ? fill(label, { who: str(name), d: timestamp(str(on)) }) : t.notRecorded;

  async function openEditor(r: ProjectedRow, action: "flag" | "signoff", trigger: HTMLButtonElement) {
    if (!requireName()) return;
    editor = { rowId: r.id, action, trigger };
    const previous = signed(r);
    draft = { reason: "", question: str(previous.question), recipient: str(previous.recipient), gaps: str(previous.gaps) };
    fieldErrors = {};
    errors = { ...errors, [r.id]: "" };
    await tick();
    formElement?.querySelector("textarea")?.focus();
  }

  async function closeEditor() {
    const current = editor;
    editor = null;
    await tick();
    if (!current) return;
    const trigger = document.getElementById(current.trigger.id) ?? document.getElementById(`resolve-${current.rowId}`);
    trigger?.focus();
  }

  async function run(r: ProjectedRow, name: Act, fields: ReviewField[] = []) {
    if (busy || (name !== "assign" && !requireName())) return;
    busy = `${r.id}:${name}`;
    errors = { ...errors, [r.id]: "" };
    fieldErrors = {};
    try {
      const payload = { rowId: r.id, revision: str(r.revision), role: roleOf(r),
        at: new Date().toISOString(), reviewer, replaces: signed(r).on ?? null, ...Object.fromEntries(fields.map(field => [field, draft[field]])) };
      const res = await onaction({ action: name, module: "fto", payload });
      if (res.ok) {
        live = fill(t[`done_${name}`], { what: str(r.feature) });
      } else {
        for (const error of res.errors) {
          const field = error.field as ReviewField;
          if (fields.includes(field)) fieldErrors[field] = field === "reason" ? t.reasonLength : t.signoffLength;
          else errors = { ...errors, [r.id]: ["revision", "rowId"].includes(error.field) ? t.rowChanged : t.saveFailed };
        }
      }
    } catch {
      errors = { ...errors, [r.id]: t.saveFailed };
    } finally {
      busy = null;
    }
    return !errors[r.id] && Object.keys(fieldErrors).length === 0;
  }

  async function submitReview(r: ProjectedRow, action: "flag" | "signoff") {
    if (await run(r, action, action === "flag" ? ["reason"] : [...signoffFields])) {
      await closeEditor();
    } else if (Object.keys(fieldErrors).length) {
      await tick();
      formElement?.querySelector<HTMLTextAreaElement>('[aria-invalid="true"]')?.focus();
    }
  }

  interface Referral { rowId: string; feature: string; data: Record<string, unknown>; trigger: HTMLElement | null }
  let referral = $state<Referral | null>(null);
  let referralHead: HTMLElement | undefined = $state();
  let copied = $state("");
  async function exportRow(r: ProjectedRow, trigger: HTMLElement | null) {
    busy = `${r.id}:export`;
    const copy = { ...errors };
    delete copy[r.id];
    errors = copy;
    try {
      const res = await onaction({ action: "exportReferral", module: "fto", payload: { rowId: r.id, revision: str(r.revision) } });
      if (res.ok) {
        referral = { rowId: r.id, feature: str(r.feature), data: (res.data ?? {}) as Record<string, unknown>, trigger };
        copied = "";
        queueMicrotask(() => referralHead?.focus());
      } else {
        errors = { ...errors, [r.id]: res.errors.map((e) => e.message).join(" ") };
      }
    } catch (error) {
      errors = { ...errors, [r.id]: error instanceof Error ? error.message : String(error) };
    } finally {
      busy = null;
    }
  }
  function closeReferral() {
    const back = referral?.trigger ?? null;
    referral = null;
    queueMicrotask(() => back?.isConnected && back.focus());
  }
  const refTask = $derived((referral?.data.task ?? {}) as { label?: string; owner?: string; labelKey?: string });
  const refSources = $derived(Array.isArray(referral?.data.sources) ? (referral!.data.sources as RichSource[]) : []);
  const refText = $derived.by(() => {
    if (!referral) return "";
    const d = referral.data;
    return [
      DISCLAIMER[lang],
      `${t.refScope}: ${str(d.drugId)}, ${word(str(d.territory))}, ${str(d.intendedAct)}, ${str(d.route)} ${str(d.form)}, ${str(d.feature)}`,
      `${t.refStatus}: ${str(d.status)}, ${day(str(d.statusDate))}`,
      `${t.refUnresolved}: ${taskText(str(refTask.label), refTask.labelKey)}`,
      `${t.refOwner}: ${roleName(str(refTask.owner))}`,
    ].join("\n");
  });
  async function copyReferral() {
    try {
      await navigator.clipboard.writeText(refText);
      copied = t.refCopied;
    } catch {
      copied = t.refCopyFailed;
    }
  }

  let drawer = $state<{ heading: string; entries: DrawerEntry[]; trigger: HTMLElement | null } | null>(null);
  const labelOf = (id: string) => { const s = sourcesFor([id], allSources)[0]; return s ? sourceName(s) : id; };
  function openSource(event: Event, r: ProjectedRow) {
    const entries = arr(r.sourceIds).map((id) => ({ label: labelOf(id), sources: sourcesFor([id], allSources) }));
    drawer = { heading: `${str(r.feature)}, ${str(r.evidenceEdition)}`, entries, trigger: event.currentTarget as HTMLElement };
  }
  const rowSources = (r: ProjectedRow) => sourcesFor(r.sourceIds, allSources);
  const isRejected = (r: ProjectedRow) => statusOf(r) === "rejected" || (r.kind === "scopeCheck" && nonEmpty(r.evidenceRoute) !== null && r.evidenceRoute !== r.route);
  const emphasis = (r: ProjectedRow) => (reopened.some((x) => x.id === r.id) ? "reopened" : "");

  const unresolvedRows = $derived(rows.filter((r) => statusOf(r) === "unresolved"));
  const incompatibleRows = $derived(rows.filter(isRejected));
  const scopeActList = $derived([...new Set(rows.map((r) => (str(r.intendedAct) === "manufacture" ? t.act_manufacture : str(r.intendedAct))).filter(Boolean))]);
  const scopeTerritoryList = $derived([...new Set(rows.map((r) => word(str(r.territory))).filter(Boolean))]);
  const scopeActText = $derived(scopeActList.join(lang === "th" ? " และ " : " and "));
  const scopeTerritoryText = $derived(scopeTerritoryList.join(lang === "th" ? " และ " : " and "));
  const scopeDrug = $derived(drugId || str(rows.find((r) => str(r.drugId))?.drugId));
  const thaiOwner = $derived(thaiRow ? roleName(str(taskOf(thaiRow)?.owner) || str(thaiRow.owner)) : "");
  const referralOwner = $derived(referral ? roleName(str(((referral.data.task ?? {}) as { owner?: unknown }).owner)) : "");
  const exportAvailable = $derived(!!thaiRow && canExport(thaiRow));
  const primaryExport = $derived(!referral && !earlier && exportAvailable);
  const primaryReset = $derived(!referral && earlier);
  const primaryApply = $derived(!referral && !earlier && !exportAvailable && reopened.length === 0);
  const primaryReopened = $derived(!referral && !earlier && !exportAvailable && reopened.length > 0);
  const counselState = $derived.by(() => {
    if (unresolvedRows.length > 0) {
      if (referral && unresolvedRows.some((r) => r.id === referral?.rowId)) return fill(t.counselPreviewOpen, { who: referralOwner });
      if (thaiRow && canExport(thaiRow)) return fill(t.counselReferral, { who: thaiOwner });
      if (thaiRow) return fill(t.counselNoReferral, { who: thaiOwner });
      return fill(t.counselUnresolved, { n: unresolvedRows.length });
    }
    if (reopened.length > 0) return fill(t.counselReopened, { n: reopened.length });
    if (doneCount === rows.length) return fill(t.counselDone, { n: rows.length });
    return fill(t.counselOpen, { n: openCount });
  });
  function incompatReason(r: ProjectedRow): string {
    const ev = nonEmpty(r.evidenceRoute);
    if (ev !== null) return fill(t.rejBody, { form: word(str(r.form)), route: word(str(r.route)), ev: word(ev) });
    return t.reasonRejected;
  }
  let reopenHead: HTMLElement | undefined = $state();
  function focusReopened() {
    reopenHead?.scrollIntoView({ block: "center" });
    reopenHead?.focus({ preventScroll: true });
  }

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
    {:else}<p>{tr("railWorkspace")}</p>{/if}
  {/snippet}
</PageHeader>
<p class="lede mt">{t.lede}</p>
<p class="legal-note mt" data-testid="fto-disclaimer"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg><span>{DISCLAIMER[lang]}</span></p>
{#if drugId || (view && syntheticSeen)}
  <p class="chips">
    {#if drugId}<span class="chip" lang="en">{drugName(drugId)}</span>{/if}
    {#if view && syntheticSeen}<span class="chip chip-gap">{t.fixtureChip}</span>{/if}
  </p>
{/if}
{#if drugId}<p class="small mt"><a href={drugHash(drugId, "overview", target)} onclick={(e) => returnToOverview(e, drugId)}>{t.back}</a></p><Documents items={[{ kind: "fto", subject: drugId }]} /><PaperLinks kinds={["fto", "letter"]} id={drugId} />{/if}

{#if view && view.status !== "available"}
  <div class="notice" role="status" data-testid="fto-evidence-status">
    <svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
    <div>
      {#if view.status === "incompatible"}<strong class="block">{t.incompatibleState}</strong>{/if}
      <span>{view.status === "unavailable" ? t.statusUnavailable : view.status === "incompatible" ? t.statusIncompatible : t.statusPartial}</span>
    </div>
  </div>
{/if}

{#if model.status === "ready" && view && (view.status === "available" || view.status === "partial") && rows.length > 0 && !drugs.length}
  <section class="lead" aria-labelledby="fto-lead-h" data-testid="fto-lead">
    <h2 id="fto-lead-h">{t.leadTitle}</h2>
    <p class="lead-scope" data-testid="fto-lead-scope">
      {fill(t.leadScope, { drug: scopeDrug ? drugName(scopeDrug) : t.leadDrugUnknown, n: rows.length, act: scopeActText || t.notApplicable, territory: scopeTerritoryText || t.notApplicable })}
      {#if earlier}{fill(t.leadEarlier, { d: day(applied), id: str(view.edition.id) })}{:else}{fill(t.leadEvidence, { id: str(view.edition.id), d: day(str(view.edition.asOf)) })}{/if}
    </p>
    <p class="lead-counsel" data-testid="fto-lead-counsel"><strong>{t.counselLabel}:</strong> {#each counselState.split('ข้อสรุป') as part, i}{#if i}<span class="keep-th">ข้อสรุป</span>{/if}{part}{/each}</p>
    <p class="lead-note">{t.counselNote}</p>
    {#if rows.some((r) => r.datedStatus === "listed expiry")}<p class="lead-note" data-testid="fto-us-note">{t.usNote}</p>{/if}
    {#if incompatibleRows.length}
      <div class="lead-warn" role="status" data-testid="fto-incompatible-evidence">
        <p class="lead-warn-title"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg><strong>{t.incompatTitle}</strong></p>
        <p>{fill(t.incompatBody, { n: incompatibleRows.length })}</p>
        <ul class="plainlist">
          {#each incompatibleRows as r (r.id)}
            <li><b lang="en">{str(r.feature)}</b><span class="block">{t.incompatStateLabel} {incompatReason(r)}</span></li>
          {/each}
        </ul>
      </div>
    {/if}
    {#if thaiRow && canExport(thaiRow)}
      <p class="lead-next"><button type="button" class="btn" class:btn-2={!primaryExport} onclick={(e) => exportRow(thaiRow, e.currentTarget as HTMLElement)} disabled={busy !== null} data-testid="export-thai">{t.referralShortcut}</button></p>
    {/if}
    {#if primaryReopened}
      <p class="lead-next"><button type="button" class="btn" onclick={focusReopened} data-testid="fto-review-reopened">{t.reviewReopened}</button></p>
    {/if}
  </section>
{/if}

{#if onscope && !drugs.length}
  <section class="panel scope mt" aria-labelledby="fto-scope-h" data-testid="fto-scope">
    <div class="panel-head"><h2 id="fto-scope-h">{t.scopeTitle}</h2></div>
    <div class="panel-body">
      <p class="small">{t.scopeHelp}</p>
      <form class="scoperow mt" onsubmit={(e) => { e.preventDefault(); applyDate(); }}>
        <label for="fto-scope-date">{t.scopeLabel}</label>
        <input id="fto-scope-date" type="text" inputmode="numeric" autocomplete="off" placeholder="2026-11-29" bind:value={dateInput} aria-describedby="fto-scope-hint fto-scope-err" aria-invalid={dateError ? "true" : undefined} />
        <button type="submit" class="btn btn-sm" class:btn-2={!primaryApply} data-testid="fto-scope-apply">{t.scopeApply}</button>
        <button type="button" class="btn btn-sm" class:btn-2={!primaryReset} onclick={resetDate} disabled={!earlier} data-testid="fto-scope-reset">{t.scopeReset}</button>
      </form>
      <p class="small" id="fto-scope-hint">{t.scopeHint}</p>
      <p class="field-msg" id="fto-scope-err" role="alert">{dateError}</p>
      <p class="small mt" role="status" aria-live="polite" data-testid="fto-scope-state">
        {#if earlier}{fill(t.scopeEarlier, { d: day(applied) })}{:else if evidenceCutoff}{fill(t.scopeCurrent, { d: day(evidenceCutoff) })}{/if}
      </p>
    </div>
  </section>
{/if}

{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="fto-unavailable">
    <p>{model.reason === "no-reader" ? t.noReader : `${t.failed} ${model.message}`}</p>
  </div>
{:else}
  {#if view && (view.status === "available" || view.status === "partial")}
    {#if rows.length === 0}
      <p class="empty panel mt" data-testid="fto-empty">{t.empty}</p>
    {:else}
      <section class="panel answer" aria-labelledby="fto-ans-h">
        <div class="panel-head"><h2 id="fto-ans-h">{t.answerTitle}</h2><span class="panel-meta">{t.answerMeta}</span></div>
        <div class="panel-body">
          <p>{t.answerSentence}</p>
          <dl class="fb" data-testid="fto-facts">
            <div><dt>{t.factRows}<span class="sub">{t.factRowsSub}</span></dt><dd class="fig">{rows.length}</dd></div>
            <div><dt>{t.factDone}<span class="sub">{t.factDoneSub}</span></dt><dd class="fig">{doneCount}</dd></div>
            <div><dt>{t.factOpen}<span class="sub">{t.factOpenSub}</span></dt><dd class="fig">{openCount}</dd></div>
            <div><dt>{t.factReopen}<span class="sub">{t.factReopenSub}</span></dt><dd class="fig" data-testid="fact-reopened">{reopened.length}</dd></div>
          </dl>
        </div>
      </section>

      {#if reopened.length}
        <section class="reopen mt" aria-labelledby="fto-re-h" data-testid="reopened-strip">
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <h2 id="fto-re-h" tabindex="-1" bind:this={reopenHead}><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.reopenTitle}</h2>
          <p>{fill(t.reopenBody, { n: rows.length - reopened.length })}</p>
          <ul class="plainlist">{#each reopened as r (r.id)}<li><b lang="en">{str(r.feature)}</b>, <span class="small">{t.edition}: <span lang="en">{str(r.evidenceEdition)}</span></span></li>{/each}</ul>
        </section>
      {/if}

      <p class="sr-only" role="status" aria-live="polite" data-testid="fto-live">{live}</p>

      {#if drugs.length}
        <section class="panel mt5" aria-labelledby="fto-index-h" data-testid="fto-index">
          <div class="panel-head"><h2 id="fto-index-h">{t.indexTitle}</h2><span class="panel-meta">{fill(t.indexMeta, { n: drugs.length })}</span></div>
          <div class="panel-body">
            <p class="small">{t.usNote}</p>
            <p class="scoperow mt"><label for="fto-find">{t.indexFilter}</label><input id="fto-find" type="search" autocomplete="off" bind:value={find} /></p>
          </div>
          {#if found.length}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: t.indexTitle })}>
              <table class="rows">
                <caption class="sr-only">{t.indexTitle}</caption>
                <thead><tr><th scope="col">{t.colDrug}</th><th scope="col">{t.colPatents}</th><th scope="col">{t.colFirst}</th><th scope="col">{t.colLast}</th><th scope="col">{t.colReviewed}</th></tr></thead>
                <tbody>
                  {#each found.slice(0, limit) as d (d.id)}
                    <tr>
                      <td data-label={t.colDrug}><a href={drugHash(d.id, "fto")} lang="en">{d.name}</a></td>
                      <td data-label={t.colPatents}>{d.count}</td>
                      <td data-label={t.colFirst}>{day(d.first)}</td>
                      <td data-label={t.colLast}>{day(d.last)}</td>
                      <td data-label={t.colReviewed}>{d.done}/{d.count}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {:else}
            <p class="empty">{t.indexNone}</p>
          {/if}
          {#if found.length > limit}
            <p class="more-rows"><button type="button" class="btn btn-2 btn-sm" onclick={() => (limit += PAGE)} data-testid="fto-more">{fill(t.showMore, { n: Math.min(PAGE, found.length - limit) })}</button>
              <span class="small" role="status">{fill(t.shownOf, { a: limit, n: found.length })}</span></p>
          {/if}
        </section>
      {:else}
      <section class="panel mt5" aria-labelledby="fto-tab-h">
        <div class="panel-head"><h2 id="fto-tab-h">{t.tableTitle}</h2><span class="panel-meta">{t.tableMeta}</span></div>
        <div class="review-name">
          <label for="fto-reviewer">{t.yourName}</label>
          <input id="fto-reviewer" bind:this={nameInput} value={reviewer} oninput={(e) => updateName(e.currentTarget.value)}
            aria-invalid={nameError !== null} aria-describedby={nameError ? "fto-name-help fto-name-error" : "fto-name-help"} />
          <p id="fto-name-help" class="small">{t.nameHelp}</p>
          {#if nameError}<p id="fto-name-error" role="alert" class="why">{t[nameError]}</p>{/if}
        </div>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: t.tableTitle })}>
          <table class="rows ftotab" data-testid="fto-table">
            <caption class="sr-only">{t.tableTitle}</caption>
            <thead><tr>
              <th scope="col">{t.colAct}</th><th scope="col">{t.colFeature}</th><th scope="col">{t.colClaim}</th><th scope="col">{t.colParent}</th>
              <th scope="col">{t.colStatus}</th><th scope="col">{t.colReviewer}</th><th scope="col">{t.colAction}</th>
            </tr></thead>
            <tbody>
              {#each visible as r (r.id)}
                {@const st = statusTag(r)}
                {@const need = str(r.parentClaimNumber)}
                {@const vr = verifyReason(r)}
                {@const lr = lockReason(r)}
                {@const srcs = rowSources(r)}
                <tr data-row={r.id} data-status={statusOf(r)} class={emphasis(r)}>
                  <td data-label={t.colAct}>
                    <b>{str(r.intendedAct) === "manufacture" ? t.act_manufacture : str(r.intendedAct)}</b>
                    <span class="small block">{t.territory}: {word(str(r.territory))}</span>
                    {#if drugId === "" && str(r.drugId)}<span class="small block hash" lang="en">{str(r.drugId)}</span>{/if}
                  </td>
                  <td data-label={t.colFeature}>
                    <span lang="en">{str(r.feature)}</span>
                    {#if Array.isArray(r.listedTypes)}<span class="small block">{t.listedAs}: {listedType(r)}</span>{/if}
                    {#if str(r.form)}<span class="small block">{t.form}: {word(str(r.form))}, {t.route}: {word(str(r.route))}</span>{/if}
                  </td>
                  <td data-label={t.colClaim} class="claimcell">
                    {#if nonEmpty(r.originalClaimNumber)}
                      <b>{t.claim} <span lang="en">{str(r.originalClaimNumber)}</span></b>
                      {#if nonEmpty(r.originalClaimSpan)}
                        <blockquote class="quote" lang="en">{str(r.originalClaimSpan)}</blockquote>
                        <span class="small block">{t.origLang}{#if r.synthetic === true}. <span class="tag st-neutral">{t.fictionalSpan}</span>{/if}</span>
                        {#if r.claimShortened === true}<span class="small block">{t.shortened}</span>{/if}
                        {#if str(r.originalClaimSpan).includes("[drawing]")}<span class="small block">{t.drawingNote}</span>{/if}
                      {/if}
                    {:else}
                      <span class="small">{r.kind === "thaiReview" ? t.claimNoneThai : statusOf(r) === "claim-missing" ? t.claimMissing : t.claimNone}</span>
                    {/if}
                  </td>
                  <td data-label={t.colParent}>
                    {#if need && r.parentAvailable !== true}
                      <span class="tag st-gap" data-testid="parent-needed"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.parentNeeded}</span>
                      <span class="small block">{fill(t.parentNeededSub, { n: need })}</span>
                    {:else if need}
                      {fill(t.parentOk, { n: need })}
                    {:else if nonEmpty(r.originalClaimNumber)}
                      {t.noParent}
                    {:else}
                      <span class="small">{t.notApplicable}</span>
                    {/if}
                  </td>
                  <td data-label={t.colStatus}>
                    <span class="tag st-{st.tone}" data-testid="row-status">{#if st.tone === "ok"}<svg class="icon" aria-hidden="true"><use href="#i-check" /></svg>{:else if st.tone === "gap"}<svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{:else if st.tone === "navy"}<svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg>{/if}{st.text}</span>
                    <span class="small block">{dsText(str(r.datedStatus))}{#if r.datedStatus === "listed expiry"}:{:else}, {t.dated}{/if} {str(r.statusDate) ? day(str(r.statusDate)) : "-"}</span>
                    {#if statusOf(r) && statusOf(r) !== "flagged"}<span class="small block code-line">{t.statusCode}: <code lang="en">{statusOf(r)}</code></span>{/if}
                    <span class="small block">{t.edition}: <span lang="en">{str(r.evidenceEdition)}</span></span>
                  </td>
                  <td data-label={t.colReviewer}>
                    <span class="small block">{t.assigned}</span>
                    <b>{roleName(str(r.owner))}</b>
                    <span class="small block review-actor">{nonEmpty(r.verifiedBy) ? actorText(t.verifiedBy, r.verifiedByName, r.verifiedOn) : t.notVerified}</span>
                    {#if nonEmpty(r.lockedBy)}<span class="small block review-actor">{actorText(t.lockedBy, r.lockedByName, r.lockedOn)}</span>{/if}
                  </td>
                  <td data-label={t.colAction} class="actcell">
                    {#if statusOf(r) !== "flagged"}<span class="small block"><b>{t.next}:</b> {nextText(r)}</span>{/if}
                    <label class="rolepick"><span class="sr-only">{t.role}: {str(r.feature)}</span>
                      <select value={roleOf(r)} onchange={(e) => (roles[r.id] = e.currentTarget.value)} disabled={busy !== null || earlier} aria-label={`${t.role}: ${str(r.feature)}`}>
                        {#each ROLES as role (role)}<option value={role}>{roleName(role)}</option>{/each}
                      </select>
                    </label>
                    <span class="btns">
                      <button type="button" class="btn btn-2 btn-sm" disabled={busy !== null || earlier || statusOf(r) === "locked"} onclick={() => run(r, "assign")} data-act="assign">{t.assign}</button>
                      <button type="button" class="btn btn-2 btn-sm" disabled={busy !== null || earlier || !canVerify(r)} aria-describedby={vr ? `vr-${r.id}` : undefined} onclick={() => run(r, "verify")} data-act="verify">{t.verify}</button>
                      <button type="button" class="btn btn-2 btn-sm" disabled={busy !== null || earlier || !canLock(r)} aria-describedby={lockDescribedBy(r, lr, vr)} onclick={() => run(r, "lock")} data-act="lock">{t.lock}</button>
                      {#if statusOf(r) === "flagged"}
                        <button type="button" id="resolve-{r.id}" class="btn btn-2 btn-sm" disabled={busy !== null || earlier} onclick={() => run(r, "unflag")} data-act="unflag">{t.unflag}</button>
                      {:else}
                        <button type="button" id="flag-{r.id}" class="btn btn-2 btn-sm" disabled={busy !== null || earlier} aria-expanded={editor?.rowId === r.id && editor.action === "flag"} onclick={(e) => openEditor(r, "flag", e.currentTarget)} data-act="flag">{t.flag}</button>
                      {/if}
                      {#if statusOf(r) === "locked"}
                        <button type="button" id="signoff-{r.id}" class="btn btn-2 btn-sm" disabled={busy !== null || earlier} aria-expanded={editor?.rowId === r.id && editor.action === "signoff"} onclick={(e) => openEditor(r, "signoff", e.currentTarget)} data-act="signoff">{r.signoff ? t.editSignoff : t.signoff}</button>
                      {/if}
                      <button type="button" class="btn btn-2 btn-sm" disabled={busy !== null || !canExport(r)} aria-describedby={!canExport(r) ? `er-${r.id}` : undefined} onclick={(e) => exportRow(r, e.currentTarget as HTMLElement)} data-act="export">{t.exportReferral}</button>
                    </span>
                    {#if vr && !canVerify(r)}<span class="small block why" id="vr-{r.id}" data-testid="verify-reason">{vr}</span>{/if}
                    {#if lr}<span class="small block why" id="lr-{r.id}" data-testid="lock-reason">{lr}</span>{/if}
                    {#if !canExport(r)}<span class="small block why" id="er-{r.id}">{t.reasonNoReferral}</span>{/if}
                    {#if errors[r.id] && editor?.rowId !== r.id}<span class="field-msg" role="alert"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.errorFor}: {errors[r.id]}</span>{/if}
                    {#if srcs.length}
                      <button type="button" class="cite" aria-label={fill(t.sourceFor, { what: str(r.feature) })} onclick={(e) => openSource(e, r)}>{t.source}</button>
                    {:else}<span class="small">{t.noRowSource}</span>{/if}
                  </td>
                </tr>
                {#if isRejected(r) || editor?.rowId === r.id || statusOf(r) === "flagged" || r.signoff}
                  <tr class="detail" data-detail={r.id}>
                    <td colspan="7">
                      {#if statusOf(r) === "flagged"}
                        <div class="review-detail" data-testid="flagged-review">
                          <p><strong>{actorText(t.flaggedBy, r.flaggedByName, r.flaggedOn)}</strong></p>
                          <p>{str(r.flagReason)}</p>
                        </div>
                      {/if}
                      {#if r.signoff}
                        <div class="review-detail" data-testid="signed-review">
                          <p><strong>{actorText(t.signedBy, signed(r).byName, signed(r).on)}</strong></p>
                          <dl class="kv">
                            {#each signoffFields as field}<dt>{t[field]}</dt><dd>{str(signed(r)[field])}</dd>{/each}
                          </dl>
                        </div>
                      {/if}
                      {#if editor?.rowId === r.id}
                        {@const action = editor.action}
                        <!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape closes this inline form from any control) -->
                        <form class="review-detail" bind:this={formElement} data-testid="review-form" aria-label={t[action]}
                          onsubmit={(e) => { e.preventDefault(); void submitReview(r, action); }}
                          onkeydown={(e) => { if (e.key === "Escape" && !busy) { e.preventDefault(); void closeEditor(); } }}>
                          {#each (action === "flag" ? ["reason"] as const : signoffFields) as field}
                            <label for="fto-field-{field}">{t[field]}</label>
                            <textarea id="fto-field-{field}" rows="2" bind:value={draft[field]} disabled={busy !== null}
                              aria-invalid={!!fieldErrors[field]} aria-describedby={fieldErrors[field] ? `fto-error-${field}` : undefined}></textarea>
                            {#if fieldErrors[field]}<p id="fto-error-{field}" class="why" role="alert">{fieldErrors[field]}</p>{/if}
                          {/each}
                          {#if errors[r.id]}<p class="why" role="alert">{errors[r.id]}</p>{/if}
                          <div class="btns">
                            <button type="submit" class="btn btn-2 btn-sm" disabled={busy !== null}>{t.saveReview}</button>
                            <button type="button" class="btn btn-2 btn-sm" disabled={busy !== null} onclick={closeEditor}>{t.cancelReview}</button>
                          </div>
                        </form>
                      {/if}
                      {#if isRejected(r)}
                      <div class="rej" data-testid="rejection">
                        <h3><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.rejTitle}</h3>
                        <p>{fill(t.rejBody, { form: word(str(r.form)), route: word(str(r.route)), ev: word(str(r.evidenceRoute)) })}</p>
                        <p class="small">{t.rejSources}</p>
                        <div class="srcs">
                          {#each srcs as s (s.sourceId)}
                            <article class="srccard">
                              <b lang="en">{s.issuer ?? sourceName(s)}</b>
                              {#if s.publicDate}<span class="small">{t.pub} {day(s.publicDate)}</span>{/if}
                              <span class="small" lang="en">{s.locator}</span>
                              {#if s.url}<ExtLink href={s.url}>{s.url.replace(/^https:\/\//, "")}</ExtLink>{/if}
                            </article>
                          {/each}
                        </div>
                      </div>
                      {/if}
                    </td>
                  </tr>
                {/if}
              {/each}
            </tbody>
          </table>
        </div>
        {#if rows.length > limit}
          <p class="more-rows"><button type="button" class="btn btn-2 btn-sm" onclick={() => (limit += PAGE)} data-testid="fto-more">{fill(t.showMore, { n: Math.min(PAGE, rows.length - limit) })}</button>
            <span class="small" role="status">{fill(t.shownOf, { a: limit, n: rows.length })}</span></p>
        {/if}
      </section>
      {/if}

      {#if referral}
        <section class="panel mt5 referral" aria-labelledby="fto-ref-h" data-testid="referral-preview">
          <div class="panel-head"><h2 id="fto-ref-h" tabindex="-1" bind:this={referralHead}>{t.refTitle}</h2><span class="panel-meta">{t.refMeta}</span></div>
          <div class="panel-body">
            <p class="legal-note"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg><span>{str(referral.data.disclaimer) && lang === "en" ? str(referral.data.disclaimer) : DISCLAIMER[lang]}</span></p>
            <p class="sep mt" data-testid="referral-task"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
              <span><b>{t.refUnresolved}:</b> {taskText(str(refTask.label), refTask.labelKey)}<br /><b>{t.refOwner}:</b> {roleName(str(refTask.owner))}</span></p>
            <dl class="kv mt">
              <dt>{t.refScope}</dt><dd><span lang="en" class="hash">{str(referral.data.drugId)}</span>, {word(str(referral.data.territory))}, {str(referral.data.intendedAct) === "manufacture" ? t.act_manufacture : str(referral.data.intendedAct)}, {word(str(referral.data.form))}, {word(str(referral.data.route))}, <span lang="en">{str(referral.data.feature)}</span></dd>
              <dt>{t.refStatus}</dt><dd>{plainStatus(str(referral.data.status))}, {str(referral.data.statusDate) ? day(str(referral.data.statusDate)) : "-"}{#if str(referral.data.status) && referral.data.status !== "flagged"}<span class="small block code-line">{t.statusCode}: <code lang="en">{str(referral.data.status)}</code></span>{/if}</dd>
              <dt>{t.refEvidence}</dt><dd lang="en">{str(referral.data.evidenceEdition)}</dd>
              {#if referral.data.synthetic === true}<dt></dt><dd><span class="tag st-neutral">{t.refSynthetic}</span></dd>{/if}
              <dt>{t.refSources}</dt>
              <dd>{#if refSources.length}<ul class="plainlist">{#each refSources as s (s.sourceId)}<li lang="en">{sourceName(s)}, {s.locator.length > 90 ? s.locator.slice(0, 90) + "..." : s.locator}</li>{/each}</ul>{:else}-{/if}</dd>
            </dl>
            <p class="mt btns">
              <button type="button" class="btn btn-sm" onclick={copyReferral}>{t.refCopy}</button>
              <button type="button" class="btn btn-2 btn-sm" onclick={closeReferral}>{t.refClose}</button>
              <span class="small" role="status" aria-live="polite">{copied}</span>
            </p>
          </div>
        </section>
      {/if}
    {/if}

    <details class="more basis mt">
      <summary>{t.basisTitle}</summary>
      <p class="small">{t.edition}: <code>{view.edition.id}</code>, {t.asOf} <code>{view.edition.asOf}</code></p>
      {#if !drugs.length}
      <h3 class="cov">{t.tasksTitle}</h3>
      {#if view.openTasks.length === 0}
        <p class="small">{t.noTasks}</p>
      {:else}
        <ul class="plainlist">{#each view.openTasks as tk (tk.id)}<li>{taskText(tk.label, taskKey(tk))}{#if tk.owner} (<span lang="en">{tk.owner}</span>){/if}</li>{/each}</ul>
      {/if}
      {#if allSources.length === 0}
        <p class="small">{t.noSources}</p>
      {:else}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: t.basisTitle })}>
          <table>
            <caption class="sr-only">{t.basisTitle}</caption>
            <thead><tr><th scope="col">{t.sourceHead}</th><th scope="col">{t.locatorHead}</th><th scope="col">SHA-256</th></tr></thead>
            <tbody>
              {#each allSources as s (s.sourceId + s.locator + s.sha256)}
                <tr><td><SourceCell source={s} /></td><td lang="en">{s.locator}</td><td class="hash">{s.sha256}</td></tr>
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
  .block { display: block; }
  .mt5 { margin-top: var(--s5); }
  .small { font-size: var(--t-md); }
  .btn-sm { min-height: 40px; padding: 0 12px; font-size: var(--t-md); }
  .tag { font-size: var(--t-md); }
  .chip { font-size: var(--t-md); }
  .field-msg { font-size: var(--t-md); }
  .hash { font-size: var(--t-xs); }
  .lead { margin-top: var(--s4); padding: var(--s4) 0; border-top: 2px solid var(--head); border-bottom: 1px solid var(--line); display: grid; gap: var(--s2); }
  .lead h2 { font-size: var(--t-lg); color: var(--head); }
.lead .btn { font-size: max(16px, var(--t-md)); }
  .lead p { max-width: 78ch; }
  .lead .lead-counsel { max-width: 90ch; }
  .lead, td { overflow-wrap: normal; word-break: normal; }
  .keep-th { white-space: nowrap; }
  .lead-scope { font-size: var(--t-md); color: var(--ink); }
  .lead-counsel { font-size: var(--t-lg); color: var(--head); font-weight: 600; }
  .lead-note { color: var(--muted); font-size: var(--t-md); }
  .lead-next { margin-top: var(--s1); }
  .lead-warn { display: grid; gap: var(--s2); padding: var(--s3) var(--s4); border: 1px solid var(--amber-line); border-radius: var(--r-panel); background: var(--amber-bg); color: var(--ink); max-width: 80ch; }
  .lead-warn-title { display: flex; gap: var(--s2); align-items: center; color: var(--amber); }
  .lead-warn .plainlist { margin: 0; padding-left: 20px; }
  .code-line { color: var(--muted); }
  .code-line code { font-size: var(--t-md); }
  .notice { margin-top: var(--s4); display: flex; gap: var(--s2); align-items: flex-start; padding: 8px 12px; border: 1px solid var(--amber-line); background: var(--amber-bg); color: var(--amber); border-radius: var(--r-control); font-weight: 700; font-size: var(--t-md); max-width: 80ch; }
  .notice .icon { flex: none; margin-top: 3px; }
  .legal-note, .sep { display: flex; gap: var(--s2); align-items: flex-start; max-width: 80ch; padding: 8px 12px; border: 1px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); font-size: var(--t-md); font-weight: 600; }
  .legal-note .icon, .sep .icon { flex: none; margin-top: 3px; }
  .answer { margin-top: var(--s5); }
  .st-gap { background: var(--amber-bg); color: var(--amber); box-shadow: inset 0 0 0 1px var(--amber-line); }
  .st-plain { background: var(--neutral-bg); color: var(--ink); box-shadow: inset 0 0 0 1px var(--ctl); }
  .st-neutral { background: var(--neutral-bg); color: var(--ink); box-shadow: inset 0 0 0 1px var(--ctl); }
  .st-ok { background: var(--green-bg); color: var(--green); }
  .st-navy { background: var(--select); color: var(--head); box-shadow: inset 0 0 0 1px var(--ctl); }
  .st-outline { background: var(--surface); color: var(--head); box-shadow: inset 0 0 0 1.5px var(--ctl); }
  .plainlist li { padding: 2px 0; overflow-wrap: break-word; }
  .cov { font-size: var(--t-md); color: var(--head); margin-top: var(--s3); }
  .basis code { font-size: var(--t-xs); }
  .cite { white-space: nowrap; font-size: var(--t-md); min-height: 36px; line-height: 36px; padding: 0 6px; }

  .fb { margin-top: var(--s4); border-top: 2px solid var(--head); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--s5); }
  .fb > div { display: flex; justify-content: space-between; align-items: baseline; gap: var(--s3); padding: 10px 0; border-bottom: 1px solid var(--line); min-width: 0; }
  .fb dt { font-weight: 600; color: var(--ink); font-size: var(--t-md); min-width: 0; overflow-wrap: break-word; }
  .fb .sub { display: block; font-size: var(--t-md); font-weight: 400; color: var(--muted); }
  .fb .fig { font-size: var(--t-lg); font-weight: 700; color: var(--head); font-variant-numeric: tabular-nums; }

  .more-rows { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); padding: var(--s2); }
  .scoperow #fto-find { width: min(32ch, 100%); }
  .scoperow { display: flex; flex-wrap: wrap; gap: var(--s2); align-items: center; }
  .scoperow label { font-weight: 700; font-size: var(--t-md); }
  .scoperow input { min-width: 0; width: 12ch; min-height: 40px; font-size: var(--t-md); }
  .reopen { padding: var(--s3) var(--s4); border: 1.5px solid var(--amber-line); border-radius: var(--r-panel); background: var(--amber-bg); color: var(--ink); display: grid; gap: var(--s2); }
  .reopen h2 { display: flex; gap: var(--s2); align-items: center; font-size: var(--t-md); color: var(--amber); }

  .ftotab { min-width: 980px; }
  table th, table td { font-size: var(--t-md); }
  table th { font-weight: 700; text-align: center; }
  table .hash { text-align: center; }
  .ftotab td { min-width: 0; }
  @media (min-width: 641px) {
    .ftotab th:nth-child(1) { width: 10%; }
    .ftotab th:nth-child(2) { width: 12%; }
    .ftotab th:nth-child(3) { width: 28%; }
    .ftotab th:nth-child(4) { width: 8%; }
    .ftotab th:nth-child(5) { width: 13%; }
    .ftotab th:nth-child(6) { width: 9%; }
    .ftotab th:nth-child(7) { width: 20%; }
  }
  .claimcell { min-width: 200px; }
  .actcell { min-width: 230px; display: table-cell; }
  .quote { overflow-wrap: anywhere; margin: 6px 0 4px; padding: 8px 10px; border: 1px solid var(--line); border-radius: var(--r-control); background: var(--surface-2); font-size: var(--t-md); color: var(--ink); }
  .rolepick { display: block; margin: 6px 0; }
  .rolepick select { width: 100%; min-height: 40px; font-size: var(--t-md); }
  .btns { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .why { color: var(--amber); font-weight: 600; font-size: var(--t-md); margin-top: 4px; }
  tr.reopened td { background: var(--amber-bg); }
  .review-actor { overflow-wrap: anywhere; }
  .review-name, .review-detail { display: grid; gap: var(--s2); min-width: 0; }
  .review-name { padding: var(--s3) var(--s4); }
  .review-name label, .review-detail label { font-weight: 600; }
  .review-name input { width: min(100%, 32ch); min-height: 40px; }
  .review-detail { margin: var(--s2) 0; padding: var(--s3); border: 1px solid var(--line); width: min(100%, 32rem); overflow-wrap: anywhere; }
  .review-detail textarea { width: 100%; min-width: 0; resize: vertical; font: inherit; color: var(--ink); background: var(--surface); border: 1px solid var(--ctl); border-radius: var(--r-control); padding: var(--s2); }
  .detail td { padding: 0 var(--s4) var(--s3); border-bottom: 1px solid var(--line); }
  .rej { display: grid; gap: var(--s2); padding: var(--s3); border: 1.5px dashed var(--amber-line); border-radius: var(--r-control); background: var(--surface); }
  .rej h3 { display: flex; gap: var(--s2); align-items: center; font-size: var(--t-md); color: var(--amber); }
  .srcs { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: var(--s3); }
  .srccard { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; align-content: start; min-width: 0; padding: var(--s3); border: 1px solid var(--line); border-radius: var(--r-control); background: var(--surface-2); overflow-wrap: normal; word-break: normal; }
  .srccard :global(a), .srccard code { overflow-wrap: anywhere; }
  .kv { display: grid; grid-template-columns: minmax(96px, 24%) minmax(0, 1fr); gap: 4px var(--s3); font-size: var(--t-md); }
  .kv dt { color: var(--muted); font-size: var(--t-md); font-weight: 600; padding-top: 2px; }
  .kv dd { overflow-wrap: break-word; min-width: 0; }

  @media (max-width: 760px) { .fb { grid-template-columns: minmax(0, 1fr); } .kv { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 640px) {
    .ftotab { min-width: 0; }
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows td { border: 0; padding: 4px var(--s4); }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-md); font-weight: 700; color: var(--muted); }
    .detail td::before { content: none; }
    .actcell { display: block; }
  }
</style>
