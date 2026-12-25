"""Add freely licensed identity-matched Wikimedia player images to the FA packs."""
import concurrent.futures as cf, json, hashlib, io, os, re, struct, sys, time
from pathlib import Path
from urllib import request, parse
from PIL import Image,ImageOps
ROOT=Path(__file__).resolve().parent.parent
targets=json.loads(Path(sys.argv[1]).read_text())
out=Path('/tmp/bd27-fa-wiki');out.mkdir(exist_ok=True)
USER_AGENT='BaseballDynasty/0.7.5 (public baseball encyclopedia image attribution; contact via GitHub 2510407/Baseball-Dynasty)'
def get(url):
 for n in range(2):
  try:
   with request.urlopen(request.Request(url,headers={'User-Agent':USER_AGENT}),timeout=10) as r:return r.read()
  except Exception:
   if n:raise
def api(domain,**args):return json.loads(get('https://'+domain+'/w/api.php?'+parse.urlencode({'format':'json',**args})))
def strip(s):return re.sub(r'<[^>]*>','',s or '').strip()
def task(t):
 id=t['id']; name=t['name']; dest=out/f'{id}.json'
 if dest.exists():return
 try:
  for title in [name,name+' (baseball)']:
   p=next(iter(api('en.wikipedia.org',action='query',titles=title,redirects=1,prop='pageimages|description|extlinks',piprop='name|thumbnail',pilicense='free',pithumbsize=320,ellimit=100)['query']['pages'].values()))
   desc=p.get('description','').lower()
   if not ('baseball' in desc and ('player' in desc or 'pitcher' in desc or 'catcher' in desc or 'fielder' in desc or 'baseman' in desc or 'shortstop' in desc or 'outfielder' in desc)) or not p.get('pageimage'):continue
   links=[x.get('*','') for x in p.get('extlinks',[])]
   # Require a matching MLB or MiLB player ID, or exact name/title and a baseball description.
   mlblinks=[x for x in links if re.search(r'(?:mlb\.com/player/|mlb\.com/\w+/player/|milb\.com/player/)',x)]
   if mlblinks and not any(re.search(r'(?<!\d)'+str(id)+r'(?!\d)',v) for v in mlblinks):continue
   if not mlblinks and p['title'].split(' (')[0].casefold()!=name.casefold():continue
   f=p['pageimage']
   image=next(iter(api('commons.wikimedia.org',action='query',titles='File:'+f,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=320,iiextmetadatafilter='LicenseShortName|LicenseUrl|Artist|Credit|ImageDescription')['query']['pages'].values()))
   info=image['imageinfo'][0]; meta=info['extmetadata']
   val=lambda key:meta.get(key,{}).get('value','')
   license=val('LicenseShortName');license_url=val('LicenseUrl')
   if not re.match(r'^(CC BY(?:-SA)? [234]\.[05]|CC0|Public domain|PDM)',license,re.I):continue
   # Check image title/description for name and avoid team photos/logos.
   words=re.sub(r'[^a-z0-9 ]',' ',name.lower()).split()
   def normalized(x):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFD',x.lower()) if unicodedata.category(c)!='Mn')
   filetext=normalized(f+' '+strip(val('ImageDescription')))
   if not words or normalized(words[-1]) not in filetext:continue
   urls=[p.get('thumbnail',{}).get('source'),info.get('thumburl'),info.get('url')]
   im=None
   for u in urls:
    if not u:continue
    try:
     im=ImageOps.exif_transpose(Image.open(io.BytesIO(get(u)))).convert('RGB');im.load();break
    except Exception:im=None
   if im is None:continue
   if im.width<100 or im.height<100:continue
   im.thumbnail((300,330)); b=io.BytesIO();im.save(b,'WEBP',quality=80,method=4);raw=b.getvalue()
   (out/f'{id}.webp').write_bytes(raw)
   dest.write_text(json.dumps({'id':id,'name':name,'file':f,'article':'https://en.wikipedia.org/wiki/'+parse.quote(p['title'].replace(' ','_')),'source':info.get('descriptionurl'),'license':license,'licenseUrl':license_url,'author':strip(val('Artist')),'credit':strip(val('Credit')),'width':im.width,'height':im.height},ensure_ascii=False))
   print('OK',id,name,license,len(raw),flush=True);return
  print('SKIP',id,name,flush=True)
 except Exception as e:print('FAIL',name,str(e)[:80],flush=True)
with cf.ThreadPoolExecutor(max_workers=12) as e:list(e.map(task,targets))
