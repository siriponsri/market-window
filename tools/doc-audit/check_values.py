"""Position-sensitive audit of Market Window tagged PDF tables against JSON.

PDF text is recovered from marked-content IDs referenced by the PDF structure
tree. The checker deliberately does not import the document renderer.
"""
from __future__ import annotations
import argparse, hashlib, json, re, time, unicodedata
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal, InvalidOperation
from pathlib import Path
from pypdf import PdfReader

MODULES={"market":("Market","ตลาด"),"competitor":("Competitor","คู่แข่ง"),"scientific":("Scientific","วิทยาศาสตร์"),"regulatory":("Regulatory","ทะเบียนยา"),"patent":("Patent","สิทธิบัตร"),"fto":("FTO","เสรีภาพในการดำเนินการ (FTO)")}
MEASURES={"national-prescriptions":("Medicaid prescriptions, all states","จำนวนใบสั่งยา Medicaid ทุกรัฐ"),"national-reimbursement":("Medicaid reimbursement, all states","ยอดเบิกจ่าย Medicaid ทุกรัฐ"),"england-items":("Prescription items, England","จำนวนรายการยาตามใบสั่ง อังกฤษ"),"england-cost":("Net ingredient cost, England","ต้นทุนตัวยาสุทธิ อังกฤษ")}
SERIES={"national":("medicaid-quarter",(("national-prescriptions",("Prescriptions","ใบสั่งยา")),("national-reimbursement",("Reimbursement (USD)","ยอดเบิก (USD)")))),
 "england":("england-quarter",(("england-items",("Prescription items","รายการยาตามใบสั่ง")),("england-cost",("Net ingredient cost (GBP)","ต้นทุนตัวยาสุทธิ (GBP)"))))}
STATUS={"listed expiry":("Expiry listed by the US FDA","วันหมดอายุตามรายการของ FDA สหรัฐฯ"),"unresolved":("unresolved","ยังไม่ได้ข้อสรุป"),"not searched":("not searched","ยังไม่ได้ค้น")}
GAP=("No prepared record. This does not show that no record exists.","ยังไม่มีข้อมูลที่จัดเตรียมไว้ การไม่มีข้อมูลในรายงานนี้ไม่ได้ยืนยันว่าไม่มีข้อมูลดังกล่าว")
NOTICE=("Decision support only. Qualified counsel determines freedom to operate.","ใช้สนับสนุนการตัดสินใจเท่านั้น ที่ปรึกษากฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)")
LABELS={
('market','reference-price'):[(('Product','ผลิตภัณฑ์'),('originalName',)),(('Form','รูปแบบยา'),('form',)),(('Strength','ความแรง'),('strength',)),(('Pack','ขนาดบรรจุ'),('pack',)),(('Price','ราคา'),('value','currency')),(('Published','วันที่เผยแพร่'),('period',))],
('market','market-point'):[(('Measure','ตัวชี้วัด'),('originalName','measure')),(('Country','ประเทศ'),('country',)),(('Period','ช่วงเวลา'),('period',)),(('Value and unit','ค่าและหน่วย'),('value','unit'))],
('competitor','presentation'):[(('Product','ผลิตภัณฑ์'),('originalName',)),(('Country','ประเทศ'),('country',)),(('Form and route','รูปแบบและวิธีใช้'),('form','route')),(('Strength','ความแรง'),('strength',)),(('Application or registration','เลขคำขอหรือทะเบียน'),('application','_licence')),(('Status','สถานะ'),('marketingStatus',)),(('Approval date','วันที่อนุมัติ'),('registrationDate',))],
('competitor','company-role'):[(('Company','บริษัท'),('originalName',)),(('Role','บทบาท'),('role',)),(('Country','ประเทศ'),('country',))],
('scientific','molecule'):[(('Name','ชื่อ'),('identity',)),(('ChEMBL ID','รหัส ChEMBL'),('moleculeId',))],
('scientific','mechanism'):[(('Mechanism','กลไก'),('mechanism','mechanismOfAction')),(('Action','การออกฤทธิ์'),('actionType',)),(('Target','เป้าหมาย'),('targetName','targetId'))],
('scientific','assay'):[(('Target','เป้าหมาย'),('target','targetId')),(('Type','ประเภท'),('standardType','assayType')),(('Value','ค่า'),('relation','assayValue','assayUnit'))],
('scientific','presentation'):[(('Product','ผลิตภัณฑ์'),('tradeName','identity')),(('Form and route','รูปแบบและวิธีใช้'),('form','route')),(('Strength','ความแรง'),('strength',)),(('Approval date','วันที่อนุมัติ'),('approvalDate',))],
('scientific','trial'):[(('Trial ID','รหัสการศึกษา'),('trialId',)),(('Phase','ระยะ'),('registry.phase',)),(('Status','สถานะ'),('registry.status',)),(('Conditions','โรคที่ศึกษา'),('registry.conditions',)),(('Start','วันเริ่ม'),('registry.start',)),(('Last update','วันที่ปรับปรุง'),('registry.updated','lastUpdate'))],
('regulatory','registration'):[(('Authority','หน่วยงาน'),('authority',)),(('Registration number','เลขทะเบียน'),('_licence',)),(('Form and route','รูปแบบและวิธีใช้'),('form','route')),(('Strength','ความแรง'),('strength',)),(('Status','สถานะ'),('registrationStatus','status')), (('Date','วันที่'),('registrationDate',))],
('regulatory', 'approval'): [(('Application','เลขคำขอ'),('applicationNumber',)), (('Applicant','ผู้ยื่นคำขอ'),('applicant',)), (('First approved','อนุมัติครั้งแรก'),('approvalDate',)), (('FDA class','ประเภทตาม FDA'),('submissionClass','reviewPriority')), (('Form and route','รูปแบบและวิธีใช้'),('form','route')), (('Status','สถานะ'),('status',)), (('Supplements, latest','คำขอเพิ่มเติม, ล่าสุด'),('supplements','lastSupplement'))],
('regulatory','product-specific-guidance'):[(('Ingredient','ตัวยา'),('ingredient',)),(('Form and route','รูปแบบและวิธีใช้'),('form','route')), (('Status','สถานะ'),('status',)),(('Recommended','วันที่แนะนำ'),('recommendationDate',)),(('Application','เลขคำขอ'),('applicationNumber',))],
('regulatory','essential-medicine'):[(('Medicine','ยา'),('originalName',)),(('Form','รูปแบบยา'),('form',)),(('Status','สถานะ'),('status',)),(('Edition','ฉบับ'),('edition',))],
('patent','orangeBookPatentListing'):[(('Patent','สิทธิบัตร'),('listedPatentNumber',)),(('Product','ผลิตภัณฑ์'),('tradeName',)),(('Application / product numbers','เลขคำขอ / ผลิตภัณฑ์'),('application','productNumbers')), (('Listed date','วันที่ในรายการ'),('listedDate',)),(('Notes','หมายเหตุ'),('_notes',))],
('patent','orangeBookExclusivity'):[(('Code','รหัส'),('exclusivityCode',)),(('Product','ผลิตภัณฑ์'),('tradeName',)),(('Application / product numbers','เลขคำขอ / ผลิตภัณฑ์'),('application','productNumbers')), (('Listed date','วันที่ในรายการ'),('listedDate',))],
('patent','usGrant'):[(('Patent','สิทธิบัตร'),('publicationNumber','patentNumber')),(('Kind','ชนิด'),('kindCode',)),(('Grant date','วันที่อนุมัติ'),('grantDate',)),(('Territory','ประเทศ'),('territory',))],
('patent','thaiLookup'):[(('Territory','ประเทศ'),('territory',)),(('Patent status','สถานะสิทธิบัตร'),('_status',))]}
HEADS={'reference-price':('Reference prices','ราคากลาง'),'market-point':('Market measures','ข้อมูลตลาด'),'presentation':('Presentations','รายการผลิตภัณฑ์'),'company-role':('Company roles','บทบาทบริษัท'),'molecule':('Molecules','ข้อมูลตัวยา'),'mechanism':('Mechanisms','กลไกการออกฤทธิ์'),'assay':('Assays','ผลการทดสอบ'),'trial':('Trials','การศึกษาทางคลินิก'),'registration':('Registrations','ทะเบียนยา'),'product-specific-guidance':('Product guidance','แนวทางสำหรับผลิตภัณฑ์'),'essential-medicine':('Essential medicines','บัญชียาหลัก'),'orangeBookPatentListing':('Orange Book patent listings','สิทธิบัตรใน Orange Book'),'orangeBookExclusivity':('Orange Book exclusivity','สิทธิผูกขาดใน Orange Book'),'usGrant':('US grants','สิทธิบัตรสหรัฐฯ'),'thaiLookup':('Thai patent lookup','การค้นสิทธิบัตรไทย'),'claimReview':('Claims to review','ข้อถือสิทธิที่ต้องตรวจ'),'thaiReview':('Thai patent review','การตรวจสิทธิบัตรไทย'),'approval':('FDA approvals','การอนุมัติของ FDA'),'national':('Medicaid by quarter','ข้อมูล Medicaid รายไตรมาส'),'england':('England by quarter','ข้อมูลอังกฤษรายไตรมาส')}
SOURCE=('Source','แหล่งที่มา')

def typ(v): return str(v).replace('μ','µ').replace('—',', ').replace('•',', ').replace('·',', ').replace('–','-').replace('&&','; ')
def norm(v):
 s=re.sub(r'\s+',' ',unicodedata.normalize('NFKC',typ(v)).replace('\u00ad','')).strip()
 s=re.sub(r'(?<=US)\[',' [',s)
 return re.sub(r'\](?=\[)','] ',s)
def squeeze(v): # PDF text adds or drops spaces at line wraps and kerned pairs.
 return re.sub(r'\s+','',norm(v))
def tr(pair,lang): return pair[1] if lang=='th' else pair[0]
def pathval(row,key):
 v=row
 for part in key.split('.'): v=v.get(part) if isinstance(v,dict) else None
 return v
def cell(row,*keys):
 vals=[]
 for key in keys:
  v=pathval(row,key)
  if v is None or v=='' or v==[]: continue
  if isinstance(v,list): v=', '.join(map(str,v))
  if key=='value':
   try:v=format(Decimal(str(v)),',f')
   except (InvalidOperation,ValueError):pass
  if key.startswith('registry.'):v=str(v).replace('_',' ')
  vals.append(typ(v))
  if key in ('value','assayValue') and len(vals)==1:
   # The renderer returns empty rather than a unit when the value is missing.
   pass
 if any(k in ('value','assayValue') for k in keys) and pathval(row,next(k for k in keys if k in ('value','assayValue'))) in (None,'',[]):return ''
 return (' ' if any(k in ('value','assayValue') for k in keys) else ' / ').join(dict.fromkeys(vals))
def fto_printed(alltext,expected):
 # A long block wraps. Lines are joined only while the text so far is an exact start of the expected block, and a
 # citation left over on the next line is kept, so a missing or an extra citation still fails.
 lines=[line.strip() for line in alltext.splitlines() if line.strip()]; blocks=[]
 for at,line in enumerate(lines):
  if not (re.match(r'^US\s+(?:\d{5,}|RE\d+)',line) or line.startswith(('Thai patent status:','สถานะสิทธิบัตรไทย:'))): continue
  want=squeeze(expected[len(blocks)]) if len(blocks)<len(expected) else ''; text=line
  for more in lines[at+1:]:
   joined=text+' '+more
   if re.match(r'^\[\d+\]',more) or (squeeze(text)!=want and want.startswith(squeeze(joined))): text=joined
   else: break
  blocks.append(text)
 return blocks
def getref(row,view): return row.get('sourceRefs') or [s for s in view.get('sources',[]) if s.get('sourceId') in row.get('sourceIds',[])]
def source_text(row,view,source_map):
 out=[]
 for s in getref(row,view):
  key=(typ(s.get('issuer') or view.get('_publishers',{}).get(s.get('sourceId'),'Market Window')),typ(s.get('edition','')),typ(s.get('locator','')),s.get('url') or s.get('canonical_url'),typ(s.get('license') or 'Licence not recorded'),s.get('sha256'))
  if key not in source_map: source_map[key]=len(source_map)+1
  n=source_map[key]
  if f'[{n}]' not in out:out.append(f'[{n}]')
 return ' '.join(out)
def expected_tables(data,kind,lang):
 out=[]; source_map={}; fto_blocks=[]
 if kind=='portfolio':
  rows=sorted((r for r in data['ranks'] if r['inReleasedQueue']),key=lambda r:r['nativeOrder'])
  source=rows[0]['source']; source_map[("Patent-to-Pilot / LOE-Bench",typ(source['edition']),'M3_predictions.jsonl',source.get('url'),'Apache-2.0',source['sha256'])]=1
  out.append(('Portfolio ranks',[tr(('Rank','อันดับ'),lang),tr(('Medicine','ยา'),lang),tr(('Model estimate (M3)','ค่าประมาณจากแบบจำลอง (M3)'),lang),tr(SOURCE,lang)],[[str(r['nativeRank']),typ(r['displayName']),f"{r['calibrated']:.1%}",f"[1] {r['source']['locator']}"] for r in rows],'portfolio-ranks'))
  return out,source_map,fto_blocks
 modules=data.get('modules',{}); publishers=data.get('publishers',{})
 dossier=data.get('dossier') or {}
 # Citation ids are allocated before any module table, in dossier order.
 for cite in (dossier.get('citations',[]) if kind!='fto' else []):
  s=cite['source']; key=(typ(s.get('issuer','')),typ(s.get('edition','')),typ(f"{s.get('member','')}, {cite.get('locator','')}"),s.get('canonical_url') or s.get('url'),typ(cite.get('rights',{}).get('license') or 'Licence not recorded'),s.get('sha256'))
  source_map[key]=int(cite['n'])
 if dossier and kind!='fto':
  budget={'inside':('Inside budget','อยู่ในงบตรวจ'),'boundary':('Boundary tie, partly inside','เสมอที่เส้นแบ่ง อยู่ในงบบางส่วน'),'outside':('Outside budget','อยู่นอกงบตรวจ')}
  horizons=dossier.get('horizons',[])
  out.append(('Launch window',[tr(('Horizon','ขอบเขต'),lang),tr(('Model estimate (M3)','ค่าประมาณจากแบบจำลอง (M3)'),lang),tr(('Queue position','อันดับในคิว'),lang),tr(SOURCE,lang)],[[f"{h['months']} {'months' if lang=='en' else 'เดือน'}",f"{h['m3']['calibrated']:.1%}",tr((f"Rank {h['rank']} of {h['roster_size']}",f"อันดับ {h['rank']} จาก {h['roster_size']}"),lang)+' '+tr(budget[h['budget']],lang),f"[{h['cite']}]"] for h in horizons],'launch-horizons'))
  ml=[(tr(MODULES[k],lang),tr((f"{len(modules.get(k,{}).get('rows',[]))} rows",f"{len(modules.get(k,{}).get('rows',[]))} รายการ"),lang) if modules.get(k,{}).get('rows') else tr(('No prepared record','ยังไม่มีข้อมูลที่จัดเตรียมไว้'),lang)) for k in MODULES]
  out.append((tr(('Evidence and next checks','หลักฐานและสิ่งที่ควรตรวจต่อ'),lang),[tr(('Module','หมวดข้อมูล'),lang),tr(('Prepared evidence','ข้อมูลที่จัดเตรียมไว้'),lang)],ml,'module-counts'))
 module_order=('fto','patent') if kind=='fto' else tuple(MODULES)
 for module in module_order:
  view=modules.get(module,{})
  groups={}
  for row in view.get('rows',[]):
   k=str(row.get('measure')).split('-')[0] if module=='market' and row.get('measure') in MEASURES else row.get('kind','other')
   groups.setdefault(k,[]).append(row)
  if not view.get('rows'): continue
  for k,rows in groups.items():
   if k in SERIES:
    label,measures=SERIES[k]
    periods=sorted({r.get('period','') for r in rows},reverse=True); table=[]
    if kind!='fto':periods=periods[:8]
    for period in periods:
     subset=[r for r in rows if r.get('period','')==period]; by={r.get('measure'):r for r in subset}
     amounts=[]
     for m,_ in measures:
      amounts.append(cell(by[m],'value') if m in by and cell(by[m],'value') else tr(('not reported','ไม่มีรายงาน'),lang))
     refs=' '.join(dict.fromkeys(source_text(r,dict(view,_publishers=publishers),source_map) for r in subset))
     table.append([period,*amounts,refs])
    out.append((tr(HEADS[k],lang),[tr(('Quarter','ไตรมาส'),lang),*(tr(head,lang) for _,head in measures),tr(SOURCE,lang)],table,label));continue
   if module=='fto':
    for row in rows:
     ref=source_text(row,dict(view,_publishers=publishers),source_map)
     if k=='claimReview':
      fto_blocks.append((row.get('feature','')+' '+tr(('Listed date','วันที่ในรายการ'),lang)+' '+str(row.get('statusDate',''))+', '+cell(row,'route','form','territory')+' '+ref).strip())
     elif k=='thaiReview':
      st=row.get('datedStatus',''); status=tr(STATUS.get(st,(st,st)),lang) if st else ''
      fto_blocks.append((tr(('Thai patent status:','สถานะสิทธิบัตรไทย:'),lang)+' '+status+' '+str(row.get('statusDate',''))+' '+ref).strip())
    continue
   if kind!='fto':rows=rows[:12 if k=='reference-price' else 8]
   spec=LABELS.get((module,k))
   if spec is None:continue
   prep=[]
   for row in rows:
    r=dict(row); notes=[]
    for key,label in [('delistRequested',('Delisting requested','มีคำขอให้นำออกจากรายการ')),('paediatricExtension',('Paediatric extension','ขยายเวลาสำหรับเด็ก')),('drugSubstance',('Substance','ตัวยา')),('drugProduct',('Product','ผลิตภัณฑ์'))]:
     if row.get(key):notes.append(tr(label,lang))
    if row.get('useCodes'):notes.append(cell(row,'useCodes'))
    r['_notes']=', '.join(notes); r['_licence']=str(row.get('id',''))[4:] if str(row.get('id','')).startswith('hsa:SIN') else None
    s=row.get('patentStatus'); r['_status']=tr(STATUS.get(s,(s,s)),lang) if s else ''
    prep.append(r)
   active=[(label,keys) for label,keys in spec if any(cell(r,*keys) for r in prep)]
   headers=[tr(label,lang) for label,_ in active]+[tr(SOURCE,lang)]
   body=[]
   for r in prep:
    body.append([cell(r,*keys) or ('' if keys==('_notes',) else tr(('not reported','ไม่มีรายงาน'),lang)) for _,keys in active]+[source_text(r,dict(view,_publishers=publishers),source_map)])
   out.append((tr(HEADS.get(k,(k,k)),lang),headers,body,k))
 return out,source_map,fto_blocks

def mcr_text(x,default_page=None):
 """Return all MCIDs in an element's descendants, in structure order."""
 vals=[]
 def walk(y,page=default_page):
  try:y=y.get_object()
  except Exception:pass
  if isinstance(y,list):
   for z in y:walk(z,page)
  elif isinstance(y,int):
   if page is not None:vals.append((page,int(y)))
  elif hasattr(y,'get'):
   pg=y.get('/Pg') or page
   k=y.get('/K')
   if isinstance(k,int): vals.append((pg,k))
   elif isinstance(k,list):walk(k,pg)
   elif k is not None:walk(k,pg)
 walk(x)
 return vals
def tagged_tables(path):
 reader=PdfReader(str(path)); root=reader.trailer['/Root'].get('/StructTreeRoot')
 if not root:raise ValueError('PDF has no structure tree')
 root=root.get_object(); mc={}; pages_by_ref={}
 for i,p in enumerate(reader.pages,1):
  ref=p.indirect_reference; pages_by_ref[(ref.idnum,ref.generation)]=i
  active={'id':None}
  def before(op,args,cm,tm):
   if op==b'BDC' and len(args)>1 and hasattr(args[1],'get'):active['id']=args[1].get('/MCID')
   elif op==b'EMC':active['id']=None
  def text(t,cm,tm,font,size):
   if active['id'] is not None:mc.setdefault((i,int(active['id'])),[]).append(t)
  p.extract_text(visitor_text=text,visitor_operand_before=before)
 def role(x):
  try:x=x.get_object()
  except Exception:pass
  return str(x.get('/S','')) if hasattr(x,'get') else ''
 tables=[]; paragraphs=[]; pending=''
 def text_for(elem):
  chunks=[]
  for pg,mid in mcr_text(elem):
   try: pi=pages_by_ref[(pg.idnum,pg.generation)]
   except Exception: pi=1
   chunks.extend(mc.get((pi,mid),[]))
  return norm(''.join(chunks))
 def children(x):
  try:x=x.get_object()
  except Exception:pass
  k=x.get('/K') if hasattr(x,'get') else None
  return k if isinstance(k,list) else ([] if k is None else [k])
 def walk(x):
  nonlocal pending
  if isinstance(x,list):
   for z in x:walk(z)
   return
  try:x=x.get_object()
  except Exception:pass
  if not hasattr(x,'get'):return
  r=role(x)
  if r in ('/H1','/H2','/H3','/H4'):pending=text_for(x)
  if r=='/Table':
   trs=[]
   def find_rows(node):
    for ch in children(node):
     if role(ch)=='/TR':
      cells=[]
      for ce in children(ch):
       if role(ce) in ('/TH','/TD'):cells.append(text_for(ce))
      if cells:trs.append(cells)
     else:find_rows(ch)
   find_rows(x)
   def first_cell(node):
    for ch in children(node):
     if role(ch) in ('/TH','/TD'):return ch
     got=first_cell(ch)
     if got is not None:return got
    return None
   first=first_cell(x); pgno=None
   if first:
    refs=mcr_text(first)
    if refs:
     try:pgno=pages_by_ref[(refs[0][0].idnum,refs[0][0].generation)]
     except Exception:pass
   tables.append({'heading':pending,'rows':trs,'page':pgno}); pending=''
   return
  if r=='/P':
   t=text_for(x)
   if t:paragraphs.append(t)
   return
  for ch in children(x):walk(ch)
 walk(root.get('/K'))
 return reader,tables,mc,paragraphs

def source_register(reader, lang):
 text='\n'.join(p.extract_text() or '' for p in reader.pages)
 # Keep raw register text for diagnostics; citation numbers are resolved from each parsed row.
 return text
def audit_entry(entry,pdf_dir,json_dir,override=None):
 start=time.perf_counter(); result={'file':entry['file_name'],'kind':entry['kind'],'language':entry['language'],'tables':[],'mismatches':[],'gaps':[]}
 try:
  src=source_for(entry,json_dir); data=override if override is not None else json.loads(src.read_text(encoding='utf-8'))
  reader,printed,mc,paragraphs=tagged_tables(pdf_dir/entry['file_name']); expected,source_map,fto_blocks=expected_tables(data,entry['kind'],entry['language'])
  # Tagged tables include content tables plus generated source-register tables. Match content tables by heading.
  used=set(); compared_rows=compared_cells=0
  for heading,headers,rows,kind in expected:
   candidates=[(i,t) for i,t in enumerate(printed) if i not in used and norm(t['heading']).casefold()==norm(heading).casefold()]
   if not candidates:
    candidates=[(i,t) for i,t in enumerate(printed) if i not in used and t['rows'] and [norm(x) for x in t['rows'][0]]==[norm(x) for x in headers]]
   if not candidates:
    result['gaps'].append({'table':heading,'reason':'expected tagged table heading not found'});continue
   i,tab=candidates[0]; used.add(i); actual=list(tab['rows'])
   # A logical renderer table can be split into consecutive tagged tables at a page break.
   for j,continuation in enumerate(printed):
    if j in used or j==i or not continuation['rows']:continue
    if [norm(x) for x in continuation['rows'][0]]==[norm(x) for x in headers]:
     actual.extend(continuation['rows'][1:] if continuation['rows'][0]==continuation['rows'][0] else continuation['rows']);used.add(j)
   want=[headers]+rows
   # Remove repeated exact header rows, including page continuation headers.
   actual=[r for r in actual if not (r==headers and any(x==headers for x in actual[:actual.index(r)]))]
   info={'heading':heading,'kind':kind,'page':tab.get('page'),'rows_expected':len(want),'rows_printed':len(actual),'cells_compared':0}
   result['tables'].append(info)
   for ri in range(max(len(want),len(actual))):
    er=want[ri] if ri<len(want) else None; ar=actual[ri] if ri<len(actual) else None
    if er is None or ar is None:
     result['mismatches'].append({'pdf':entry['file_name'],'page':tab.get('page'),'table':heading,'row':ri+1,'column':'*','printed':ar,'expected':er});continue
    for ci in range(max(len(er),len(ar))):
     ev=norm(er[ci]) if ci<len(er) else '<no expected column>'; av=norm(ar[ci]) if ci<len(ar) else '<no printed column>'
     compared_cells+=1;info['cells_compared']+=1
     if squeeze(ev)!=squeeze(av):result['mismatches'].append({'pdf':entry['file_name'],'page':tab.get('page'),'table':heading,'row':ri+1,'column':ci+1,'printed':av,'expected':ev})
   compared_rows+=min(len(want),len(actual))
  # Decision-support notice is required in each PDF's language.
  alltext='\n'.join(p.extract_text() or '' for p in reader.pages)
  decision=tr(NOTICE,entry['language'])
  if norm(decision).casefold() not in norm(alltext).casefold():result['mismatches'].append({'pdf':entry['file_name'],'page':1,'table':'notice','row':1,'column':1,'printed':'missing','expected':decision})
  footer=r'MW-[A-Z0-9-]+\s*/\s*\d+(?:\.\d+)?\s*(?:Page\s*\d+\s*of\s*\d+|หน้า\s*\d+\s*จาก\s*\d+)'
  register=squeeze(' '.join(re.sub(footer,' ',norm(p.extract_text() or '')) for p in reader.pages))
  label='ทะเบียนแหล่งข้อมูล' if entry['language']=='th' else 'Source register'
  pos=register.rfind(squeeze(label)); body=register[:pos] if pos>=0 else register; register=register[pos:] if pos>=0 else ''
  cited={int(n) for n in re.findall(r'\[(\d+)\]',body)}; listed=[int(n) for n in re.findall(r'\[(\d+)\]',register)]
  for n in sorted(cited-set(listed)):result['mismatches'].append({'pdf':entry['file_name'],'page':None,'table':'source register','row':n,'column':'*','printed':'missing','expected':f'[{n}] is cited in the body'})
  source_checks=[]
  for skey,n in sorted(source_map.items(),key=lambda kv:kv[1]):
   if n not in cited and n not in listed: continue # a source of a row that the capped table leaves out
   publisher,edition,locator,url,license_,sha=skey; marker=f'[{n}]'; at=register.find(marker)
   following=re.search(r'\[\d+\]',register[at+len(marker):]) if at>=0 else None
   segment=register[at:at+len(marker)+following.start() if following else len(register)] if at>=0 else ''
   if license_=='Licence not recorded': license_=tr((license_,'ไม่ได้ระบุสิทธิการใช้ข้อมูล'),entry['language'])
   group=squeeze(f'{publisher} / {edition} / {license_}')
   group_ok=at>=0 and register.rfind(group,0,at)>=0
   locator_ok=squeeze(locator) in segment
   one_line=squeeze(publisher+edition+locator+license_).replace('/','') # the portfolio has one source on one line
   if one_line in segment.replace('/',''): group_ok=locator_ok=True
   source_checks.append({'n':n,'publisher':publisher,'edition':edition,'locator':locator,'publisher_edition_license_found':group_ok,'locator_found_for_marker':locator_ok})
   if not group_ok or not locator_ok:result['mismatches'].append({'pdf':entry['file_name'],'page':None,'table':'source register','row':n,'column':'publisher/edition/locator','printed':segment,'expected':f'{publisher} / {edition} / {locator} / {license_}'})
  result['source_register']={'sources_checked':len(source_checks),'checks':source_checks}
  if entry['kind']=='fto':
   printed_blocks=fto_printed(alltext,[norm(b) for b in fto_blocks])
   result['fto_blocks']={'expected':len(fto_blocks),'printed':len(printed_blocks)}
   for i in range(max(len(fto_blocks),len(printed_blocks))):
    ev=norm(fto_blocks[i]) if i<len(fto_blocks) else '<no expected block>'; av=norm(printed_blocks[i]) if i<len(printed_blocks) else '<no printed block>'
    if ev!=av:result['mismatches'].append({'pdf':entry['file_name'],'page':None,'table':'FTO block','row':i+1,'column':'block','printed':av,'expected':ev})
  count_sentences=[]
  if entry['kind']=='portfolio':
   data_line=(f"{data['capacity']} of {data['summary']['roster_size']} entries fit the budget" if entry['language']=='en' else f"งบตรวจครอบคลุม {data['capacity']} จาก {data['summary']['roster_size']} รายการ")
   count_sentences.append(data_line)
  else:
   if data.get('dossier') and entry['kind']!='fto':
    h=data['dossier']['horizons'][0]
    count_sentences.append(f"{h['capacity']} of {h['roster_size']} entries fit the budget" if entry['language']=='en' else f"งบตรวจครอบคลุม {h['capacity']} จาก {h['roster_size']} รายการ")
   if entry['kind']!='fto':
    for module in MODULES:
     view=data.get('modules',{}).get(module,{})
     groups={}
     for row in view.get('rows',[]):
      k=str(row.get('measure')).split('-')[0] if module=='market' and row.get('measure') in MEASURES else row.get('kind','other')
      groups.setdefault(k,[]).append(row)
     for k,group in groups.items():
      limit=8 if k in SERIES else (12 if k=='reference-price' else 8)
      total=len({r.get('period','') for r in group}) if k in SERIES else len(group)
      shown=min(limit,total)
      if shown>=total:continue
      if k in SERIES:
       count_sentences.append(f"{shown} of {total} quarters. The remaining rows are in the app." if entry['language']=='en' else f"แสดง {shown} จาก {total} ไตรมาส ดูรายการที่เหลือได้ในแอป")
      else:
       count_sentences.append(f"{shown} of {total} rows. The remaining rows are in the app." if entry['language']=='en' else f"แสดง {shown} จาก {total} รายการ ดูรายการที่เหลือได้ในแอป")
  for count_line in count_sentences:
   if norm(count_line).casefold() not in norm(alltext).casefold():result['mismatches'].append({'pdf':entry['file_name'],'page':None,'table':'count sentence','row':None,'column':None,'printed':'missing or wrong count sentence','expected':count_line})
  result['count_sentences_checked']=len(count_sentences)
  result['counts']={'tables':len(result['tables']),'rows':compared_rows,'cells':compared_cells,'expected_tables':len(expected),'skipped_tables':len(result['gaps'])}
  result['elapsed_seconds']=round(time.perf_counter()-start,4)
 except Exception as e:result['error']=f'{type(e).__name__}: {e}'
 return result
def source_for(entry,json_dir):
 if entry['kind']=='portfolio':return json_dir/f"portfolio-{re.search(r'(12|24)-months',entry['file_name']).group(1)}.json"
 return json_dir/(hashlib.sha256(entry['drug_id'].encode()).hexdigest()+'.json')

def main():
 p=argparse.ArgumentParser();p.add_argument('pdf_folder',type=Path);p.add_argument('json_folder',type=Path);p.add_argument('report',type=Path);p.add_argument('--jobs',type=int,default=1);a=p.parse_args()
 entries=json.loads((a.pdf_folder/'index.json').read_text(encoding='utf-8'));t=time.perf_counter()
 with ThreadPoolExecutor(max_workers=max(1,a.jobs)) as pool: docs=list(pool.map(lambda e:audit_entry(e,a.pdf_folder,a.json_folder),entries))
 errors=sum('error' in d for d in docs); mismatches=sum(len(d['mismatches']) for d in docs); skipped=sum(d.get('counts',{}).get('skipped_tables',0) for d in docs)
 report={'verdict':'PASS' if not errors and not mismatches and not skipped else 'FAIL','documents':len(docs),'errors':errors,'mismatch_count':mismatches,'tables_compared':sum(d.get('counts',{}).get('tables',0) for d in docs),'rows_compared':sum(d.get('counts',{}).get('rows',0) for d in docs),'cells_compared':sum(d.get('counts',{}).get('cells',0) for d in docs),'skipped_tables':skipped,'fto_blocks_expected':sum(d.get('fto_blocks',{}).get('expected',0) for d in docs),'fto_blocks_printed':sum(d.get('fto_blocks',{}).get('printed',0) for d in docs),'source_register_entries_checked':sum(d.get('source_register',{}).get('sources_checked',0) for d in docs),'elapsed_seconds':round(time.perf_counter()-t,3),'seconds_per_file':round((time.perf_counter()-t)/max(1,len(docs)),4),'documents_detail':docs}
 a.report.parent.mkdir(parents=True,exist_ok=True);a.report.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps({k:report[k] for k in ('verdict','documents','errors','mismatch_count','tables_compared','rows_compared','cells_compared','skipped_tables','fto_blocks_expected','fto_blocks_printed','source_register_entries_checked','elapsed_seconds','seconds_per_file')}));return 0 if report['verdict']=='PASS' else 1
if __name__=='__main__':raise SystemExit(main())
