"""Collect identity-verified player headshots into additive, small WebP bundles.
Usage: python dev/build-player-portrait-expansion.py --farm-limit 600 --workers 24
No generic/duplicate images are accepted. Existing MLB packs are preserved.
"""
import argparse,collections,concurrent.futures,gzip,hashlib,io,json,pathlib,re,struct,time,unicodedata,urllib.request,urllib.error
from PIL import Image,ImageOps
P=pathlib.Path
ap=argparse.ArgumentParser()
ap.add_argument('--farm-limit',type=int,default=6500,help='Maximum MiLB-only players to attempt, highest level first')
ap.add_argument('--workers',type=int,default=24)
ap.add_argument('--cache-dir',default='/tmp/bd-portrait-expand')
args=ap.parse_args(); cache=P(args.cache_dir);cache.mkdir(parents=True,exist_ok=True)
known_generic={'fb7b1118697b14d4c57e3bccb2d5ca91efb79bada6c65297d53055e315428822','55fb3a306583757a36a3e99c5290e101e7aecac19f1d83ae4699b9119ef0e43c','ad52001a356633958b3bd904b97dbbec4726a090b7a1ee7baac5216053ccb753','391fe9927c8202d88960db8bcf58c7cc4c81b7acbea68f226c55cfb884db52d7','05036229a2260b32e48ee971ce66c4b6487778779ea9b70379a689a309f97e21'}
def norm(s):return re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFKD',str(s or '')).lower().encode('ascii','ignore').decode())
def get(url,timeout=16):
 with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'BD27 roster photo cache/1.0'}),timeout=timeout) as r:return r.read()
major={p['mlbId']:(p['name'],p.get('birthDate'),0) for t in json.loads(P('data/mlb-roster-2026.json').read_text())['teams'] for p in t['players']}
reserve={r[0]:(name,r[1],1) for name,r in json.loads(P('data/reserve-photo-ids.json').read_text()).items() if r[0] not in major}
farm={}
for part in json.loads(P('data/farm-2026.json').read_text())['parts']:
 for t in json.loads(gzip.decompress((P('data')/part).read_bytes())):
  for q in t['players']:
   if q[0] not in major and q[0] not in reserve:
    level=int(t['level']);prev=farm.get(q[0])
    if not prev or level<prev[2]:farm[q[0]]=(q[1],q[3],level)
players={**major,**reserve,**farm}
mp=P('player-photo-map.mjs'); mapping={int(k):int(v) for k,v in json.loads(mp.read_text().split('export const PLAYER_PHOTO_IDS=',1)[1].strip().removesuffix(';')).items()}
existing={}; manifest=json.loads(P('data/mlb-portraits-v1.json').read_text())
for part in manifest['parts']:
 b=(P('data')/part['file']).read_bytes(); off=6
 for _ in range(part['count']):
  i,n=struct.unpack_from('<II',b,off);off+=8;existing[i]=b[off:off+n];off+=n
print('Base:',len(existing),'MLB, target reserve',len(reserve),'farm',len(farm),flush=True)
# ESPN roster history provides verified identity matches for free agents and former MLB players.
base='https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/teams'
byname=collections.defaultdict(dict)
def scan(obj):
 if isinstance(obj,list):
  for q in obj:scan(q)
 elif isinstance(obj,dict):
  if str(obj.get('id','')).isdigit() and (obj.get('fullName') or obj.get('displayName')):
   for key in ('fullName','displayName'):
    if obj.get(key):
     id=int(obj['id']);n=norm(obj[key]);dob=str(obj.get('dateOfBirth') or '')[:10];old=byname[n].get(id,'');byname[n][id]=dob or old
  for k in ('athletes','items','athlete','players'):
   if k in obj:scan(obj[k])
def fetch_roster(job):
 id,season=job; path=cache/f'roster-{id}-{season}.json'
 try:
  if path.exists():return json.loads(path.read_text())
  b=get(f'{base}/{id}/roster?season={season}');data=json.loads(b);path.write_bytes(b);return data
 except Exception:return {}
try:
 ids=[int(t['team']['id']) for s in json.loads(get(base+'?limit=50'))['sports'] for l in s['leagues'] for t in l['teams']]
except Exception:ids=list(range(1,31))
with concurrent.futures.ThreadPoolExecutor(max_workers=min(args.workers,20)) as e:
 for r in e.map(fetch_roster,[(i,y) for y in (2026,2025,2024) for i in ids]):scan(r)
used={v:k for k,v in mapping.items()}
mapped=0
for i,(name,dob,level) in players.items():
 if i in mapping:continue
 matches=byname.get(norm(name),{})
 c=[eid for eid,b in matches.items() if dob and b==dob and eid not in used]
 if len(c)==1:mapping[i]=c[0];used[c[0]]=i;mapped+=1
# Keep previously validated IDs even if a roster server is temporarily unavailable.
print('New date-of-birth matches:',mapped,'reserve mapped',sum(i in mapping for i in reserve),flush=True)
mp.write_text('// ESPN MLB identities matched by name and date of birth when available.\nexport const PLAYER_PHOTO_IDS='+json.dumps(mapping,separators=(',',':'),sort_keys=True)+';\n')
silo='https://img.mlbstatic.com/mlb-photos/image/upload/w_240,q_auto/v1/people/{}/headshot/silo/current.png'
milb='https://img.mlbstatic.com/mlb-photos/image/upload/w_240,q_auto/v1/people/{}/headshot/milb/current.png'
espn='https://a.espncdn.com/i/headshots/mlb/players/full/{}.png'
def valid(b):
 if hashlib.sha256(b).hexdigest() in known_generic or len(b)<1500:return None
 try:
  im=Image.open(io.BytesIO(b));im.load()
  if min(im.size)<70 or max(im.size)>4000:return None
  im=ImageOps.exif_transpose(im).convert('RGBA')
  # Exclude flat images and almost empty frames.
  alpha=im.getchannel('A')
  if not alpha.getbbox():return None
  im.thumbnail((220,260),Image.Resampling.LANCZOS)
  out=io.BytesIO();im.save(out,'WEBP',quality=76,method=3)
  return out.getvalue()
 except Exception:return None
def fetch_player(i):
 path=cache/f'{i}.webp';result_path=cache/f'{i}.json'
 if path.exists() and result_path.exists():
  return i,path.read_bytes(),json.loads(result_path.read_text())
 lvl=players[i][2];sources=[]
 if i in mapping:sources.append(('espn',espn.format(mapping[i])))
 if lvl>=11:sources.append(('milb',milb.format(i)))
 else:sources.extend([('mlb',silo.format(i)),('milb',milb.format(i))])
 failures=[]
 for source,url in sources:
  try:
   b=get(url);image=valid(b)
   if image:
    result={'source':source,'url':url};path.write_bytes(image);result_path.write_text(json.dumps(result));return i,image,result
   failures.append('placeholder_or_invalid')
  except urllib.error.HTTPError as e:failures.append('http'+str(e.code))
  except Exception:failures.append('transient')
 return i,None,{'status':'unavailable' if failures and all(x in ('placeholder_or_invalid','http404','http410') for x in failures) else 'retry','failures':failures}
# Preserve any previously published supplement so rebuilds never remove coverage.
supp=P('data/player-portraits-v2.json');images={};results={}
if supp.exists():
 old=json.loads(supp.read_text())
 for part in old.get('parts',[]):
  f=P('data')/part['file']
  if not f.exists():continue
  b=f.read_bytes();off=6
  for _ in range(part['count']):
   id,n=struct.unpack_from('<II',b,off);off+=8;images[id]=b[off:off+n];off+=n
 for id in old.get('unavailable',[]):results[int(id)]={'status':'unavailable'}
tasks=[i for i in major if i not in existing and i not in images]+[i for i in reserve if i not in images]+[i for i in sorted(farm,key=lambda i:(farm[i][2],-int(i in mapping),i)) if i not in images][:args.farm_limit]
print('Fetching',len(tasks),'additional players',flush=True)
# Checkpoint periodically; actual bytes are also stored per player in the cache dir.
start=time.time()
with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as e:
 for j,f in enumerate(concurrent.futures.as_completed([e.submit(fetch_player,i) for i in tasks]),1):
  i,b,r=f.result();results[i]=r
  if b:images[i]=b
  if j%50==0 or j==len(tasks):print('Processed',j,'/',len(tasks),'verified additional',len(images),'elapsed',round(time.time()-start),'s',flush=True)
# Reject repeated image payloads, including those matching existing bundles.
hashes=collections.defaultdict(list)
for i,b in {**existing,**images}.items():hashes[hashlib.sha256(b).hexdigest()].append(i)
for group in hashes.values():
 if len(group)>1:
  for i in group:
   if i in images:images.pop(i);results[i]={'status':'unavailable','failures':['duplicate']}
# Identical resized pixel signatures reject generic templates even with metadata variations.
pixel=collections.defaultdict(list)
for i,b in images.items():
 try:
  im=Image.open(io.BytesIO(b)).convert('RGB').resize((24,24),Image.Resampling.BILINEAR)
  pixel[hashlib.sha256(im.tobytes()).hexdigest()].append(i)
 except Exception:pass
for group in pixel.values():
 if len(group)>1:
  for i in group:images.pop(i,None);results[i]={'status':'unavailable','failures':['duplicate_pixels']}
out=P('data/portraits');out.mkdir(exist_ok=True)
parts=[]
# Small parts, under ~75 KB, allow incremental fetch and independent recovery.
def flush(group,batch):
 if not batch:return
 pack=b'BDP1'+struct.pack('<H',len(batch))
 for i in batch:pack+=struct.pack('<II',i,len(images[i]))+images[i]
 digest=hashlib.sha256(pack).hexdigest();file=f'portraits/{group}-{digest[:16]}.bdp'
 (P('data')/file).write_bytes(pack);parts.append({'file':file,'count':len(batch),'sha256':digest,'ids':batch,'group':group})
for group,ids in [('mlb-extra',sorted(i for i in images if i in major)),('reserve',sorted(i for i in images if i in reserve)),('farm',sorted((i for i in images if i in farm),key=lambda i:(farm[i][2],i)))]:
 batch=[];size=6
 for i in ids:
  n=len(images[i])+8
  if batch and size+n>72000:flush(group,batch);batch=[];size=6
  batch.append(i);size+=n
 flush(group,batch)
missing=sorted(i for i,r in results.items() if r.get('status')=='unavailable' and i not in images and i not in existing)
doc={'version':2,'sources':['MLB / MiLB public player headshots by MLB ID','ESPN headshots by verified player ID'],'count':len(images),'coverage':{'mlb':sum(i in major for i in images),'reserve':sum(i in reserve for i in images),'farm':sum(i in farm for i in images)},'unavailable':missing,'parts':parts}
supp.write_text(json.dumps(doc,separators=(',',':'))+'\n')
print('RESULT',doc['coverage'],'unavailable',len(missing),'packages',len(parts),flush=True)
