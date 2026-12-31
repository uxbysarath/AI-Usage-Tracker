// SVG artwork shared by the gallery and the actual synthetic composer.
(function (g) {
  const count = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
  const path = (d,fill,more='') => '<path d="'+d+'" fill="'+fill+'" '+more+'/>';
  const rect = (x,y,w,h,r,fill) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>';
  const dot = (x,y,r,fill) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
  const text = (x,y,s,fill,size=12,weight=650) => '<text x="'+x+'" y="'+y+'" fill="'+fill+
    '" font-family="system-ui, Arial, sans-serif" font-size="'+size+'" font-weight="'+weight+
    '" text-anchor="middle" letter-spacing="-.35">'+s.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</text>';
  const within = x => Math.min(1,Math.max(0,x));
  function render(design,view,dark=false,id='quota'){
    const p=within(1-view.empty/100);
    const ink=dark?'#f6f6f4':'#232627', ground=dark?'#262728':'#fff';
    const muted=dark?'#515457':'#dce0e4', dim=dark?'#91969c':'#9ea5ac';
    const alert=dark?'#ff947a':'#c14429';
    const color=(light,night)=>view.low?alert:dark?night:light;
    const number=view.number, numericWidth=28+Math.max(0,number.length-3)*7;
    let defs='', body='', w=20, solo=false;
    const url=key=>'url(#'+id+'-'+key+')';
    function grad(key,colors,diagonal=false){
      defs+='<linearGradient id="'+id+'-'+key+'" x1="0" y1="0" x2="'+(diagonal?1:0)+'" y2="1">'+
        colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
      return url(key);
    }
    function clip(key,mask,art){
      defs+='<clipPath id="'+id+'-'+key+'">'+mask+'</clipPath>';
      return '<g clip-path="'+url(key)+'">'+art+'</g>';
    }
    const opacity=(a,art)=>'<g opacity="'+a+'">'+art+'</g>';
    if(design==='layers'){
      const violet=grad('violet',[color('#9997ff','#c8bcff'),color('#5343d4','#8271ff')],true);
      const tile='M1 0 L9.2 -4.4 Q10 -4.8 10.8 -4.4 L19 0 Q19.8 .5 19 1 L10.8 5.4 Q10 5.8 9.2 5.4 L1 1 Q.2 .5 1 0Z';
      body=count(4,i=>{
        const f=within(p*4-i);
        const face=path(tile,muted)+opacity(Math.sqrt(f),path(tile,violet));
        return '<g transform="translate(0 '+(18-i*3)+')">'+path(tile,ground,'stroke="'+ground+'" stroke-width="1.5"')+face+
          opacity(.48,path('M2 .4 L10 4.6 L18 .4 L10 3.3Z',ground))+'</g>';
      });
    } else if(design==='tide'){
      const water=grad('water',[color('#00b8ae','#5cf4db'),color('#0065b2','#1781ea')],true);
      const y=23-p*18, amplitude=Math.min(3,18*p,18*(1-p));
      const glass=rect(1,5,18,18,5.5,dark?'#24444c':'#dcf1f5');
      const wave='M0 '+y+' q5 -'+amplitude+' 10 0 t10 0 V26 H0Z';
      const crest='M0 '+y+' q6 '+amplitude+' 11 0 t10 0 V26 H0Z';
      body=glass+clip('glass',glass,(p?opacity(.55,path(crest,water))+path(wave,water):'')+
        opacity(.65,path('M3 10 Q3 7 6 7','none','stroke="white" stroke-width="1.2" stroke-linecap="round"')));
      body+='<rect x="1.3" y="5.3" width="17.4" height="17.4" rx="5.2" fill="none" stroke="'+ink+'" stroke-opacity=".16" stroke-width=".6"/>';
    } else if(design==='pass'){
      const period=view.period || 'Limit';
      const stub=Math.max(25,Math.ceil(period.length*5.6+13));
      w=stub+numericWidth+11;
      solo=true;
      const paper=dark?'#3b414b':'#e9eff9',print=color('#28416d','#e5ecff');
      const cut='M3 4 H'+(w-3)+' Q'+w+' 4 '+w+' 7 V11.5 a2.5 2.5 0 0 0 0 5 V21 q0 3 -3 3 H3 q-3 0 -3 -3 V16.5 a2.5 2.5 0 0 0 0 -5 V7 Q0 4 3 4Z';
      body=path(cut,paper)+clip('ticket',path(cut,ink),rect(0,4,stub,20,0,dark?'#647baa':'#435e93'))+
        path('M'+stub+' 5v18','none','stroke="'+ground+'" stroke-width="1.2" stroke-dasharray="1.4 1.6"')+
        text(stub/2,17.5,period,'white',10,600)+text((stub+w)/2,18.25,number,print);
    } else if(design==='eclipse'){
      w=22;
      // A curved terminator makes a crescent at low capacity and a full moon at 100%.
      const glow=grad('lunar',[color('#ffce61','#fff1ac'),color('#cb6228','#fa9b46')],true);
      const r=8.25, cx=9.2, h=14, k=1-2*p;
      const phase='M'+cx+' '+(h-r)+' a'+r+' '+r+' 0 0 1 0 '+2*r+' '+
        (Math.abs(k)<.001?'V'+(h-r):'a'+Math.abs(r*k)+' '+r+' 0 0 '+Number(k<0)+' 0 '+(-2*r))+'Z';
      body=dot(cx,h,r,dark?'#565160':'#353441')+(p?path(phase,glow):'')+
        path('M18 3 L18.9 5.7 L21.6 6.6 L18.9 7.5 L18 10.2 L17.1 7.5 L14.4 6.6 L17.1 5.7Z',ink,'stroke="'+ground+'" stroke-width=".85" paint-order="stroke"');
    } else if(design==='weave'){
      w=44; solo=true;
      const ribbon=grad('ribbon',[color('#167e9a','#70edee'),color('#5163d4','#aaa1ff')],true);
      const ribbonArt=c=>count(4,j=>{
        const dy=(j-1.5)*1.25;
        const curve='M1 '+(10+dy)+' c7 0 7 9 14 9 s7 -10 14 -10 s7 9 14 9';
        const mirror='M1 '+(18+dy)+' c7 0 7 -9 14 -9 s7 10 14 10 s7 -9 14 -9';
        return path(curve+' '+mirror,'none','stroke="'+c+'" stroke-width=".84" stroke-linecap="round"');
      });
      body=ribbonArt(muted)+clip('thread',rect(0,0,p*w,28,0,ink),ribbonArt(ribbon));
    } else if(design==='fan'){
      w=27;
      body=count(8,i=>{
        const leaf='M-1.4 0 L-3.2 -11.8 Q-3.4 -13.3 -2 -13.3 H2 Q3.4 -13.3 3.2 -11.8 L1.4 0Z';
        const tone=['#9b3a26','#b44727','#c75020','#df6027','#ea7228','#f78c37','#ffab50','#ffca73'][i];
        return '<g transform="translate(13.5 20.5) rotate('+(-54+i*15.5)+') scale(.92 1.03)">'+
          path(leaf,muted,'stroke="'+ground+'" stroke-width="1.05"')+
          opacity(within(p*8-i),path(leaf,view.low?alert:tone))+'</g>';
      })+dot(13.5,20.5,2.35,ground)+dot(13.5,20.5,1.45,ink);
    } else if(design==='ink'){
      w=numericWidth+14; solo=true;
      const base=text(w/2+2,19.25,number,dark?'#abadbe':'#696e83',15,800);
      const dye=text(w/2+2,19.25,number,color('#4331b2','#b6a7ff'),15,800);
      const y=19.25-11.5*p;
      body=base+clip('dye',rect(0,y,w,13,0,ink),dye)+
        path('M0 '+(y-1.8)+' l2.8 1.8 -2.8 1.8Z',color('#5744cb','#c8bdff'));
    } else if(design==='mosaic'){
      w=21;
      body=count(16,i=>{
        const col=i%4,row=Math.floor(i/4),x=10.5+(col-row)*2.8,y=14+(3-col-row)*2.8;
        const tile='M'+x+' '+(y-2.45)+' l2.45 2.45 -2.45 2.45 -2.45 -2.45Z';
        const rank=[0,1,3,6,2,4,7,10,5,8,11,13,9,12,14,15][i];
        const green=color(['#006b55','#088c78','#16a18a','#47b59d'][col],['#1cb892','#30c89d','#65dfb8','#92eacc'][col]);
        return path(tile,muted)+opacity(within(p*16-rank),path(tile,green));
      });
    } else if(design==='scale'){
      w=37;
      body=count(17,i=>{
        const len=i%4===0?10:i%2===0?7:4;
        return rect(2+i*2,20-len,1,len,.5,i/16<=p && p?ink:dim);
      });
      const x=2.5+p*32;
      body+=path('M'+(x-2.5)+' 7 h5 l-2.5 3.2Z',color('#d75522','#ff9d6a'))+
        rect(x-.75,11,1.5,10,.75,color('#d75522','#ff9d6a'));
    } else if(design==='prism'){
      const jewel=c=>path('M10 3.5 19 8.5 19 18.5 10 24 1 18.5 1 8.5Z',c[0])+
        path('M1 8.5 10 13.6 10 24 1 18.5Z',c[1])+path('M19 8.5 10 13.6 10 24 19 18.5Z',c[2])+
        opacity(.25,path('M1 8.5 10 3.5 10 13.6Z M19 8.5 10 24 10 13.6Z','white'))+
        opacity(.35,path('M1 8.5 10 13.6 19 8.5 M10 13.6 V24','none','stroke="white" stroke-width=".6"'));
      const cut=24-p*20.5;
      body=jewel(dark?['#616773','#434655','#373a46']:['#e8ebf4','#d8deec','#b6bfd6'])+
        clip('stone',rect(0,cut,20,22,0,ink),jewel(view.low?[alert,'#f08a72','#c24835']:['#7ae4fc','#4685f0','#4942ce']));
    } else throw new Error('Unknown quota design');
    if(!solo){
      const x=w+5+numericWidth/2;
      w+=5+numericWidth;
      body+=text(x,18.25,number,ink);
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="'+w+'" height="28" viewBox="0 0 '+w+' 28"><defs>'+defs+'</defs>'+body+'</svg>';
  }
  g.QuotaSymbols={render};
})(globalThis);
