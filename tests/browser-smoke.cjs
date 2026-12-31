// Optional browser checks. Set PLAYWRIGHT_PATH and CHROMIUM_PATH for an existing test installation.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
    args:process.env.SINGLE_PROCESS ? ['--single-process','--disable-gpu'] : []});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:800}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(path.join(root,'composer-preview.html')).href);
    const planner = page.locator('.planner');
    assert.match(await planner.locator('summary').innerText(), /60 min/);
    await planner.locator('summary').press('Enter');
    assert.equal(await planner.locator(':checked').count(),0);
    for (const [minutes,status] of [[30,'Likely enough'],[60,'Borderline'],[90,'At risk']]) {
      await planner.getByRole('radio',{name:minutes+' min'}).check();
      assert((await planner.getByRole('status').innerText()).startsWith(status));
    }
    await planner.getByRole('radio',{name:'90 min'}).press('Escape');
    assert.equal(await planner.getAttribute('open'),null);
    for (const source of ['stale','missing']) {
      await page.locator('#pace').selectOption(source);
      assert.equal(await planner.locator('summary').innerText(),'Pace estimate unavailable');
    }

    await page.setContent(`<style>*{box-sizing:border-box}body{font:18px/1.5 system-ui;color:#23251f;background:#fff;margin:0}
      main{max-width:790px;margin:10vh auto;padding:24px}h1{font:normal 46px/1.14 Georgia;margin:.25em 0 .5em}
      form{border:1px solid #bbb;border-radius:18px;padding:20px;background:white;margin:0}
      textarea{width:100%;height:65px;font:18px system-ui;border:none;background:transparent;color:inherit}
      .night,.night form{background:#262624;color:#fafafa}.night form{border-color:#777}</style>
      <main><small>AI Usage Tracker · Synthetic example</small><h1>Plan the rest of your session</h1>
      <p>Claude account usage</p><section><form><textarea aria-label="Example reply" placeholder="Write a reply…"></textarea></form></section></main>`);
    await page.evaluate(() => {
      const now=Date.now(),h=3600000;
      window.sample={claude:{updatedAt:now,windows:[
        {id:'five_hour',label:'Session',pct:80,resetsAt:now+2*h,lenMs:5*h},
        {id:'seven_day',label:'Weekly',pct:41,resetsAt:now+72*h,lenMs:168*h},
        {id:'other',label:'Provider bucket',pct:11}
      ]}};
      window.chrome ??= {}; window.chrome.storage={local:{get:async()=>window.sample,set:async()=>{}},
        onChanged:{addListener(fn){window.updateFixture=fn}}};
    });
    // Test fixture only. Production uses a closed shadow root.
    await page.evaluate(()=>{
      const attach=Element.prototype.attachShadow;
      Element.prototype.attachShadow=function(){return attach.call(this,{mode:'open'})};
    });
    for(const file of ['lib/model.js','lib/activity.js','content/clock.js','content/widget.js']) await page.addScriptTag({path:path.join(root,file)});
    await page.evaluate(()=>GaugeWidget.mount({site:'claude'}));
    const host=page.locator('#gauge-ext-host'), more=host.getByRole('button',{name:/Claude usage details/});
    await more.waitFor();
    const snapshot = await host.ariaSnapshot();
    assert.match(snapshot,/20% left/);assert.match(snapshot,/59% left.*Resets in 3d/);
    assert(await host.evaluate(el=>el.parentElement.tagName==='FORM'));
    assert.equal(await more.locator('.ring').count(),2);
    assert.equal(await host.locator('.strip').evaluate(el=>el.offsetHeight),26);
    const weekReset=more.locator('.week .reset');
    assert(await weekReset.isHidden());
    await more.hover();
    assert(await weekReset.isVisible());
    assert.equal(await weekReset.innerText(),'3d');
    assert(await host.locator('.card').isHidden());
    assert.equal(await more.getAttribute('aria-expanded'),'false');
    assert.equal(await more.evaluate(b=>getComputedStyle(b).backgroundColor),'rgba(0, 0, 0, 0)');
    assert.equal(await host.locator('.card').evaluate(el=>el===el.getRootNode().activeElement),false);
    const initial=await page.locator('textarea').boundingBox();
    await more.click();
    assert.match(await host.ariaSnapshot(),/Resets in 3d/);
    assert.deepEqual(await page.locator('textarea').boundingBox(),initial);
    await page.keyboard.press('Escape');
    const clock=host.getByRole('button',{name:'AI activity'});
    await clock.press('Enter');
    await host.getByRole('button',{name:'Enable activity'}).waitFor();
    assert.deepEqual(await page.locator('textarea').boundingBox(),initial);
    await page.keyboard.press('Escape');
    assert(await clock.evaluate(el=>el.getRootNode().activeElement===el));
    if(process.env.CAPTURE_MEDIA) {
      await page.evaluate(()=>document.documentElement.style.zoom='140%');
      await page.screenshot({path:path.join(root,'docs/media/session.png')});
      await more.click();
      await page.screenshot({path:path.join(root,'docs/media/all-readings.png')});
      await more.click();
      const tile = await page.addStyleTag({content:`
        html{zoom:1!important}body{background:#f6f5f0}main{margin:0;padding:24px;width:440px}
        main h1{font-size:32px;margin:6px 0}main p{margin:6px 0;font-size:16px}main textarea{height:28px}
        main form{padding:12px}main .more{font-size:12px}`});
      await page.screenshot({path:path.join(root,'docs/media/promo.png'),clip:{x:0,y:0,width:440,height:280}});
      await tile.evaluate(el=>el.remove());
    }
    await page.evaluate(()=>{document.body.classList.add('night');window.dispatchEvent(new Event('resize'))});
    assert(await host.locator('.root.dark').count());
    if(process.env.CAPTURE_MEDIA) await page.screenshot({path:path.join(root,'docs/media/session-dark.png')});

    // A clearly labelled equivalent inside the composer triggers compact native-session suppression.
    await page.locator('form').evaluate(form=>{
      const indicator=document.createElement('button');indicator.type='button';
      indicator.setAttribute('aria-label','Session usage: 20% remaining');indicator.textContent='20%';form.append(indicator);
    });
    await page.waitForFunction(()=>document.querySelector('#gauge-ext-host').shadowRoot.querySelector('.pill')?.innerText.includes('Week') && !document.querySelector('#gauge-ext-host').shadowRoot.querySelector('.pill').innerText.includes('Session'));
    await page.setViewportSize({width:375,height:700});
    await page.evaluate(async()=>{document.documentElement.style.zoom='200%';await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));});
    await more.press('Enter');
    await host.locator('.card').waitFor({timeout:3000});
    assert.match(await host.ariaSnapshot(),/Additional limit/);
    assert(await host.locator('.card').getByText('Session',{exact:true}).isVisible());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.keyboard.press('Escape');
    assert.equal(await more.getAttribute('aria-expanded'),'false');
    await page.evaluate(()=>window.updateFixture({settings:{newValue:{display:'float'}}},'local'));
    const pill=host.getByRole('button',{name:/Claude usage details/});
    for(const key of ['Enter','Space']){
      await pill.press(key);assert.equal(await pill.getAttribute('aria-expanded'),'true');
      await pill.press('Escape');assert.equal(await pill.getAttribute('aria-expanded'),'false');
    }
    await page.evaluate(()=>window.updateFixture({settings:{newValue:{display:'off'}}},'local'));
    assert.equal(await host.isVisible(),false);
    await page.setViewportSize({width:1280,height:800});
    // The example page exposes its own shadow root for fixture checks.
    const example=pathToFileURL(path.join(root,'docs/preview-case.html')).href;
    for(const site of ['claude','chatgpt']){
      await page.goto(example+'?design=row&state=Fresh&dark=true&level=98&site='+site);
      await host.waitFor();
      const {strip,week,session,clock,button}=await page.evaluate(()=>{
        const rect=selector=>shadow.querySelector(selector)?.getBoundingClientRect().toJSON();
        return {strip:rect('.strip'),week:rect('.window.week'),session:rect('.window:not(.week)'),
          clock:rect('.clock'),button:rect('.pill')};
      });
      if(site==='claude'){
        assert.equal(session.left,strip.left);
        assert(week.left>session.right && week.left-session.right<=20);
      }else{
        assert.equal(session,undefined);
        assert.equal(week.left,strip.left);
      }
      assert.equal(clock.right,strip.right);
      assert.equal(button.right,week.right);
      await page.mouse.move(week.x+8,week.y+8);
      const revealed=await page.evaluate(()=>{
        const rect=selector=>shadow.querySelector(selector).getBoundingClientRect().toJSON();
        return {reset:rect('.week .reset'),clock:rect('.clock'),text:shadow.querySelector('.pill').innerText,
          hidden:shadow.querySelector('.card').hidden};
      });
      assert(revealed.hidden && revealed.reset.width>0 && revealed.reset.left>=week.right);
      assert.equal(revealed.clock.left,clock.left);
      assert.doesNotMatch(revealed.text,/Codex/);
      await page.mouse.move((revealed.reset.right+clock.left)/2,week.y+8);
      assert(await page.evaluate(()=>!shadow.querySelector('.week .reset').offsetWidth));
      await page.locator('textarea').focus();
      await page.keyboard.press('Tab');
      assert(await page.evaluate(()=>shadow.querySelector('.week .reset').offsetWidth>0 && shadow.querySelector('.card').hidden));
      if(site==='claude'){
        await page.evaluate(()=>{
          const form=document.querySelector('form'), reply=document.createElement('div');
          reply.id='compact-reply';
          reply.style.cssText='display:flex;align-items:center;border-radius:14px;background:#303030;height:44px';
          const input=form.querySelector('textarea');
          input.style.cssText='flex:1;min-width:0;height:32px';
          reply.append(input,form.querySelector('footer'));
          const disclaimer=document.createElement('p');
          disclaimer.textContent='Example disclaimer';
          form.prepend(reply,disclaimer);
          window.dispatchEvent(new Event('resize'));
        });
        await page.locator('#compact-reply > #gauge-ext-host').waitFor();
        assert(await page.evaluate(()=>{
          const bounds=selector=>document.querySelector(selector).getBoundingClientRect();
          const strip=shadow.querySelector('.strip').getBoundingClientRect();
          return strip.top>=bounds('textarea').bottom && strip.top>=bounds('footer').bottom &&
            bounds('#compact-reply').bottom-strip.bottom>=6 && strip.bottom<bounds('form p').top;
        }));
      }
    }
    // Load the full content entrypoints on synthetic pages. This exercises
    // real DOM listeners and cleanup while a tab stays open.
    const manifest=require('../manifest.json');
    for (const hostname of ['chatgpt.com','gemini.google.com','claude.ai']) {
      const url='https://'+hostname+'/';
      await page.route(url,route=>route.fulfill({contentType:'text/html',body:
        '<form style="width:580px;border:1px solid;border-radius:20px"><textarea style="width:480px;height:80px"></textarea></form>'}));
      await page.goto(url);
      await page.evaluate(()=>{
        const listeners=new Set(), data={activityMode:{enabled:true}};
        window.calls=[];
        window.originalOpen=XMLHttpRequest.prototype.open;
        window.originalFetch=window.fetch=async url=>{calls.push(url);return {ok:true,json:async()=>({})}};
        window.chrome??={};
        chrome.runtime={onMessage:{addListener(){},removeListener(){}},sendMessage:async msg=>{
          calls.push(msg.type);
          if(msg.type==='start-hook') window.dispatchEvent(new Event('fixture-inject'));
        }};
        chrome.storage={onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)},
          local:{get:async()=>structuredClone(data),set:async patch=>{
            Object.assign(data,patch);
            const changes=Object.fromEntries(Object.entries(patch).map(([k,newValue])=>[k,{newValue}]));
            for(const fn of [...listeners])fn(changes,'local');
          }}};
        window.changeConsent=usageConsent=>chrome.storage.local.set({usageConsent,activityMode:null});
      });
      const hook=require('node:fs').readFileSync(path.join(root,'content/hook.js'),'utf8');
      await page.addScriptTag({content:"window.addEventListener('fixture-inject',()=>{"+hook+"});"});
      for(const entry of manifest.content_scripts)for(const file of entry.js)await page.addScriptTag({path:path.join(root,file)});
      const idle=async()=>{
        assert.equal(await host.count(),0);
        await page.locator('textarea').click();
        await page.keyboard.press('Enter');
        await page.evaluate(()=>{
          window.dispatchEvent(new Event('gauge-refresh'));
          document.dispatchEvent(new Event('visibilitychange'));
        });
        assert.deepEqual(await page.evaluate(()=>[fetch===originalFetch,XMLHttpRequest.prototype.open===originalOpen,calls]),[true,true,[]]);
      };
      await idle();
      await page.evaluate(()=>changeConsent(false));
      await idle();
      for(let cycle=0;cycle<2;cycle++){
        await page.evaluate(()=>changeConsent(true));
        await host.waitFor();
        assert.equal(await host.count(),1);
        assert.equal(await page.evaluate(()=>fetch===originalFetch),hostname==='claude.ai');
        assert.equal(await page.evaluate(()=>XMLHttpRequest.prototype.open===originalOpen),hostname!=='gemini.google.com');
        await page.locator('textarea').click();
        assert(!await page.evaluate(()=>calls.includes('activity')));
        await page.evaluate(()=>chrome.storage.local.set({activityMode:{enabled:true}}));
        await page.locator('textarea').click();
        assert(await page.evaluate(()=>calls.includes('activity')));
        await page.evaluate(async()=>{await changeConsent(false);calls.length=0;});
        await idle();
      }
      await page.unroute(url);
    }
    const popupURL=pathToFileURL(path.join(root,'popup/popup.html')).href;
    await page.addInitScript(() => {
      const now=Date.now();
      const fixture={usageConsent:true,hist:{claude:Array.from({length:6},(_,i)=>[now-(6-i)*60000,20+i])},
        claude:{updatedAt:now,windows:[{id:'five_hour',label:'Session',pct:25}]}};
      const onChange=[];
      window.chrome ??= {};
      window.chrome.runtime={sendMessage:async()=>{}};
      window.chrome.storage={local:{
        get:async()=>({...fixture,...JSON.parse(sessionStorage.getItem('prefs')||'{}')}),
        set:async patch=>{
          const saved=JSON.parse(sessionStorage.getItem('prefs')||'{}');
          sessionStorage.setItem('prefs',JSON.stringify({...saved,...patch}));
          onChange.forEach(fn=>fn(patch,"local"));
        }
      },onChanged:{addListener:fn=>onChange.push(fn)}};
    });
    await page.goto(popupURL);
    assert(await page.getByText('Recorded usage, last 7 days · 20–25% used').isVisible());
    await page.locator('#open-chatgpt').focus();
    await page.evaluate(()=>window.render());
    assert.equal(await page.evaluate(()=>document.activeElement.id),'open-chatgpt');
    await page.locator('#display').selectOption('float');
    await page.reload();
    assert.equal(await page.locator('#display').inputValue(),'float');
    await page.getByRole('button',{name:'Reset floating position'}).press('Enter');
    assert.deepEqual(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('prefs'))['pos:claude']),{right:16,bottom:16});
    assert.deepEqual(errors,[]);
    console.log('Browser fixtures passed: planner states, accessibility tree, native indicator, zoom/reflow, theme, keyboard, hidden mode, consent and teardown on all three sites.');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
