import {mkdir,writeFile} from 'node:fs/promises';
import {fetchMLBRoster} from '../mlb-roster.mjs';
const data=await fetchMLBRoster({onProgress:(msg,percent)=>console.log(percent+'% '+msg)});
await mkdir('data',{recursive:true});
await writeFile('data/mlb-roster-2026.json',JSON.stringify(data));
console.log('MLB roster generated: '+data.teams.length+' clubs, '+data.teams.flatMap(x=>x.players).length+' unique players; data date '+data.asOf);
