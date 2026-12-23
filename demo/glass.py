# Builds the 1.9 mockup: the touchable demo, plus a strip to compare looks and hear voices.
import base64,glob,os,json
d=os.path.dirname(os.path.abspath(__file__));h=open(d+'/index.html').read()
a={os.path.basename(f)[:-4]:'data:audio/mpeg;base64,'+base64.b64encode(open(f,'rb').read()).decode() for f in sorted(glob.glob('/tmp/vox/say2/*.mp3'))}
h=h.replace('<title>Oddman OS demo</title>','<title>Oddman OS 1.9 mockup</title>').replace('Touchable demo of Oddman OS','Touchable 1.9 mockup of Oddman OS with frosted glass, plan gauges and voice samples. Oddman OS is')
k=h.rfind('})();\n</script>') if h.rfind('})();\n</script>')>0 else h.rfind('})();</script>')
assert k>0;h=h[:k]+";window.OD={U,D,SHEET,bot,NAME,BOTS,draw,go,openRoom};"+h[k:]
x='''<style>#os{height:calc(var(--h,100dvh) - 60px)!important}:root{--sb:10px!important}.heroBox{width:clamp(76px,min(68vw,calc(var(--h,100dvh) - 526px)),300px)!important}#line{margin-top:8px!important;min-height:0!important}
#cmp{position:fixed;z-index:50;left:0;right:0;bottom:0;height:60px;padding:0 10px;display:flex;align-items:center;justify-content:center;gap:8px;font:600 13px Inter,system-ui;background:#101018;color:#fff}
#cmp div{display:flex;background:#24242f;border-radius:18px;padding:3px}#cmp button{all:unset;box-sizing:border-box;cursor:pointer;height:38px;padding:0 10px;border-radius:16px;display:grid;place-items:center;color:#c3c4d2;-webkit-tap-highlight-color:transparent}#cmp button.on{background:#fff;color:#14141a}#cmp button:active{opacity:.6}#cmp button:focus-visible{outline:2px solid #8f8cff}
.smp{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}.smp button{height:44px;border-radius:15px;font-size:13px!important;font-weight:600;text-align:center!important;background:var(--fill)}.smp button.on{background:var(--ink);color:var(--inv)}</style>
<nav id="cmp" aria-label="Compare the mockups"><div role="group" aria-label="Look"><button data-l="solid">Solid</button><button data-l="frost">Frost</button><button data-l="clear">Liquid</button></div><div role="group" aria-label="New screens"><button data-s="plans">Plans</button><button data-s="lead">Lead</button><button data-s="mvoices">Voices</button></div></nav>
<script>(()=>{const SAY='''+json.dumps(a)+''';const {U,D,SHEET,bot,NAME,BOTS,draw}=OD,os=document.querySelector('#os');let au,on='';
const look=(l)=>{os.dataset.look=l;document.querySelectorAll('#cmp [data-l]').forEach(b=>{b.classList.toggle('on',b.dataset.l===l);b.setAttribute('aria-pressed',b.dataset.l===l)});Light.ripple()};look('frost');
SHEET.mvoices=()=>['Voices',`<div class="gap"><p class="sub" style="padding:0 4px">Tap to listen, then tell me one per bot.</p>${['o',...BOTS].map(b=>`<div class="glass card" data-k="${b}" style="padding:8px 14px 14px"><div class="row" style="gap:8px">${bot(b,on.startsWith(b)?'speak':'idle',56)}<span class="b grow" style="font-size:17px">${NAME[b]}</span></div><div class="smp">${['Today','Clean 1','Clean 2','Real'].map((n,i)=>`<button class="tap ${on===b+'-'+i?'on':''}" data-play="${b}-${i}" data-k="${i}" aria-label="${NAME[b]}, ${n}">${n}</button>`).join('')}</div></div>`).join('')}</div>`];
setTimeout(()=>{D.engines.forEach((g,i)=>g.fresh=["at 9 PM","Friday","Sunday"][i]);draw()},1500);const stop=()=>{au&&au.pause();on=''};let lt;
document.addEventListener('click',(e)=>{const p=e.target.closest('[data-play]'),b=e.target.closest('#cmp button');if(p){const k=p.dataset.play;stop();on=k;au=au||new Audio();au.src=SAY[k];au.onended=()=>{on='';draw()};au.play().catch(()=>{on='';draw()});draw();}
if(!b)return;if(b.dataset.l)return look(b.dataset.l);stop();clearInterval(lt);D.engines.forEach((g,i)=>g.fresh=['at 9 PM','Friday','Sunday'][i]);const s=b.dataset.s,same=U.sheet&&U.sheet.id===s;U.sheet=same?null:{id:s};U.deck=U.isle=false;U.tray='';if(s==='lead'&&!same){U.leadAt=0;lt=setInterval(()=>{if(!U.sheet||U.sheet.id!=='lead'||U.leadAt>2)return clearInterval(lt);U.leadAt++;draw()},2600)}draw();});

addEventListener('focusin',(e)=>{if(e.target.matches('input,textarea'))document.querySelector('#cmp').style.display='none'});addEventListener('focusout',()=>document.querySelector('#cmp').style.display='');
})()</script>'''
i=h.rfind('</body>');h=h[:i]+x+h[i:] if i>0 else h+x
open(d+'/glass.html','w').write(h);print(len(h)>>10,'KB')
