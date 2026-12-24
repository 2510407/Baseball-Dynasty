"""Build compact MLB Stats API affiliate snapshot from downloaded season rosters and stats.
Usage: python dev/build-farm-snapshot.py /tmp/bdteams.json /tmp/bd_rosters /tmp/bd_minor_stats
"""
import sys,json,gzip,pathlib,collections,math
teams_path,roster_dir,stats_dir=map(pathlib.Path,sys.argv[1:])
teams=json.loads(teams_path.read_text())['teams']; result=[]
def num(x,default=0):
 try:
  n=float(x);return n if math.isfinite(n) else default
 except:return default
def getstats(level,group):
 j=json.loads((stats_dir/f'{level}-{group}.json').read_text())['stats'][0]['splits']; data=collections.defaultdict(list)
 for x in j:data[x['player']['id']].append(x)
 return data
stat={(level,g):getstats(level,g) for level in [11,12,13,14,16] for g in ['pitching','hitting']}
for t in teams:
 level=t['sport']['id']; rows=[]
 for entry in json.loads((roster_dir/f"{t['id']}.json").read_text())['roster']:
  p=entry['person'];id=p['id'];pos=entry['position']['abbreviation']; pitchers=pos in ('P','SP','RP','CP')
  group='pitching' if pitchers else 'hitting'
  choices=stat[level,group].get(id,[]); match=[x for x in choices if x.get('team',{}).get('id')==t['id']]
  x=max(match or choices,key=lambda x:x['stat'].get('outs' if pitchers else 'plateAppearances',0),default={}).get('stat',{})
  if pitchers and x: s=['p',x.get('gamesPitched',0),x.get('gamesStarted',0),round(x.get('outs',0)/3,1),num(x.get('era'),4.6),num(x.get('strikeoutsPer9Inn'),8),num(x.get('walksPer9Inn'),4),num(x.get('homeRunsPer9'),1)]
  elif x:
   pa=x.get('plateAppearances',0);s=['h',pa,num(x.get('avg'),.245),num(x.get('slg'),.36),round(x.get('baseOnBalls',0)/max(1,pa),3),round(x.get('strikeOuts',0)/max(1,pa),3),x.get('stolenBases',0)]
  else:s=None
  rows.append([id,p['fullName'],'P' if pitchers else pos,p.get('birthDate'),p.get('batSide',{}).get('code','R'),p.get('pitchHand',{}).get('code','R'),p.get('height'),p.get('weight'),', '.join(filter(None,[p.get('birthCity'),p.get('birthCountry')])),entry.get('jerseyNumber') or p.get('primaryNumber'),s])
 result.append({'id':t['id'],'parent':t['parentOrgId'],'name':t['name'],'level':level,'leagueId':t['league']['id'],'league':t['league']['name'],'abbr':t.get('abbreviation') or t.get('teamCode','').upper(),'players':rows})
result.sort(key=lambda t:(t['parent'],t['level'],t['id']))
parents=sorted({t['parent'] for t in result}); paths=[]
for i in range(0,len(parents),5):
 group=[t for t in result if t['parent'] in parents[i:i+5]]; name=f'farm-2026-{i//5+1}.json.gz';paths.append(name)
 pathlib.Path('data',name).write_bytes(gzip.compress(json.dumps(group,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=9,mtime=0))
manifest={'season':2026,'asOf':'2026-12-24','source':'MLB Stats API • 2026 active affiliate roster and season statistics','parts':paths,'teamsCount':len(result),'playersCount':sum(len(t['players']) for t in result),'statsCount':sum(p[-1] is not None for t in result for p in t['players'])}
pathlib.Path('data/farm-2026.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n');print(manifest)
