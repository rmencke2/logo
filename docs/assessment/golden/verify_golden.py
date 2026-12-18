"""Reference-profile smoke checker; not a substitute for production evaluation."""
import argparse, json, math, re, subprocess, sys
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('pdf',type=Path)
p.add_argument('--json',type=Path)
a=p.parse_args()
text=subprocess.check_output(['pdftotext',str(a.pdf),'-'],text=True)
norm=' '.join(text.lower().split())
errors=[]
required=['executive brief','understand the business','where ai creates value','start with the incumbent','replace retyping, not review','configure a four-week pilot','make documents retrievable','reduce document chasing','a transparent business case','deliver in four weeks','security and exceptions','hand this to your implementation partner','sources and methodology']
for item in required:
 if item not in norm:errors.append('Missing reference section: '+item)
for bad in ['now: a person, existing system','next: person keeps the system','next: read tools, person approves']:
 if bad in norm:errors.append('Placeholder diagram: '+bad)
if len(text.split())<2500:errors.append('Reference document below minimum smoke-check word count (2500); owner review required')
for val in ['$5,616','$4,704','$14,040','$46']:
 if val not in text:errors.append('Missing reference financial or price value: '+val)
if a.json:
 d=json.loads(a.json.read_text())
 if len(d.get('opportunities',[]))<6:errors.append('Reference opportunity portfolio incomplete')
 if len(d.get('evidence',[]))<10:errors.append('Reference evidence register incomplete')
 for name,w in d['workflows'].items():
  ids=[n[0] for n in w['nodes']]
  if len(ids)!=len(set(ids)) or len(ids)<5:errors.append('Invalid node list: '+name)
  if any(e[0] not in ids or e[1] not in ids for e in w['edges']):errors.append('Dangling edge: '+name)
 if not any(e[0]=='f4' and e[1]=='f7' for e in d['workflows']['invoice_future']['edges']):errors.append('Missing invoice reject path')
 for s in d['financial_scenarios']:
  gross=d['profile']['hours_per_week']*d['profile']['loaded_hourly_usd']*52*s['saved_fraction']
  rec=s['monthly_software_assumption']*12
  net=gross-rec-s['setup_usd']
  if not math.isclose(gross,s['gross_annual']) or not math.isclose(net,s['year_one_net']):errors.append('Scenario math mismatch: '+s['scenario'])
  if not math.isclose(s['setup_usd']/((gross-rec)/12),s['payback_months']):errors.append('Payback mismatch: '+s['scenario'])
print('Words:',len(text.split()))
if errors:
 print('FAIL')
 for x in errors: print('-',x)
 sys.exit(1)
print('PASS: reference structural/arithmetic smoke checks only; human review still required.')
