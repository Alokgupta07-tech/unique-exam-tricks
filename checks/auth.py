import os
from playwright.sync_api import sync_playwright
import json,fitz,time
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=[])
 t=b.new_page(reduced_motion='reduce')
 t.set_default_timeout(4500)
 t.on('pageerror',lambda x:print(x))
 click=lambda a:t.locator('[data-a="'+a+'"]').first.click()
 t.goto('http://127.0.0.1:8765')
 t.wait_for_selector('h1')
 sample=t.evaluate("JSON.parse(localStorage.getItem('uet-demo-2'))")
 if not sample:
  t.locator('.task').first.click()
  sample=t.evaluate("JSON.parse(localStorage.getItem('uet-demo-2'))")
 calls=[]
 batches=[]
 reviews=[]
 scans=[]
 def mock(r):
  if '/api/study' in r.request.url:
   req=r.request.post_data_json
   assert req['context']['language']=='Hindi'
   calls.append(req['mode'])
   if req.get("pdf"):
    import base64
    doc=fitz.open(stream=base64.b64decode(req["pdf"]),filetype="pdf")
    assert len(req["pdf"]) <= 3500000 and len(doc) == 1
    scans.append((req["context"]["label"],req["mode"]))
    if len(scans)==2:return r.fulfill(status=503,json={"error":"Gemini busy"})
    if req["mode"]=="PDF review":
     assert req["draft"]
     return r.fulfill(json={"audit":"Scan checked","sections":[]})
    return r.fulfill(json=sample['packs'][0])
   if req['mode']=='PDF review':
    label=req['context']['label']
    reviews.append(label)
    assert req.get('transcript','').startswith("Page ") and "P" in req["draft"]
    if len(reviews)==2:return r.fulfill(status=422,json={"error":"Review unavailable."})
    if label!='Pages 118–125':return r.fulfill(json={'audit':'Checked original pages','sections':[]})
    assert 'P125' in req['draft']
    return r.fulfill(json={'audit':'Checked original pages','sections':[{**sample["packs"][0]["sections"][0],"topic":"Bonus topic","detail":"Extended worked example","revision":"Important worked step"}]})
   if req['mode']=='Lecture review':return r.fulfill(json={'audit':'Checked timeline','sections':[]})
   if req['mode']=='Paper analysis':assert 'Physics practice paper 2' in req.get('transcript',''),req.keys()
   if req.get('tags'):
    batches.append(req["context"]["label"])

    base=sample['packs'][0]
    return r.fulfill(json={**base,'sections':[{**base['sections'][0],'source':tag} for tag in req['tags']]})
   r.fulfill(json={'text':'**Check units first** $x^2$'} if req['mode']=='Tutor' else sample['packs'][0])
  else:r.fulfill(json={'version':1,'data':sample})
 t.route('**/api/study',mock)
 t.route('https://example.supabase.co/**',mock)
 t.evaluate("""s=>localStorage.setItem('sb-example-auth-token',JSON.stringify(s))""",dict(access_token='test',refresh_token='test',expires_at=int(time.time())+3600,user=dict(id='user',email='a@example.org')))
 t.on('dialog',lambda d:d.accept())
 t.reload()
 click('lang1')
 t.locator('#url').fill('https://youtu.be/abc12345678');t.locator('#create button').click()
 t.wait_for_selector('.document')
 click('nav0');click('tool2')
 pdf=fitz.open()
 for i in range(125):pdf.new_page().insert_text((100,100),'Physics practice paper 2 - Newton laws: F = ma. Find force for acceleration 3 and mass 2. Question '+str(i+1))
 raw=pdf.tobytes()
 t.locator('#file').set_input_files(dict(name='test.pdf',mimeType='application/pdf',buffer=raw))
 t.locator('#create button').click()
 t.get_by_text('saved on this device',exact=False).wait_for(timeout=15000)
 t.reload()
 click('lang1');click('tool2')
 t.locator('#file').set_input_files(dict(name='test.pdf',mimeType='application/pdf',buffer=raw))
 t.locator('#create button').click()
 t.wait_for_selector('.document',timeout=30000)
 assert batches[:3]==['Pages 1–9','Pages 10–18','Pages 19–27'],batches
 assert reviews==batches[:2]+batches[1:],reviews
 assert batches[-1]=='Pages 118–125',batches
 assert '118–125'  in t.locator('.document').inner_text()
 click('tab0');assert not t.locator('#auditFile').count()

 t.get_by_text("Bonus topic",exact=True).first.wait_for()
 assert t.locator('.document article').count()==126
 assert 'Important worked step' in t.locator('.document article').last.inner_text()
 assert 'Important worked step' in t.locator('.sheet').text_content()
 click('ask');t.locator('#chat input').fill('Help');t.locator('#chat button').click()
 t.get_by_text('Check units first',exact=False).wait_for()
 t.locator('#chatlog .tutor .katex').first.wait_for()
 assert calls==['Detailed notes','Lecture review']+['Paper analysis','PDF review']*2+['PDF review']+['Paper analysis','PDF review']*12+['Tutor'],calls
 # Force the single-page compression fallback for two oversized scans.
 click('nav0');click('pdf')
 t.locator('#mode').select_option(index=0)
 scan=fitz.open()
 for i in range(2):
  src=fitz.open()
  src.new_page(width=1200,height=1200).insert_text((60,60),"Newton laws, example %d" % i)
  page=scan.new_page()
  page.insert_image(page.rect,pixmap=src[0].get_pixmap())
 payload=scan.tobytes(deflate=False)
 assert len(payload)>6000000
 t.locator('#file').set_input_files(dict(name='scans.pdf',mimeType='application/pdf',buffer=payload))
 t.locator('#create button').click()
 t.get_by_role('status').filter(has_text='15').wait_for(timeout=18000)
 t.wait_for_selector('.document',timeout=45000)
 assert scans[:3]==[("Pages 1–1","Detailed notes"),("Pages 1–1","PDF review"),("Pages 1–1","PDF review")]
 assert scans[:1]+scans[2:]==[(label,m) for label in ['Pages 1–1','Pages 2–2'] for m in ['Detailed notes','PDF review']],scans
 assert 'Scan checked' in t.locator('.document').inner_text()
 t.wait_for_load_state("networkidle")
 t.unroute_all(behavior="wait")
 b.close()
 print('Mock signed-in browser flows passed')

