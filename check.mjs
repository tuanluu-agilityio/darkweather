import {chromium} from 'playwright-core'
const b=await chromium.launch({executablePath:process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-win64/chrome-headless-shell.exe'})
try{
const p=await b.newPage({viewport:{width:1360,height:950},deviceScaleFactor:.6})
p.setDefaultTimeout(15000)
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
const assert=(ok,msg)=>{if(!ok){console.error('ASSERT FAILED: '+msg);process.exitCode=1}else console.log('ok: '+msg)}
// Review Focus 1: favorites saved by the old app have scene:3 and no art field
await p.addInitScript(()=>{if(!sessionStorage.seeded){sessionStorage.seeded=1;localStorage.setItem('favorites',JSON.stringify([{name:'Tokyo',sub:'Nhật Bản',lat:35.68,lon:139.69,scene:3}]))}})
const soundReqs=[];p.on('request',r=>{if(r.url().includes('/sounds/'))soundReqs.push(r.url())})
// Review Focus 4: one sound file is broken
await p.route('**/sounds/rain.mp3',r=>r.fulfill({status:404}))
const base=process.argv[2]||'http://localhost:4173'
await p.goto(base+'/?debug')
await p.waitForSelector('.week')
await p.waitForTimeout(700)
await p.screenshot({path:'check-wide.png'})
const art=i=>p.locator('.card .art').nth(i).evaluate(e=>getComputedStyle(e).backgroundImage)
assert((await art(0)).includes('/scenes/danang.webp'),'Đà Nẵng card uses danang.webp')
await p.getByText('Thế giới').click()
await p.waitForTimeout(300)
assert((await art(0)).includes('/scenes/world.webp'),'old saved favorite (scene:3) renders world art')
await p.getByText('Việt Nam',{exact:true}).click()
await p.waitForSelector('.week')
// sound toggle: in the header, off by default, nothing downloaded until enabled
assert(await p.locator('header #sound').count()===1,'sound button is in the header')
assert(await p.getAttribute('#sound','aria-pressed')==='false','sound is off on first visit')
assert(soundReqs.length===0,'no sound file requested before enabling')
await p.click('#sound')
assert(await p.evaluate(()=>localStorage.getItem('ambience-sound'))==='1','sound choice is remembered')
assert(await p.getAttribute('#sound','aria-pressed')==='true','button shows sound on')
// each card's art follows its own place's weather, independent of the selection
const wx=()=>p.evaluate(()=>[...document.querySelectorAll('.card')].map(c=>[c.dataset.wx,c.querySelector('.wx-over')?1:0]))
const expected=await p.evaluate(()=>window.__wx())
const before=await wx()
assert(JSON.stringify(before.map(x=>x[0]))===JSON.stringify(expected)&&before.every(x=>x[1]),'cards carry their own data-wx '+JSON.stringify(before))
await p.locator('.card').nth(2).click();await p.waitForTimeout(200)
assert(JSON.stringify(await wx())===JSON.stringify(before),'selecting a card does not change other cards')
await p.locator('.card').nth(0).click()
// page scene follows the selected place
assert(await p.locator('.ambience-bg > .on').count()===1,'one background tint is on')
assert(await p.locator('canvas.ambience-fx').count()===1,'weather canvas present')
// Review Focus 3: rapid switching leaves at most 2 live canvas layers
for(let i=0;i<6;i++){await p.locator('.card').nth(i%3).click();await p.waitForTimeout(250)}
await p.waitForTimeout(2000)
assert(await p.evaluate(()=>window.__ambienceLayers())<=2,'rapid switching keeps <= 2 canvas layers')
// Review Focus 3/4: after rapid switching only the last place's tracks stay audible; broken rain.mp3 does not throw
const wanted=await p.evaluate(()=>window.__ambienceWanted())
const levels=await p.evaluate(()=>window.__ambienceLevels())
const audible=Object.entries(levels).filter(([,v])=>v>0.01).map(([k])=>k).sort()
assert(JSON.stringify(audible)===JSON.stringify(wanted.filter(t=>t!=='wind'&&t!=='rain').sort()),'audible tracks match current kind '+JSON.stringify({audible,wanted}))
assert(await p.getAttribute('#sound','aria-pressed')==='true','toggle still on after a broken file')
await p.locator('.card').nth(1).click()
await p.getByText('°F').click()
await p.getByText('Mưa',{exact:true}).click()
await p.setViewportSize({width:390,height:844})
await p.waitForTimeout(300)
// Review Focus 5: canvas follows the viewport
const cw=await p.evaluate(()=>{const c=document.querySelector('canvas.ambience-fx');return [c.width,Math.round(390*Math.min(devicePixelRatio,2))]})
assert(cw[0]===cw[1],'canvas width follows viewport after resize '+cw)
await p.screenshot({path:'check-phone.png',fullPage:true})
console.log(await p.locator('body').innerText(),await p.evaluate(()=>document.body.scrollWidth))
await p.locator('input').fill('Paris')
await p.locator('.menu button').first().click()
await p.locator('.star').click()
await p.waitForSelector('.week')
console.log(await p.locator('h2').first().innerText())
// Review Focus 2: no data for the selected place -> no scene, no crash
const q=await b.newPage({viewport:{width:1000,height:800}})
q.on('pageerror',e=>errors.push(e.message))
await q.route('**/api.open-meteo.com/**',r=>r.abort())
await q.goto(base+'/?debug');await q.waitForTimeout(1500)
assert(await q.locator('.ambience-bg > .on').count()===0,'no tint while the selected place has no data')
assert(await q.evaluate(()=>window.__ambienceLayers())===0,'no canvas layers without data')
await q.close()
assert(errors.length===0,'no page errors')
}finally{await b.close()}
