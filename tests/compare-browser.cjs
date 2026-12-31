// Run with the same Playwright installation as browser-smoke.cjs.
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:process.env.SINGLE_PROCESS ? ['--single-process','--disable-gpu'] : []});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:840},offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(2500);
    const buttons=page.locator('#collections button');
    const cards=page.locator('#studies article:visible');
    for (const file of ['docs/preview.html','review/quota-studies.html']){
      await page.goto(pathToFileURL(path.resolve(__dirname,'..',file)).href);
      assert.deepEqual(errors,[]);
      const bars=page.locator('.bar-example:visible');
      assert.equal(await bars.count(),3);
      for(const width of [1280,375]){
        await page.setViewportSize({width,height:840});
        const picks=page.locator('#circleChoices button');
        assert.equal(await picks.count(),10);
        for(const pick of await picks.all()){
          await pick.click();
          const sample=page.locator('.bar-example[data-kind=minimal]:visible').first();
          assert.equal(await sample.locator('.bar-quota').getAttribute('data-circle'),await pick.getAttribute('aria-label'));
          assert(await sample.locator('.bar-strip').evaluate(s=>s.offsetHeight===26 && s.scrollWidth<=s.clientWidth+3));
        }
        for(const name of ['Inside','Below','Both']){
          await page.click('#bar'+name);
          assert.equal(await bars.count(),name==='Both'?6:3);
          for(const bar of await bars.all()){
            const strip=bar.locator('.bar-strip');
            assert(await strip.evaluate(s=>s.offsetHeight<=28&&s.scrollWidth<=s.clientWidth+3));
            const reading=bar.locator('.bar-quota');
            await reading.hover();
            assert.equal(await reading.evaluate(b=>getComputedStyle(b).backgroundColor),'rgba(0, 0, 0, 0)');
            if(await bar.getAttribute('data-kind')==='minimal'){
              assert.equal(await bar.locator('.bar-popup:visible').count(),0);
              if(width===1280 && name!=='Both')assert(await reading.locator('[data-week]').isVisible());
              await reading.click();
            }
            assert.match(await bar.locator('.bar-popup:visible').innerText(),/1h 20m[\s\S]*3d 6h/);
            await bar.locator('.bar-clock').click();
            assert.match(await bar.locator('.bar-popup:visible').innerText(),/AI activity today/);
            await page.keyboard.press('Escape');
          }
        }
      }
      await page.setViewportSize({width:1280,height:840});
      await page.click('#pairedDark');
      await page.click('#inline');
      const inline=page.locator('#inlineQuota');
      assert.match(await inline.textContent(),/62%Session.*1h 20m.*38%Week/);
      assert.equal(await page.locator('#inlineClock').textContent(),'');
      const choices=page.locator('.ring-choice');
      assert.equal(await choices.count(),6);
      for(const width of [1280,375]){
        await page.setViewportSize({width,height:840});
        for(const choice of await choices.all()){
          await choice.click();
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          assert(await inline.evaluate(b=>b.scrollWidth<=b.clientWidth));
        }
      }
      await page.setViewportSize({width:1280,height:840});
      await choices.nth(2).click();
      assert.match(await inline.textContent(),/38%Week/);
      await inline.hover();
      assert.match(await page.locator('#pairedDetails').innerText(),/3d 6h/);
      await page.click('#inlineClock');
      assert(await page.isVisible('#inlineActivity'));
      await page.keyboard.press('Escape');
      await page.click('#compare');
      assert.equal(await cards.count(),4);
      for(const width of [1280,375]){
        await page.setViewportSize({width,height:840});
        if(width<500){
          await page.click('#pairedDark');
          await page.click('#showClock');
          await page.click('#pairedSmall');
        }
        for(let i=0;i<5;i++){
          await buttons.nth(i).click();
          assert.equal(await cards.count(),4);
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          if(process.env.CAPTURE_MEDIA && file.includes('review')){
            await page.screenshot({path:'/private/tmp/tracker-'+width+'-'+i+'.png',fullPage:true});
          }
          const first=cards.first();
          await first.locator('.heart').click();
          for(const card of await cards.all()){
            const btn=card.locator('.indicator'), panel=card.locator('.study-pop');
            await btn.click();
            assert(await panel.isVisible());
            assert.match(await panel.innerText(),/62% left/);
            assert.match(await panel.innerText(),/38% left/);
            await page.keyboard.press('Escape');
            assert(await panel.isHidden());
          }
        }
        if(width===1280){
          await page.click('#shortlist');
          assert.equal(await cards.count(),5);
          await cards.first().locator('.expand').click();
          assert.equal(await cards.count(),1);
          await cards.first().locator('.expand').click();
          await buttons.first().click();
          await cards.first().locator('.indicator').click();
          await cards.first().locator('.more').click();
          await page.getByRole('button',{name:'Enable activity'}).waitFor();
          await page.keyboard.press('Escape');
          await page.click('#pair');
          assert(await page.isVisible('#pairedQuota'));
          await page.click('#compare');
        }
      }
      await page.click('#archive summary');
      await page.click('#original');
      await page.frameLocator('iframe').locator('textarea').waitFor();
      await page.click('#close');
      assert.deepEqual(errors,[]);
      console.log(file,'passed');
      await page.setViewportSize({width:1280,height:840});
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
