"""End-to-end checks for a locally served Tafi Fit. Requires playwright, Chromium, ffmpeg."""
import os
import subprocess
import tempfile
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
# Four full synthetic squat cycles through the actual media import + review path.
MODEL="""
export const FilesetResolver={forVisionTasks:()=>null}
export const PoseLandmarker={createFromOptions:()=>({detectForVideo:(canvas)=>{
const t=document.querySelector('video').currentTime%2,p=Array.from({length:33},()=>({x:0,y:0,visibility:0}))
const down=t>.45&&t<1.25
for(const [i,x,y] of [[11,.42,.1],[23,down?.28:.5,down?.58:.3],[25,.5,.58],[27,.5,.85],[31,.56,.88]])p[i]={x,y,visibility:1}
return {landmarks:[p]}
}})}
"""
def run():
    with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
        clip=Path(d)/'sample.webm'
        subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','color=gray:size=320x240:rate=12','-f','lavfi','-i','sine=frequency=440','-t','8','-c:v','libvpx','-g','4','-c:a','libopus',str(clip)],check=True)
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT/'webapp')))
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        page=browser.new_page(viewport={'width':375,'height':812},has_touch=True,is_mobile=True)
        errors=[]
        page.on('pageerror',lambda exc:errors.append(str(exc)))
        page.route('**/vision_bundle.mjs',lambda r:r.fulfill(content_type='application/javascript',body=MODEL))
        page.goto('http://127.0.0.1:'+str(server.server_port))
        page.wait_for_selector('#list .row')
        assert page.locator('#list .row').count()==112
        page.select_option('#gear',label='Xà')
        page.fill('#search','treo xa')
        assert page.locator('#list .row').count()==1
        page.click('#list .row')
        assert page.inner_text('#name')=='Hanging knee raise'
        page.select_option('#gear',value='')
        page.fill('#search','squat')
        page.locator('#list .row').first.click()
        page.fill('#search','bung')
        assert 'Crunch' in page.inner_text('#list')
        page.fill('#search','')
        page.click('#pattern')
        page.fill('#target','4')
        for i in range(2):
            page.locator('#file').set_input_files(str(clip))
            page.wait_for_selector('#review:visible',timeout=30000)
            assert page.inner_text('#count')=='4',page.inner_text('#status')
            assert '4/4 rep' in page.inner_text('#insights')
            assert 'Độ đều' in page.inner_text('#insights')
            page.locator('#reps button').first.click()
            page.wait_for_function("document.querySelector('video').currentTime > 0.5")
            page.click('#trace')
            assert page.inner_text('#count')=='4'
            if not i:
                page.uncheck('#skeleton')
                page.check('#skeleton')
                page.check('#sound')
                page.click('#export')
                page.click('#cancelExport')
                page.wait_for_selector('#export:enabled')
                with page.expect_download(timeout=20000) as dl:
                    page.click('#export')
                out=Path(d)/'output.webm'
                dl.value.save_as(out)
                streams=subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type',str(out)]).decode()
                assert 'video' in streams and 'audio' in streams,streams
            page.click('#save')
            page.wait_for_selector('#save:disabled')
            page.click('#back')
        page.reload()
        page.click('#records')
        page.select_option('#exerciseFilter','Squat')
        assert '8 rep' in page.inner_text('#trends')
        assert page.locator('details summary:visible').count()==2
        page.locator('#entries summary').first.click()
        page.locator('#entries button').first.click()
        assert page.locator('#entries summary').count()==1
        page.on('dialog',lambda dlg:dlg.accept())
        page.click('#clear')
        page.wait_for_selector('#entries summary',state='detached')
        page.evaluate('window.fitBack()')
        assert page.is_visible('#home')
        page.click('#live')
        page.wait_for_selector('#toast:visible',timeout=8000)
        assert page.is_visible('#home')
        browser.close()
        server.shutdown()
        assert not errors,errors
        print('PASS: import, replay, seek, export, audio, history, navigation, camera denied')
if __name__=='__main__':
    run()
