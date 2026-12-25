"""Aggregate licensed KBO pitch-by-pitch data to player-ID pitch averages.
Requires pyarrow and pandas; pass the folder holding the season Parquet files.
Source: slothman3878/kbo_playbyplay (CC BY 4.0), pinned revision below.
Raw play-by-play is not redistributed.
"""
import argparse
import json
from pathlib import Path
import hashlib
import pandas as pd

REVISION = 'e2cd82b064902a4d42de128de6bf9043e62c6d80'
SOURCE = 'https://huggingface.co/datasets/slothman3878/kbo_playbyplay'
SHA256 = {2026: 'ca2efc272878aa39310961861bed9ec18e93b003815c113558b5bc488af83193', 2025: '5f6204ca1370347ab562b1c56a9d58fcb0774c1118ac65f611ffef29c6d09f78', 2024: '48adc9682c10b17dfb525aba53e2d61278631cd63bc93bb7df2ae3999681b01c', 2023: '2e2cbd28aaf4d39bfa1581be53f59bcf8525a11309468940b821182e46587bb6'}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path,help='Parquet files named kbo_pbp_YYYY.parquet')
    parser.add_argument('--out',type=Path,default=Path('kbo-pitch-data.mjs'))
    args=parser.parse_args()
    result={}
    summaries={}
    valid_codes={'FF','SI','FC','SL','CH','CU','FS','ST','SV','KN','FO','SC','KC','FA','EP'}
    for year in (2026,2025,2024,2023):
        path=args.folder/f'kbo_pbp_{year}.parquet'
        assert hashlib.sha256(path.read_bytes()).hexdigest()==SHA256[year], f'Source hash mismatch: {year}'
        d=pd.read_parquet(path,columns=['game_pk','pitcher','pitcher_name','pitch_type','release_speed_kmh'])
        assert d.game_pk.nunique()==720, f'Incomplete regular season: {year}'
        valid=d[d.release_speed_kmh.between(70,170) & d.pitch_type.isin(valid_codes) & d.pitcher.notna()]
        summaries[year]={'games':int(d.game_pk.nunique()),'rows':len(d),'valid':len(valid)}
        agg=valid.groupby(['pitcher','pitch_type']).release_speed_kmh.agg(['size','mean']).reset_index()
        for pid,group in agg.groupby('pitcher'):
            if str(pid) in result or not str(pid).isdigit():continue
            total=int(group['size'].sum())
            if total<30:continue
            group=group.sort_values(['size','pitch_type'],ascending=[False,True])
            major=group[(group['size']>=5)&(group['size']/total>=.01)]
            if major.empty:continue
            result[str(pid)]={'year':year,'n':total,'pitches':[[r.pitch_type,round(float(r['mean']),3),int(r['size'])] for _,r in major.iterrows()]}
    result=dict(sorted(result.items(),key=lambda kv:int(kv[0])))
    header=f'// Derived averages, pitch counts only. CC BY 4.0: {SOURCE}\n// Revision {REVISION}. See data/README.md for attribution and methodology.\n'
    args.out.write_text(header+'export const KBO_PITCH_DATA='+json.dumps(result,separators=(',',':'))+';\n'+'export const KBO_PITCH_INPUT='+json.dumps(summaries,separators=(',',':'))+';\n')
    print('Coverage',len(result),summaries)

if __name__=='__main__':main()
