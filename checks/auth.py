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
 def mock(r):
  if '/api/study' in r.request.url:
   req=r.request.post_data_json
   assert req['context']['language']=='Hindi'
   calls.append(req['mode'])
   if req['mode']=='PDF review':
    assert req['pdf'].startswith("JVBER") and "P125" in req["context"]["outline"]
    return r.fulfill(json={'audit':'Checked original pages','sections':[{**sample["packs"][0]["sections"][0],"topic":"Bonus topic","revision":"Important worked step"}]})
   if req['mode']=='Lecture review':return r.fulfill(json={'audit':'Checked timeline','sections':[]})
   if req['mode']=='Paper analysis':assert 'Physics practice paper 2' in req.get('transcript',''),req.keys()
   if req.get('tags'):
    batches.append(req["context"]["label"])
    if len(batches)==2:return r.fulfill(status=503,json={"error":"Service unavailable."})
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
 assert batches[:3]==['Pages 1–9','Pages 10–18','Pages 10–18'],batches
 assert batches[-1]=='Pages 118–125',batches
 assert '118–125'  in t.locator('.document').inner_text()
 click('tab0');assert t.locator('.document article').count()==125
 t.locator('#auditFile').set_input_files(dict(name='test.pdf',mimeType='application/pdf',buffer=raw))
 t.get_by_text("Bonus topic",exact=True).first.wait_for()
 assert t.locator('.document article').count()==126
 assert 'Important worked step' in t.locator('.document article').last.inner_text()
 assert 'Important worked step' in t.locator('.sheet').text_content()
 click('ask');t.locator('#chat input').fill('Help');t.locator('#chat button').click()
 t.get_by_text('Check units first',exact=False).wait_for()
 t.locator('#chatlog .tutor .katex').first.wait_for()
 assert calls==['Detailed notes','Lecture review']+['Paper analysis']*15+['PDF review','Tutor'],calls
 t.wait_for_load_state("networkidle")
 t.unroute_all(behavior="wait")
 b.close()
 print('Mock signed-in browser flows passed')

