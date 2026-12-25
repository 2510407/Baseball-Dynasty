// Confirmed winter snapshot, 2026-12-25. Amounts are whole-contract maxima
// and guarantees (억 KRW / 만 USD), NOT reported annual salaries.
export const WINTER_DATE='2026-12-25';
export const DOMESTIC_DEALS=[
 ['SAM','SSG','구자욱',8,308,279],['SAM','SAM','원태인',4,195,180],['SAM','SAM','전병우',4,14],
 ['LG','KIA','홍창기',4,100,80],['LG','DOO','박동원',4,50,38],['KIA','KIW','김호령',4,55,35],['KIA','KIA','김태군',3,25],
 ['SSG','SSG','최지훈',4,67,58],['SSG','SSG','문승원',3,15,12.5,'2+1'],['SSG','SSG','오태곤',3,11],
 ['DOO','DOO','양의지',2,55,50],['DOO','DOO','정수빈',4,44,32],['KT','DOO','배정대',3,14,9,'사인 앤 트레이드'],
 ['HAN','HAN','박상원',4,27,null,'2+2'],['KT','KT','김상수',3,18,null,'2+1'],
 ['NC','NC','김주원',10,310,252,'비FA'],['HAN','HAN','노시환',11,307,null,'비FA']
];
export const WINTER_MOVES=[['SSG','SAM','박시후'],['KIA','LG','박민'],['DOO','KT','김기연'],['DOO','KT','천현재']];
export const UNSIGNED_FA=[['DOO','박치국','B'],['HAN','최재훈','B',2],['KT','김민혁','A'],['KT','오윤석','B'],['KT','김민수','B'],['KT','한승혁','B'],['NC','권희동','B',2]];
// name, position, quota, contract years, total max (10k USD), optional MLB/English alias, estimated birth year
const F='foreign',A='asia';
export const FOREIGN_DEALS={
 LG:[['오스틴','1B',F,1,200,'Austin Dean',1993],['톨허스트','SP',F,1,120,null,1999],['벡','SP',F,1,87.8,null,1996],['케네디','RP',A,1,20,null,1998]],
 SSG:[['아빌라','SP',F,2,310,'Pedro Avila',1997],['리차드슨','SP',F,1,100,null,2000],['하인즈','OF',F,1,87.8,'Rece Hinds',2000],['이와시타','RP',A,1,15,null,1996]],
 KIA:[['네일','SP',F,1,180,'James Naile',1993],['올러','SP',F,1,150,'Adam Oller',1994],['카스트로','OF',F,1,130,null,1997],['시라카와','SP',A,1,20,null,2001]],
 KIW:[['알칸타라','SP',F,1,110,'Raul Alcantara',1992],['데이비슨','1B',F,1,110,'Matt Davidson',1991],['히우라','1B',F,1,80,'Keston Hiura',1996],['후쿠타니','RP',A,1,20,null,1991]],
 LOT:[['레이예스','RF',F,1,180,'Victor Reyes',1994],['로드리게스','SP',F,1,130,null,1998],['비슬리','SP',F,1,110,'Jeremy Beasley',1995],['이이무라','RP',A,1,20,null,1998]],
 SAM:[['후라도','SP',F,1,170,'Ariel Jurado',1996],['디아즈','1B',F,1,140,'Lewin Diaz',1996],['마타','SP',F,1,90,'Bryan Mata',1999],['오러클린','SP',A,1,20,'Jack O’Loughlin',2000]],
 KT:[['힐리어드','OF',F,1,150,'Sam Hilliard',1994],['대니엘','SP',F,1,120,'Davis Daniel',1997],['로렌젠','SP',F,1,100,'Michael Lorenzen',1992],['소프','SP',A,1,20,null,1995]],
 HAN:[['왓슨','SP',F,1,100,null,1998],['숄턴스','SP',F,1,87.5,'Jesse Scholtens',1994],['페어차일드','OF',F,1,80,'Stuart Fairchild',1996],['왕옌청','SP',A,1,30,null,2001]],
 DOO:[['수아레스','SP',F,1,100,'Albert Suarez',1989],['타카다','RP',A,1,22,null,1998]],
 NC:[['알렉산더','SP',F,1,90,'Tyler Alexander',1994],['줄리엔','IF',F,1,100,'Edouard Julien',1999],['토다','RP',A,1,21,null,1998]]
};
