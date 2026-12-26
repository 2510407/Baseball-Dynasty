import {KBO_OFFICIAL_BY_TEAM_NAME,KBO_OFFICIAL_RECORDS,KBO_LOGOS} from './kbo-official.mjs?v=0.11.0';
const clamp=(x,min=25,max=99)=>Math.round(Math.min(max,Math.max(min,x)));
export {KBO_LOGOS,KBO_OFFICIAL_RECORDS};
export function officialRecord(team,name){return KBO_OFFICIAL_BY_TEAM_NAME.get(team+':'+name.replace(/\(\d{4}\)$/,''))||null;}
export function applyKboRecord(p,record,{initial=false}={}){
 if(!record)return false;
 // Only attach factual fields to existing saves; never reset game stats, skills or contract.
 p.kboId=record.id;p.photo=record.photo||null;p.birth=record.birth;p.jersey=record.number;p.height=record.height;p.weight=record.weight;p.real2026=record.stats;p.reportedSalary2026=record.salary;p.reportedSalaryUnit=record.salaryUnit;p.debutYear=record.debut;p.university=record.university;
 if(!initial)return true;
 const stat=record.stats,age=2027-Number(record.birth?.slice(0,4));
 if(Number.isInteger(age)){p.age=age;p.ageEstimated=false;}
 if(Number.isFinite(record.salary)&&record.salary>0)p.salary=Math.round(record.salary);
 p.hand=record.bio?.includes('좌투')&&stat.ERA!==undefined?'L':record.bio?.includes('좌타')&&stat.ERA===undefined?'L':record.bio?.includes('양타')&&stat.ERA===undefined?'S':'R';
 if(p.quota==='domestic'&&Number.isInteger(record.debut))p.service=Math.max(0,Math.min(p.age-18,2027-record.debut)); // prior service estimate, not official FA eligibility
 p.serviceEstimated=true;
 const s=p.skills;
 if(stat.ERA!==undefined&&stat.IPouts>0){
  const ip=stat.IPouts/3,weight=Math.min(.78,ip/(ip+35)),blend=(key,estimate)=>s[key]=clamp(s[key]*(1-weight)+estimate*weight);
  const role=stat.SV>=8||stat.HLD>=10||ip/Math.max(1,stat.G)<2.7?'RP':'SP';p.pos=role;
  blend('stuff',66+(stat.K/ip*9-7)*6.2+(4.5-stat.ERA)*3);
  blend('command',72+(3.6-stat.BB/ip*9)*7);
  blend('movement',70+(4.5-stat.ERA)*7+(1.15-stat.HR/ip*9)*8);
  s.stamina=role==='SP'?clamp(62+ip/Math.max(1,stat.G)*3.2):clamp(32+s.stamina*.12);
  p.repertoire=role==='SP'?[0,1,3,4]:[0,1,3];
  // Used by engine closer selection; statistics remain separate from the fictional season.
  p.history={pitching:{saves:stat.SV||0,gamesStarted:role==='SP'?stat.G:0}};
  p.ovr=Math.round((s.stuff+s.command+s.movement)/3);
 }else if(stat.AB>0){
  const weight=Math.min(.8,stat.PA/(stat.PA+150)),blend=(key,estimate)=>s[key]=clamp(s[key]*(1-weight)+estimate*weight);
  const iso=stat.TB/stat.AB-stat.AVG;
  blend('contact',65+(stat.AVG-.25)*190);
  blend('power',60+(iso-.12)*135);
  blend('discipline',65+((stat.BB||0)/Math.max(1,stat.PA)-.075)*220);
  blend('speed',58+(stat.SB/Math.max(1,stat.PA)*500)+3*stat.D3);
  if(record.bio?.startsWith('포수'))p.pos='C';
  p.ovr=Math.round((s.contact+s.power+s.discipline+s.speed+s.fielding)/5);
 }
 p.potential=clamp(Math.max(p.ovr,p.potential),p.ovr,99);return true;
}
