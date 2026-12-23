import os
from playwright.sync_api import sync_playwright
import fitz
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader'])
 t=b.new_page(reduced_motion='reduce')
 errors=[]
 t.on('pageerror',lambda x:errors.append(str(x)))
 t.set_default_timeout(4000)
 t.goto('http://127.0.0.1:8765')
 click=lambda a:t.locator('[data-a="'+a+'"]').first.click()
 for w in [320,375,430,768,1024,1440]:
  t.set_viewport_size(dict(width=w,height=830))
  t.wait_for_selector('h1')
  assert t.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
 assert t.locator('h1').inner_text()=='Welcome, Alok!'
 click('lang1')
 t.reload()
 t.wait_for_selector('[data-a="lang1"][aria-pressed=true]')
 assert 'विस्तृत नोट्स' in t.locator('#mode').inner_text()
 for w in [320,360,375,390,393,430,600,768,960,1024,1440]:
  t.set_viewport_size(dict(width=w,height=800))
  def check_width():
   assert t.evaluate("document.documentElement.scrollWidth<=innerWidth"), (w,t.locator('h1').inner_text())
  check_width()
  if w<=960:
   click('menu');click('settings');check_width();click('close')
   for i in [1,2,3,4,0]:
    t.locator('.dock button').nth(i).click()
    check_width()
  click('pack0')
  assert 'कूलॉम' in t.locator('.document').inner_text()
  check_width()
  for i in range(1,5):
   click('tab'+str(i));check_width()
  assert 'प्रश्न' in t.locator('.document').inner_text()
  click('tab0')
  if w<=960:t.locator('.dock button').first.click()
  else:click('nav0')
 click('pack0')
 t.evaluate("document.fonts.ready")
 hi_pdf=fitz.open(stream=t.pdf(),filetype='pdf')
 assert "नमूना" in "".join(page.get_text() for page in hi_pdf)
 click('nav0');click('lang0')
 click('login');click('close')
 click('pdf');t.locator('#file').set_input_files(dict(name='mock.pdf',mimeType='application/pdf',buffer=b'%PDF-'))
 assert 'mock.pdf' in t.locator('.file').inner_text()
 click('video');click('quick1');click('choose0');click('answer1');click('answer0')
 assert '2/2' in t.locator('.document').inner_text()
 click('tab3');t.locator('summary').click();click('next')
 assert 'Electric field' in t.locator('summary').inner_text()
 click('tab0')
 pdf=fitz.open(stream=t.pdf(),filetype='pdf')
 assert 'Electric field' in ''.join(p.get_text() for p in pdf)
 click('ask');assert t.locator('#context').input_value()=='0'
 click('nav3');assert '2/2' in t.locator('main').inner_text()
 click('settings');t.locator('[name=name]').fill('Alok');t.locator('#profile button').click()
 click('nav0');assert 'Alok' in t.locator('h1').inner_text()
 t.locator('.task:not(.done)').first.click()
 t.reload();assert t.locator('.task.done').count()==2
 click('timer');click('reset')
 assert not errors,errors
 print('Chromium flows and PDF passed')
