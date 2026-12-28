import fs from "node:fs";

// Only the signed-out public calendar is used. A failed fetch keeps the last drawing.
const html = process.argv[2] ? fs.readFileSync(process.argv[2], "utf8") :
  await fetch("https://github.com/users/aarushnaik0005/contributions").then(r => {
    if (!r.ok) throw Error("Calendar unavailable " + r.status);
    return r.text();
  });
const days = new Map();
for (const [tag] of html.matchAll(/<td\b[^>]*>/g)) {
  const pos = tag.match(/id="contribution-day-component-([0-6])-(\d+)"/);
  const level = tag.match(/data-level="([0-4])"/);
  if (pos && level) days.set([+pos[2], +pos[1]].join(), +level[1]);
}
const weeks = 1 + Math.max(...[...days.keys()].map(k => +k.split(",")[0]));
if (days.size < 350 || days.size > 378 || weeks < 51 || weeks > 54)
  throw Error("Unexpected public calendar layout");

// Sweep from the most recent week. A column is traversed only once, so
// the tail never reverses over itself even on a fully active calendar.
const path = [], bites = new Map();
const left = 500 - 9 * (weeks - 1);
function visit(x,y) {
  const key = [x,y].join();
  if (days.get(key)) bites.set(key,path.length);
  path.push([left + 18*x, 62 + 18*y]);
}
let row = 3;
for (let x = weeks + 2; x >= -4; x--) {
  const rows = [0,1,2,3,4,5,6].filter(y => days.get([x,y].join()));
  const nearTop = Math.abs(row - rows[0]) <= Math.abs(row - rows.at(-1));
  if (!nearTop) rows.reverse();
  const goal = rows.length ? rows[0] : Math.round(3 + 2.6*Math.sin(0.55*x));
  const dir = Math.sign(goal-row);
  if (x < weeks+2 && Math.abs(row-goal)>1) {
    // Travel diagonally into the next lane before continuing vertically.
    row += dir;
    if (rows.length && (rows.at(-1)-goal)*dir < 0) row = goal;
  } else row = goal;
  // If the next week requires a large vertical jump, put its turn halfway
  // between columns, clear of both weeks' active dots.
  const prev = path.at(-1);
  if (prev && Math.abs(prev[1] - (62+18*row)) > 18) {
    const mid = left+18*x+9;
    for (let y=prev[1]+18*dir; y!==62+18*row; y+=18*dir) path.push([mid,y]);
  }
  visit(x,row);
  for (const target of [goal,rows.at(-1) ?? goal]) {
    while (row!==target) { row+=Math.sign(target-row); visit(x,row); }
  }
}
if (bites.size !== [...days.values()].filter(Boolean).length)
  throw Error("An active day was skipped");

const N = path.length + 15, tick = Math.min(.142,35/N);
const dur = (tick*N).toFixed(4)+"s", pct = t => (100*t/N).toFixed(4)+"%";
const anim = (name,delay=0) => 'animation:'+name+' '+dur+' linear '+(tick*delay).toFixed(4)+'s infinite both';
const xy = ([x,y]) => 'translate('+x+'px,'+y+'px)';
let css = '@keyframes slide{', face='@keyframes face{', angle=180;
for (let i=0;i<path.length;i++) {
  const pt=path[i], before=path[i-1]||pt, after=path[i+1]||pt;
  const mid=(a,b) => a.map((v,j)=>(v+b[j])/2);
  if (i) css+=pct(i-.5)+'{transform:'+xy(mid(before,pt))+'}';
  // Round each corner a little and keep the head facing its direction of travel.
  const center = pt.map((v,j)=>v*.78+.11*(before[j]+after[j]));
  css+=pct(i)+'{transform:'+xy(center)+'}';
  const a=Math.atan2(after[1]-before[1],after[0]-before[0])*180/Math.PI;
  angle+=((a-angle+540)%360)-180;
  face+=pct(i)+'{transform:rotate('+angle.toFixed(2)+'deg)}';
}
css+='100%{transform:'+xy(path.at(-1))+'}}'+face+'100%{transform:rotate(180deg)}}';
css+='@keyframes glint{50%{opacity:.35}}@keyframes flick{0%,72%,100%{transform:scaleX(.25)}84%,94%{transform:scaleX(1)}}';
const palette=['#272748','#9967f9','#e988f4','#ff9b92','#ffd47a'];
let tiles='', treats='', sparks='', snake='', score='', city='';
const hits=[...bites.values()], total=hits.length;
const digits = n => String(n).padStart(Math.max(2,String(total).length),'0');
const reset=N-3;
for (const [key,level] of days) {
  const [x,y]=key.split(",").map(Number), X=left+x*18,Y=62+y*18;
  tiles+='<rect x="'+(X-7)+'" y="'+(Y-7)+'" width="14" height="14" rx="3" fill="'+palette[0]+'"/>';
  if (!level) continue;
  const at=bites.get(key),name='eat'+at;
  css+='@keyframes '+name+'{0%,'+pct(at-.6)+'{opacity:1}'+pct(at+.1)+','+pct(reset)+'{opacity:0}100%{opacity:1}}';
  treats+='<g transform="translate('+X+' '+Y+')" style="'+anim(name)+'" fill="'+palette[level]+'"><circle r="18" opacity=".18" style="animation:glint 1.5s ease-in-out infinite"/><rect x="-7" y="-7" width="14" height="14" rx="3"/><path d="M-4 -4h5v2h-5z" fill="#fff" opacity=".7"/></g>';
  css+='@keyframes pop'+at+'{0%,'+pct(at-.3)+'{opacity:0;transform:scale(.15)}'+pct(at+.4)+'{opacity:1;transform:scale(.7)}'+pct(at+3)+',100%{opacity:0;transform:scale(1.6)}}';
  sparks+='<g transform="translate('+X+' '+Y+')"><path style="'+anim('pop'+at)+'" opacity="0" fill="#ffe798" d="M-2 -15h4v6h-4zm0 24h4v6h-4zM9 -2h6v4H9zM-15 -2h6v4h-6zM-11 -11h4v4h-4zM7 7h4v4H7zM7 -11h4v4H7zM-11 7h4v4h-4z"/></g>';
}
for(let i=0;i<=total;i++){
  const start=i===0?0:hits[i-1],end=i===total?N:hits[i];
  css+='@keyframes count'+i+'{'+(start?'0%,'+pct(start-.05)+'{opacity:0}':'')+pct(start)+','+pct(end-.05)+'{opacity:1}'+(end<N?pct(end)+',100%{opacity:0}':'')+'}';
  score+='<text x="916" y="33" text-anchor="end" fill="#ffda87" opacity="'+(i===0?1:0)+'" style="'+anim('count'+i)+'">'+digits(i)+'</text>';
}
const colors=['#ffe89d','#ffcb85','#ffa883','#ff8d99','#fb7cb6','#ec74d5','#ce70e8','#ae6fec','#916aea','#775fd7','#674db2','#5a418d'];
for (let i=colors.length*2-1;i>=1;i--) {
  const radius=(8.5-5.8*Math.pow(i/24,1.85)).toFixed(2);
  snake+='<circle r="'+radius+'" fill="'+colors[i>>1]+'" style="'+anim('slide',i*.48)+'"/>';
}
snake+='<g style="'+anim('slide')+'"><g style="'+anim('face')+'"><g transform="translate(9 0)"><path stroke="#ff719f" stroke-width="2" fill="none" style="animation:flick .94s linear infinite" d="M0 0H7l4 -3M7 0l4 3"/></g><rect x="-10" y="-10" width="21" height="20" rx="8" fill="#ffdf85"/><path fill="#fff3b9" d="M-6 -7h8v2h-8z"/><path d="M2 -7h4v5H2zM2 2h4v5H2z" fill="#241b43"/><path fill="#fff" d="M4 -7h2v2H4zM4 2h2v2H4z"/></g></g>';
// A distant strip of rooftops echoes the night train in the header.
for(let x=0;x<1000;x+=14){
  const h=4+Math.floor(13*(.5+.5*Math.sin(23*x))+(x%9===0?9:0));
  city+='<path fill="#131632" d="M'+x+' 214v-'+h+'h14v'+h+'z"/>';
  if(h>9) city+='<path fill="'+(x%3?'#e9a68a':'#ae8cec')+'" d="M'+(x+3)+' '+(218-h)+'h3v2h-3z" opacity=".7"/>';
}
css+='@media(prefers-reduced-motion:reduce){*{animation:none!important}.moving{display:none}}';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="214" viewBox="0 0 1000 214" role="img" aria-labelledby="label">
<title id="label">Aarush’s contribution snake · ${total} active days in the last year</title>
<defs><linearGradient id="night" x2="0" y2="1"><stop stop-color="#10132a"/><stop offset=".78" stop-color="#151631"/><stop offset="1" stop-color="#523267"/></linearGradient><clipPath id="edge"><rect width="1000" height="214" rx="16"/></clipPath></defs>
<style>${css}</style><g clip-path="url(#edge)"><rect width="1000" height="214" fill="url(#night)"/>${city}
<g font-family="Consolas,monospace" font-weight="bold" font-size="18">
<path d="M28 20h5v-5h7v5h5v7h-5v5h-7v-5h-5z" fill="#ffcf80"/><path d="M33 20h4v4h-4z" fill="#fff"/>
<text x="57" y="31" letter-spacing="1.6" fill="#f6f1ff">CONTRIBUTION SNAKE</text>
<text x="853" y="32" text-anchor="end" font-size="15" letter-spacing="1.5" fill="#b3acd9">ACTIVE DAYS</text>
${score}<text x="922" y="33" fill="#b3acd9">/${digits(total)}</text></g>
${tiles}${treats}<g class="moving">${snake}${sparks}</g></g></svg>`;
fs.writeFileSync('snake.svg',svg+'\n');
console.log(days.size+' days, '+total+' collected, '+dur+' loop');
