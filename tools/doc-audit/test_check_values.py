"""End-to-end mutation checks against an unchanged real prepared PDF."""
from __future__ import annotations
import copy
import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path

HERE=Path(__file__).resolve().parent
REPO=HERE.parents[1]
sys.path.insert(0,str(HERE))
import check_values

PDF_DIR=REPO/'local-data/f4c/acc4'
JSON_DIR=REPO/'local-data/documents/json2'
ENTRY=next(e for e in json.loads((PDF_DIR/'index.json').read_text(encoding='utf-8'))
           if e['file_name']=='dossier/semaglutide-634de9bbcbfb-en.pdf')
SOURCE=JSON_DIR/(hashlib.sha256(ENTRY['drug_id'].encode()).hexdigest()+'.json')

def ref_rows(data):
    return [r for r in data['modules']['market']['rows'] if r.get('kind')=='reference-price']

class MutationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original=json.loads(SOURCE.read_text(encoding='utf-8'))

    def audit_copy(self,data):
        with tempfile.TemporaryDirectory(prefix='f4d-mutation-') as tmp:
            folder=Path(tmp)
            path=folder/SOURCE.name
            path.write_text(json.dumps(data,ensure_ascii=False),encoding='utf-8')
            return check_values.audit_entry(ENTRY,PDF_DIR,folder)

    def mismatches_for(self,data,table):
        result=self.audit_copy(data)
        self.assertNotIn('error',result)
        return [m for m in result['mismatches'] if m['table']==table]

    def test_changed_number_is_reported_at_its_cell(self):
        data=copy.deepcopy(self.original); row=ref_rows(data)[0]
        row['value']=str(float(row['value'])+1)
        found=self.mismatches_for(data,'Reference prices')
        self.assertTrue(any(m['row']==2 and m['column']==5 for m in found),found)

    def test_swapped_rows_are_reported_in_order(self):
        data=copy.deepcopy(self.original); rows=ref_rows(data)
        i=data['modules']['market']['rows'].index(rows[0]);j=data['modules']['market']['rows'].index(rows[1])
        data['modules']['market']['rows'][i],data['modules']['market']['rows'][j]=data['modules']['market']['rows'][j],data['modules']['market']['rows'][i]
        found=self.mismatches_for(data,'Reference prices')
        self.assertTrue({2,3}.issubset({m['row'] for m in found}),found)

    def test_dropped_row_is_reported(self):
        data=copy.deepcopy(self.original); row=ref_rows(data)[0]
        data['modules']['market']['rows'].remove(row)
        found=self.mismatches_for(data,'Reference prices')
        self.assertTrue(any(m['row']==4 and m['column']=='*' for m in found),found)

    def test_changed_locator_is_reported(self):
        data=copy.deepcopy(self.original); row=ref_rows(data)[0]
        row['sourceRefs'][0]['locator']+=' MUTATED'
        result=self.audit_copy(data)
        self.assertTrue(any(m['table'] in ('Reference prices','source register') for m in result['mismatches']),result['mismatches'][:10])

    def test_swapped_columns_in_one_row_are_reported(self):
        data=copy.deepcopy(self.original); row=ref_rows(data)[0]
        row['originalName'],row['form']=row['form'],row['originalName']
        found=self.mismatches_for(data,'Reference prices')
        self.assertTrue({1,2}.issubset({m['column'] for m in found if m['row']==2}),found)

class PrintedBlockTests(unittest.TestCase):
    expected=['US 1234567 Listed date 2030-01-01, oral / tablet / US [1] [2]']

    def test_wrapped_citation_belongs_to_its_block(self):
        text='US 1234567 Listed date 2030-01-01, oral /\ntablet / US [1]\n[2]\nClaim 1 A compound'
        self.assertEqual(check_values.fto_printed(text,self.expected),self.expected)

    def test_missing_or_extra_citation_is_kept_as_printed(self):
        for tail in ('[1]','[1] [2]\n[3]'):
            text='US 1234567 Listed date 2030-01-01, oral / tablet / US '+tail+'\nClaim 1 A compound'
            self.assertNotEqual(check_values.fto_printed(text,self.expected),self.expected)

    def test_reported_zero_is_not_missing(self):
        self.assertEqual(check_values.cell({'value':0},'value'),'0')
        self.assertEqual(check_values.cell({'value':None},'value'),'')

if __name__=='__main__':unittest.main(verbosity=2)
