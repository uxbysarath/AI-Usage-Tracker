// Use Chrome for Testing by default. --fixture is the offline popup fallback
// for environments with only chrome-headless-shell (no extension support).
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {pathToFileURL} = require('node:url');
const version=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../manifest.json'),'utf8')).version;
const dir = path.resolve(__dirname,'../release/ai-usage-tracker-'+version);
const fixture = process.argv.includes('--fixture');
const args = ['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND'];
if (process.env.SINGLE_PROCESS) args.push('--single-process','--disable-gpu');
if (!fixture) args.push('--disable-extensions-except='+dir,'--load-extension='+dir);

async function checkCards(page) {
  const downloads = [];
  page.on('download', file => downloads.push(file));
  const button = name => page.getByRole('button',{name,exact:true});
  await button('View recap').click();
  for (const period of ['Day','Week','Month','Year']) {
    await button(period).click();
    await button('Share card').click();
    const canvas=page.locator('canvas');
    const label=await canvas.getAttribute('aria-label');
    assert.match(label,new RegExp('My AI '+period.toLowerCase()+'.*estimated active browser time.*Claude.*ChatGPT.*Gemini'));
    const preview=await canvas.evaluate(c=>c.toDataURL());
    assert.equal(downloads.length,0);
    const [file]=await Promise.all([page.waitForEvent('download'),button('Download PNG').click()]);
    assert.match(file.suggestedFilename(),new RegExp('^ai-usage-'+period.toLowerCase()+'-.*\\.png$'));
    const bytes=fs.readFileSync(await file.path());
    assert.equal(bytes.readUInt32BE(16),1080);
    assert.equal(bytes.readUInt32BE(20),1080);
    assert.equal(bytes.toString('base64'),preview.split(',')[1]);
    assert.equal(downloads.shift(),file);
    await button('Back to recap').click();
    assert.equal(await button(period).getAttribute('aria-pressed'),'true');
    console.log(period,'preview matches explicit 1080 × 1080 download');
  }
}

async function run() {
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ai-usage-release-'));
  let browser;
  try {
    const launch=async()=>{
      browser=await chromium.launchPersistentContext(profile,{
        channel:process.env.CHROMIUM_PATH?undefined:'chromium',executablePath:process.env.CHROMIUM_PATH,
        headless:true,args,acceptDownloads:true,timeout:15000
      });
      browser.setDefaultTimeout(5000);
      if (fixture) {
        await browser.addInitScript(()=>{
          const listeners=new Set();
          const get=async()=>JSON.parse(localStorage.getItem('state')||'{}');
          const set=async patch=>{
            const state=await get();
            localStorage.setItem('state',JSON.stringify({...state,...patch}));
            const changes=Object.fromEntries(Object.entries(patch).map(([k,newValue])=>[k,{newValue,oldValue:state[k]}]));
            listeners.forEach(fn=>fn(changes,'local'));
          };
          window.chrome??={};
          window.chrome.storage={local:{get,set},onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)}};
          window.chrome.runtime={sendMessage:async msg=>{
            if (msg.type==='refresh-claude') window.refreshed=true;
            if (msg.action==='enable') await set({activityMode:{enabled:true,since:new Date().toLocaleDateString('sv-SE')}});
            return true;
          }};
        });
        return pathToFileURL(path.join(dir,'popup/popup.html')).href;
      }
      const worker=browser.serviceWorkers()[0]||await browser.waitForEvent('serviceworker');
      assert.equal(await worker.evaluate(()=>chrome.runtime.getManifest().version),version);
      return new URL('popup/popup.html',worker.url()).href;
    };
    const url=await launch();
    const errors=[];
    let page=browser.pages().find(p=>p.url()===url)||await browser.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    const github=page.getByRole('link',{name:'GitHub',exact:true});
    assert.equal(await github.getAttribute('href'),'https://github.com/uxbysarath/AI-Usage-Tracker');
    assert.equal(await github.getAttribute('target'),'_blank');
    assert.equal(await github.getAttribute('rel'),'noopener noreferrer');
    const state=()=>page.evaluate(()=>chrome.storage.local.get(null));
    const off=async()=>{
      assert.equal(await page.locator('main').isVisible(),false);
      if(fixture)assert(!await page.evaluate(()=>window.refreshed));
      else {
        assert(!await page.evaluate(()=>chrome.alarms.get('refresh')));
        assert(!await page.evaluate(()=>chrome.runtime.sendMessage({type:'refresh-claude'})));
      }
    };
    await page.locator('#decline').waitFor();
    await off();
    await page.click('#decline');
    await page.locator('#decline').waitFor({state:'hidden'});
    await page.reload();
    await page.locator('#enable').waitFor();
    assert.equal((await state()).usageConsent,false);
    await off();
    await page.click('#enable');
    await page.locator('#disable').waitFor();
    assert.equal((await state()).usageConsent,true);
    if(!fixture) await page.waitForFunction(async()=>!!await chrome.alarms.get('refresh'));
    assert(!(await state()).activityMode?.enabled);
    await page.click('#activity summary');
    await page.getByText('Enable activity',{exact:true}).click();
    await page.getByText('View recap',{exact:true}).waitFor();
    assert.equal((await state()).activityMode.enabled,true);
    await page.evaluate(()=>chrome.storage.local.set({activityDays:{
      [new Date().toLocaleDateString('sv-SE')]:{claude:600000,chatgpt:300000,gemini:120000}
    }}));
    await checkCards(page);
    await page.click('#disable');
    await page.locator('#enable').waitFor();
    assert.equal((await state()).activityMode.enabled,false);
    if (fixture) await page.reload();
    else {
      await browser.close();
      assert.equal(await launch(),url);
      page=await browser.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(url);
    }
    await page.locator('#enable').waitFor();
    assert.equal((await state()).usageConsent,false);
    await off();
    // A legacy clock must never be resumed implicitly by a usage grant.
    const retained=await state();
    await page.evaluate(()=>chrome.storage.local.set({activityMode:{enabled:true,since:'2026-01-01'}}));
    await page.click('#enable');
    await page.locator('#disable').waitFor();
    assert.equal((await state()).activityMode.enabled,false);
    assert.deepEqual((await state()).activityDays,retained.activityDays);
    await page.click('#disable');
    await page.locator('#enable').waitFor();
    assert.deepEqual(errors,[]);
    console.log(fixture?'Packaged popup fixture passed including reload':'Installed extension passed including browser restart');
  } finally {
    await browser?.close();
    fs.rmSync(profile,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
