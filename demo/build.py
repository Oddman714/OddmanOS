import re,base64,os
P=os.path.join(os.path.dirname(__file__),'..','public/');r=lambda f:open(P+f).read()
css=re.sub(r'url\((\w+\.woff2)\)',lambda m:'url(data:font/woff2;base64,'+base64.b64encode(open(P+m[1],'rb').read()).decode()+')',r('app.css'))
h=r('index.html');h=re.sub(r'<link rel="(manifest|apple-touch-icon|apple-touch-startup-image|icon)"[^>]*>\n','',h);h=re.sub(r'<meta name="(apple|mobile|theme)[^>]*>\n','',h)
h=h.replace('<title>Oddman OS</title>','<title>Oddman OS demo</title>\n<meta name="claude:search" content="Touchable demo of Oddman OS, a phone-style hub where Claude, ChatGPT and Grok appear as 3D characters and work together in project rooms. Replies are scripted. Tap or drag the characters, pick who leads, open rooms, flows, the library and a group call.">')
h=re.sub(r'<link rel="preload"[^\n]*\n','',h)
ART='<script>window.ART={'+','.join("'%s':'data:image/webp;base64,%s'"%(n,base64.b64encode(open(P+n+'.webp','rb').read()).decode()) for n in [a+'-'+t for t in ('day','night') for a in ('crew','o','bodies','claude','chatgpt','grok','moon')]+[a+'-'+t for t in ('day','night') for a in ('twin-grok','twin-moon')]+['rims'])+'}</script>\n'
h=h.replace('<link rel="stylesheet" href="app.css">','<style>'+css+'</style>').replace('viewport-fit=cover,','viewport-fit=cover,')
for f in ('wear.js','cast.js','light.js','sharks.js','vox.js','liquid.js','portal.js','hub.js','art.js','ideas.js','files.js','work.js','dial.js','crew.js','logos.js','dock.js','keys.js','widget.js','focus.js','updates.js','watch.js','space.js','mind.js','quiet.js','call.js','rooms.js','look.js','iphone.js','app.js'): h=h.replace(f'<script src="{f}"></script>',(ART+'<script>'+open(os.path.join(os.path.dirname(__file__),'demo.js')).read().replace('NEWS_JSON',r('news.json'))+'</script>\n' if f=='cast.js' else '')+'<script>'+r(f)+'</script>')
open(os.path.join(os.path.dirname(__file__),'index.html'),'w').write(h);print(len(h))
