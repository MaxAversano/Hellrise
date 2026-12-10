import base64
h=open('web/index.html').read()
css=open('web/app.css').read(); import re
js='\n'.join(open('web/js/'+f).read() for f in re.findall(r'src="js/([^"]+)"',h)); demo=open('preview/demo.js').read()
fl='data:image/svg+xml;base64,'+base64.b64encode(open('web/flame.svg','rb').read()).decode()
mk='data:image/png;base64,'+base64.b64encode(open('web/mark.png','rb').read()).decode()
h=h.replace('<link rel="stylesheet" href="app.css">','<style>'+css+'</style>')
h=re.sub(r'(<script src="js/[^"]+"></script>\n?)+','<script>'+demo+'</script><script>'+js.replace('\\','\\\\')+'</script>',h)
h=h.replace('src="flame.svg"','src="'+fl+'"').replace('href="mark.png"','href="'+mk+'"')
open('preview/index.html','w').write(h)
