// Synchronous lossless compression for browser franchise slots; plain JSON remains readable.
// UTF-8 bytes are stored as literal units or (length, 16-bit backward distance) pairs.
const MAGIC='BDZ1:';
export function encodeSave(raw){
 const input=new TextEncoder().encode(raw),n=input.length,prev=new Int32Array(65536);prev.fill(-1);
 const units=[],out=[];const flush=()=>{if(units.length){out.push(String.fromCharCode(...units));units.length=0;}};
 const hash=i=>((input[i]*251+input[i+1])*251+input[i+2])&65535;
 for(let i=0;i<n;){let length=0,dist=0;
  if(i+3<n){const h=hash(i),pos=prev[h];prev[h]=i;if(pos>=0&&i-pos<=65535){const max=Math.min(258,n-i);while(length<max&&input[pos+length]===input[i+length])length++;if(length>=4)dist=i-pos;}}
  if(dist){units.push(256+length,dist);for(let j=1;j<length&&i+j+2<n;j++)prev[hash(i+j)]=i+j;i+=length;}
  else units.push(input[i++]);
  if(units.length>=4096)flush();
 }flush();const result=MAGIC+out.join('');return result.length<raw.length?result:raw;
}
export function decodeSave(raw){
 if(!raw.startsWith(MAGIC))return raw;
 let buf=new Uint8Array(Math.max(4096,raw.length*3)),n=0;
 const reserve=need=>{if(need>128*1024*1024)throw Error('Save too large');if(need>buf.length){const next=new Uint8Array(Math.max(need,buf.length*2));next.set(buf);buf=next;}};
 for(let i=MAGIC.length;i<raw.length;i++){const val=raw.charCodeAt(i);if(val<256){reserve(n+1);buf[n++]=val;}else{const length=val-256,dist=raw.charCodeAt(++i);if(length<4||length>258||!dist||dist>n||i>=raw.length)throw Error('Invalid save data');reserve(n+length);for(let j=0;j<length;j++){buf[n]=buf[n-dist];n++;}}}
 return new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n));
}
