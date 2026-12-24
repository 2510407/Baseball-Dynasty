"""Package verified, resized public player portraits into small same-origin binary batches.
Usage: python dev/build-mlb-portrait-packs.py /tmp/bd27-espn-portraits
The input folder must contain one WebP per MLB ID, results.json from the
identity-matched retrieval, and verified.json for additional ESPN matches.
No synthetic or placeholder portraits are included.
"""
import collections,hashlib,json,pathlib,struct,sys
root=pathlib.Path(sys.argv[1])
roster=json.loads(pathlib.Path('data/mlb-roster-2026.json').read_text())
results={int(x['id']):x for x in json.loads((root/'results.json').read_text())}
verified={int(k):v for k,v in json.loads((root/'verified.json').read_text()).items()}
oldpath=pathlib.Path('player-photo-map.mjs')
old=json.loads(oldpath.read_text().split('export const PLAYER_PHOTO_IDS=',1)[1].strip().removesuffix(';'))
mapping={int(k):v for k,v in old.items()}
for id,p in results.items():
 if p.get('match') and p.get('espn') and verified.get(id) in ('DOB verified','unique MLB name'):
  mapping[id]=int(p['espn'])
oldpath.write_text('// ESPN MLB identities matched by name and date of birth when available.\nexport const PLAYER_PHOTO_IDS='+json.dumps(mapping,separators=(',',':'))+';\n')
images={};hashes=collections.defaultdict(list)
for id,p in results.items():
 if p['status'] not in ('ok','cached') or id not in mapping:continue
 path=root/f'{id}.webp'
 if not path.exists():continue
 b=path.read_bytes()
 if len(b)<500 or b[:4]!=b'RIFF' or b[8:12]!=b'WEBP':continue
 h=hashlib.sha256(b).hexdigest();hashes[h].append(id);images[id]=b
for ids in hashes.values():
 if len(ids)>1:
  for id in ids:images.pop(id,None)
  print('Rejected identical image payload for multiple players:',ids)
out=pathlib.Path('data/portraits');out.mkdir(exist_ok=True)
parts=[]
for i,t in enumerate(roster['teams']):
 ids=[p['mlbId'] for p in t['players'] if p['mlbId'] in images]
 file=f'club-{i+1:02}.bdp';pack=b'BDP1'+struct.pack('<H',len(ids))
 for id in ids:
  b=images[id];pack+=struct.pack('<II',id,len(b))+b
 (out/file).write_bytes(pack)
 parts.append({'file':'portraits/'+file,'count':len(ids),'sha256':hashlib.sha256(pack).hexdigest()})
manifest={'version':1,'source':'ESPN public MLB headshots; matched player identities and unique image payloads; resized WebP','count':len(images),'total':sum(len(t['players']) for t in roster['teams']),'parts':parts}
pathlib.Path('data/mlb-portraits-v1.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('Packaged',len(images),'portraits of',manifest['total'],'across',len(parts),'packs')
print('Uncovered:',[(p['name'],p['mlbId'],results.get(p['mlbId'],{}).get('status')) for t in roster['teams'] for p in t['players'] if p['mlbId'] not in images])
