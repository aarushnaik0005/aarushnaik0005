// Render only the public contribution calendar. No account token or private data.
import fs from "node:fs";
const html = process.argv[2] ? fs.readFileSync(process.argv[2],"utf8") :
  await fetch("https://github.com/users/aarushnaik0005/contributions").then(r=>{
    if (!r.ok) throw Error("Calendar unavailable: "+r.status);
    return r.text();
  });
const cells = new Map();
for (const [tag] of html.matchAll(/<td\b[^>]*>/g)) {
  const m = tag.match(/id="contribution-day-component-([0-6])-(\d+)"/);
  const level = tag.match(/data-level="([0-4])"/);
  if (m && level) cells.set([+m[2],+m[1]].join(),+level[1]);
}
if (cells.size < 350 || cells.size > 378) throw Error("Unexpected calendar format");
const weeks = 1+Math.max(...[...cells.keys()].map(k=>Number(k.split(",")[0])));
const path = [], eaten = new Map();
let row=3;
function visit(x,y) {
  if (cells.get([x,y].join())) eaten.set([x,y].join(),path.length);
  path.push([x,y]);
}
// Travel in one direction through each week. Visit both outermost active days.
for(let x=-2; x<weeks; x++) {
  const active=[0,1,2,3,4,5,6].filter(y=>cells.get([x,y].join()));
  const goal = Math.round(3+2.6*Math.sin(x*.4));
  const [lo,hi] = active.length ? [active[0],active.at(-1)] : [goal,goal];
  visit(x,row);
  const first=Math.abs(row-lo)<Math.abs(row-hi)?lo:hi;
  const last=first===lo?hi:lo;
  for (const target of [first,last]) {
    while (row!==target) {row+=Math.sign(target-row);visit(x,row);}
  }
}
for (let i=0;i<12;i++) visit(weeks+i,row);
if(eaten.size!==[...cells.values()].filter(Boolean).length) throw Error("Missed contributions");
const step=Math.min(.125,26/path.length),duration=(path.length-1)*step;
const percent=i=>(100*i/(path.length-1)).toFixed(3)+"%";
let style="@keyframes move{"+path.map(([x,y],i)=>percent(i)+"{transform:translate("+(x*18+8)+"px,"+(y*18+8)+"px)}").join("")+"}";
let grid="",body="";
const colors=["#242441","#654795","#965be0","#d18dff","#ffc677"];
for (const [key,level] of cells) {
  const [x,y]=key.split(",").map(Number);
  const tile='<rect x="'+(8+x*18)+'" y="'+(8+y*18)+'" width="14" height="14" rx="3"';
  grid+=tile+' fill="'+colors[0]+'"/>';
  if (!level) continue;
  const at=eaten.get(key),name="eat"+at;
  style+="@keyframes "+name+"{0%,"+percent(at-1)+"{opacity:1}"+percent(at)+",94%{opacity:0}100%{opacity:1}}";
  grid+=tile+' fill="'+colors[level]+'" style="animation:'+name+' '+duration+'s linear infinite"/>';
}
const tail=["#fff6cd","#ffe09a","#ffc57d","#ffad88","#ff928f","#ff82ae","#dd78db","#ad73e6","#815cca"];
for (let i=tail.length-1;i>=0;--i){
  body+='<g style="animation:move '+duration+'s linear '+(i*step)+'s infinite;transform:translate(-30px,0)"><rect width="15" height="15" rx="5" fill="'+tail[i]+'"/>'+(i===0?'<path fill="#201535" d="M9 2h3v3H9zM9 10h3v3H9z"/>':'')+'</g>';
}
const width=weeks*18+12;
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="138" viewBox="0 0 '+width+' 138"><title>A snake eating Aarush’s public GitHub contributions</title><style>'+style+'@media(prefers-reduced-motion:reduce){g,rect{animation:none!important}}</style><rect width="100%" height="100%" fill="#0e1023" rx="9"/>'+grid+body+'</svg>';
fs.writeFileSync("snake.svg",svg+"\n");
console.log(cells.size+" days, "+eaten.size+" active days");