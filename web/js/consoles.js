// Consoles and other hardware, drawn from photos of the real ones: how they look and how they come to life. traced.js has the rest.
// See hardware.js for which item gets which.

// ---------- Helpers ----------
const many=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const clamp=v=>Math.max(0,Math.min(1,v));
const io=v=>v*v*(3-2*v), out=v=>1-(1-v)**3, inn=v=>v*v*v, lin=v=>v;
const q=(t,a,b,e=io)=>e(clamp((t-a)/(b-a)));             // how far along a step from a to b seconds is, 0 to 1
const bump=(t,a,b)=>Math.sin(Math.PI*q(t,a,b,lin));      // there and back, for a press
const mix=(a,b,k)=>a+(b-a)*k;
const F='font-family="-apple-system,Helvetica,Arial,sans-serif"';
const at=(el,s)=>el&&el.setAttribute('transform',s);
const op=(el,v)=>el&&el.setAttribute('opacity',+v.toFixed(3));
const glow=(p,x,y,r,c)=>`<g data-p="${p}" opacity="0"><circle cx="${x}" cy="${y}" r="${r*3.2}" fill="${c}" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r*1.9}" fill="${c}" opacity=".3"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/></g>`;
const shade=(x,y,rx,ry=5)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#000" opacity=".16"/>`;
const pad=(x,y,s,c)=>`<path d="M${x-s*.34} ${y-s}h${s*.68}v${s*.66}h${s*.66}v${s*.68}h${-s*.66}v${s*.66}h${-s*.68}v${-s*.66}h${-s*.66}v${-s*.68}h${s*.66}z" fill="${c}"/>`;

// ---------- Shared parts for the rest of the consoles ----------
const txt=(x,y,s,c,t,o='')=>`<text x="${x}" y="${y}" font-size="${s}" font-weight="800" text-anchor="middle" fill="${c}" ${F} ${o}>${t}</text>`;
const rect=(x,y,w,h,c,r=0,o='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${o}/>`;
const dot=(x,y,r,c,o='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${o}/>`;
const path=(d,c,o='')=>`<path d="${d}" fill="${c}" ${o}/>`;
const line=(d,c,w=1,o='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${o}/>`;
const part=(p,s,o='')=>`<g data-p="${p}" ${o}>${s}</g>`;
const clip=(u,d,s)=>`<clipPath id="${u}"><path d="${d}"/></clipPath><g clip-path="url(#${u})">${s}</g>`;
/** A console seen from a little above: its top, then its front. `k` is how much narrower the back is. */

/** A cartridge standing up, its bottom in the middle at 0,0. */

/** Where that cartridge is: it comes into view, waits, drops and gets a push. */
const drop=(p,t,x,hi,hover,rest,push=4)=>{at(p.cart,`translate(${x} ${mix(mix(hi,hover,q(t,.05,.5,out)),rest-push,q(t,.95,1.25,inn))+push*q(t,1.4,1.55,out)})`);op(p.cart,q(t,.05,.15))};
const thud=t=>bump(t,1.4,1.65)*.7;
/** A disc lying in perspective; `sq` is how flat. */
const flat=(r,sq,[a,b],hub='#c9ced6')=>`<g transform="scale(1 ${sq})"><circle r="${r}" fill="#eef1f4"/>${part('spin',`${path(`M0 0L${-r*.38}-${r*.92}A${r} ${r} 0 0 1 ${r*.38}-${r*.92}zM0 0L${r*.38} ${r*.92}A${r} ${r} 0 0 1${-r*.38} ${r*.92}z`,a,'opacity=".75"')}${path(`M0 0L${r*.92}-${r*.38}A${r} ${r} 0 0 1 ${r*.92} ${r*.38}z`,b,'opacity=".7"')}`)}<circle r="${r*.27}" fill="${hub}"/><circle r="${r*.13}" fill="#26262b"/></g>`;
/** A lid that opens at its back edge: opens, takes a disc, shuts. */

const lidPose=(p,t,x,y,far=-1.350)=>{const o=q(t,.1,.55,out)-q(t,1.65,2.05,v=>v*v),k=mix(1,far,o);
  for(const [n,v] of [['lid',k>0],['lidback',k<=0]]){at(p[n],`translate(${x} ${y}) scale(1 ${k})`);op(p[n],v?1:0)}return k};
const discIn=(p,t,x,from,y,k=1)=>{at(p.disc,`translate(${x} ${mix(from,y,q(t,.65,1.300,inn))})`);op(p.disc,q(t,.6,.7)*(t>1.700&&k>.97?0:1));at(p.spin,`rotate(${q(t,1.45,3.5,inn)*1400+t*40})`)};
/** A tray that comes out of the front, takes a disc and goes back. Its front edge is at 0. The disc on its way there is one of its own, in front of the console: the tray is cut off at the slot. */
const trayArt=(w,c,hue)=>`${path(`M${-w*.46}-${w*.6}h${w*.92}l${w*.04} ${w*.6}h${-w}z`,c[0])}<ellipse cy="${-w*.29}" rx="${w*.42}" ry="${w*.245}" fill="#141417"/>${part('disc',flat(w*.4,.58,hue))}`;
const trayAir=(w,hue)=>part('air',flat(w*.4,.58,hue)).replace('data-p="spin"','data-p="airspin"');
const trayPose=(p,t,x,y,len,w)=>{const o=q(t,.3,.9)-q(t,1.85,2.4);at(p.tray,`translate(${x} ${y+o*len}) scale(${1+o*.08})`);const k=1+o*.08,there=t>=1.5;at(p.disc,`translate(0 ${-w*.29})`);op(p.disc,there?1:0);at(p.air,`translate(${x} ${y+o*len+mix(-88,-w*.29*k,q(t,.95,1.5,v=>v*v))}) scale(${k})`);op(p.air,there?0:q(t,.9,1.1));for(const n of ['spin','airspin'])at(p[n],`rotate(${t*50})`)};
/** A disc going flat into a slot at the front, from below. */

/** A disc going into an upright slot, from the left. The picture is cut off at the slot. */
const edgeDisc=(r,hue)=>`<g transform="matrix(.42 .06 0 1 0 0)">${flat(r,1,hue)}</g>`;
const edgePose=(p,t,[x0,y0],[x1,y1],[x2,y2])=>{const s=q(t,.1,.6,out),d=q(t,.95,1.250,inn)*.35+q(t,1.250,1.750,out)*.65;at(p.disc,`translate(${mix(mix(x0,x1,s),x2,d)} ${mix(mix(y0,y1,s),y2,d)})`);op(p.disc,q(t,.08,.2)*(d<1?1:0));at(p.spin,`rotate(${t*60})`)};

// ---------- What their screens show once they're on, each 60 x 40 ----------
const tiles=(n,w,y,c,g=2.500)=>many(n,i=>rect(30-(n*w+(n-1)*g)/2+i*(w+g),y,w,w,c[i%c.length],w*.16));
const SCENES={
 home:()=>`${rect(0,0,60,40,'#ebebed')}${dot(7,6,1.500,'#e8482f')}${dot(11.500,6,1.500,'#2f86d8')}${rect(48,5.200,6,1.300,'#b9bac0',.6)}${tiles(3,14.500,11.500,['#c9ccd3','#d8dade','#dfe1e4'])}${line('M6 11.200h15.200v15.200H6z','#19b5c6',.9)}${many(6,i=>dot(20+i*4,32.500,1.400,'#fff','stroke="#cfd0d6" stroke-width=".3"'))}${rect(3,36.500,54,.3,'#c4c6cb')}`,
 grid:()=>`${rect(0,0,60,40,'#e9f0f4')}${many(15,i=>rect(9.500+i%5*8.500,5+(i/5|0)*8.500,7,7,['#fff','#f7fafb','#dfe8ed'][i*7%3],1.300,'stroke="#c5d2da" stroke-width=".3"'))}${rect(0,32.500,60,7.500,'#d5e0e6')}${many(5,i=>dot(18+i*6,34.700,1.100,'#8fa6b3'))}`,
 gba:()=>`${rect(0,0,60,40,'#fdfdfe')}<text x="30" y="20.500" font-size="6.200" font-weight="900" font-style="italic" text-anchor="middle" fill="#3b3fa8" ${F} textLength="42" lengthAdjust="spacingAndGlyphs">GAME BOY</text>${txt(30,26,4,'#5a5fd0','ADVANCE','letter-spacing=".7"')}${txt(30,35,3.400,'#8d92a8','Nintendo')}`,
 ds:()=>`${rect(0,0,60,40,'#fdfdfe')}<text x="30" y="22.500" font-size="5.600" text-anchor="middle" fill="#7a7f88" ${F}>NINTENDO<tspan font-weight="900" fill="#2b2d33">DS</tspan></text>`,
 ds3:()=>`${rect(0,0,60,40,'#dfeaf0')}${path('M0 26q18-7 33-2t27-4v20H0z','#fff','opacity=".7"')}${rect(0,0,60,4.500,'#fff')}${many(3,i=>rect(3+i*1.500,1.500,1,1.700,'#5a9fd0'))}${rect(50,1.400,6,1.900,'#8fa6b3',.5)}${txt(30,23,5,'#8d9aa5','NINTENDO <tspan fill="#d8434d">3DS</tspan>')}`,
 lynx:()=>`${rect(0,0,60,40,'#0a0a0c')}<text x="30" y="23.500" font-size="11" font-weight="900" font-style="italic" text-anchor="middle" fill="#f2802a" letter-spacing="1" ${F}>LYNX</text>${txt(30,31.500,3.200,'#c9ccd3','ATARI','letter-spacing="1"')}`,
};
const screen=(x,y,w,h,kind)=>`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" overflow="hidden"><g data-p="scene" opacity="0">${SCENES[kind]()}</g></svg>`;
/** The screen comes on at second a. */
const lights=(p,t,a)=>op(p.scene,q(t,a,a+.45));

// ---------- On top of a traced photo ----------
// The Xboxes are traced from photos, in the pixels of those photos, and then scaled. `m` is millimeters on a level surface: right, then toward you.
const poly=(l,c,o='')=>path('M'+l.map(p=>p.join(' ')).join('L')+'z',c,o);
/** The shadow round the foot of one. */
const soft=l=>poly(l,'#1c2430','opacity=".2" stroke="#1c2430" stroke-width="14" stroke-linejoin="round"');
const between=(a,b,k)=>[+(a[0]+(b[0]-a[0])*k).toFixed(1),+(a[1]+(b[1]-a[1])*k).toFixed(1)];
const flatDisc=(m,[a,b]=['#8fe05a','#b9f28f'])=>`<g transform="matrix(${m.join(' ')} 0 0)"><circle r="60" fill="#e4e8ec"/><path d="M0 0L-23-55A60 60 0 0 1 23-55zM0 0L23 55A60 60 0 0 1-23 55z" fill="${a}" opacity=".7"/><path d="M0 0L55-23A60 60 0 0 1 55 23z" fill="${b}" opacity=".65"/><circle r="22" fill="#c9ced6"/><circle r="7.500" fill="#26262b"/></g>`;
/** A tray coming out of the front at x,y: bed and disc lie level, `face` is its front. */
const level=(u,[x,y],m,slope,bed,face,wide=70,lip=0,hue)=>`${`<clipPath id="${u}c"><path d="M-900 ${y-lip-(x+900)*slope}L1800 ${y-lip+(1800-x)*slope}V2000H-900z"/></clipPath>`}<g clip-path="url(#${u}c)">${part('tray',`<g transform="translate(${x} ${y})"><g transform="matrix(${m.join(' ')} 0 0)"><rect x="${-wide}" y="-150" width="${2*wide}" height="150" rx="4" fill="${bed[0]}"/><circle cy="-68" r="${wide-1.5}" fill="${bed[1]}"/></g>${part('disc',`<g transform="translate(${-68*m[2]} ${-68*m[3]})">${flatDisc(m,hue)}</g>`)}</g>${face}`)}</g>${part('air',`<g transform="translate(${x-68*m[2]} ${y-68*m[3]})">${flatDisc(m,hue)}</g>`)}`;
const levelPose=(p,t,m,len=132)=>{const o=(q(t,.3,.9)-q(t,1.75,2.350))*len,x=o*m[2],y=o*m[3];at(p.tray,`translate(${x} ${y})`);at(p.air,`translate(${x} ${y+mix(-420,0,q(t,.9,1.450,inn))})`);op(p.air,t<1.450?q(t,.9,1.050):0);op(p.disc,t<1.450?0:1)};

/** The top of a console seen from above, in its own coordinates: u runs from -1 to 1 across, v from 0 at the back to 1 at the front. */
function deck(wb,w,y0,y1,cx=120){
  const h=y1-y0,X=(u,v)=>+(cx+u*(wb+(w-wb)*v)).toFixed(2),Y=v=>+(y0+h*v).toFixed(2);
  const d={X,Y,
    q:(u0,v0,u1,v1,c,r=0,o='')=>`<path d="M${X(u0,v0)} ${Y(v0)}L${X(u1,v0)} ${Y(v0)}L${X(u1,v1)} ${Y(v1)}L${X(u0,v1)} ${Y(v1)}z" fill="${c}"${r?` stroke="${c}" stroke-width="${r}" stroke-linejoin="round"`:''} ${o}/>`,
    e:(u,v,ru,rv,c,o='')=>`<ellipse cx="${X(u,v)}" cy="${Y(v)}" rx="${(ru*(wb+(w-wb)*v)).toFixed(2)}" ry="${(rv*h).toFixed(2)}" fill="${c}" ${o}/>`,
    t:(u,v,s,c,str,o='',sq=.68)=>`<text transform="translate(${X(u,v)} ${Y(v)}) scale(1 ${sq})" font-size="${s}" font-weight="700" text-anchor="middle" fill="${c}" ${F} ${o}>${str}</text>`,
    ribs:(u0,u1,v0,v1,n,c,k=1)=>many(n,i=>{const v=v0+(v1-v0)*i/(n-1);return line(`M${X(u0,v)} ${Y(v)}L${X(u1,v)} ${Y(v)}`,c,k)}),
    slats:(u0,u1,v0,v1,n,c,k=1)=>many(n,i=>{const u=u0+(u1-u0)*i/(n-1);return line(`M${X(u,v0)} ${Y(v0)}L${X(u,v1)} ${Y(v1)}`,c,k)})};
  return d;
}
/** Top and front of a plain box. */
const boxed=(D,wb,w,y0,y1,y2,[top,front,edge],inset=0,r=3)=>D.q(-1,0,1,1,top,2)+path(`M${120-w-1} ${y1}h${2*w+2}l${-inset} ${y2-y1-r}q0 ${r}-${r} ${r}H${120-w-1+inset+r}q-${r} 0-${r}-${r}z`,front)+(edge?rect(120-w-1,y1,2*w+2,1.300,edge):'');
const it='font-style="italic"';

/**
 * Every drawing, in a space of 240 x 150. `crop` is the part the shelf shows, `d` how many seconds the show takes.
 * pose(p, t) sets every part (data-p) for second t and nothing else, so it runs backward just as well.
 * colors: [name, --c1, --c2, --see, --k1, --k2, --k3], the usual one first. data-game is where the game's name goes.
 */
export const DRAWINGS = {
 switch2: { crop: [14,24,212,102], d: 2.6,
  draw: (u) => `<ellipse cx="120" cy="124" rx="96" ry="5" fill="#000" opacity=".16"/>
  <g data-p="mid"><path d="M56 31h128q5 0 5 5v78q0 5-5 5H56q-5 0-5-5V36q0-5 5-5z" fill="#2a2b30"/><path d="M56 31h128q5 0 5 5v1q0-5-5-5H56q-5 0-5 5v-1q0-5 5-5z" fill="#6a6c75"/><rect x="58" y="37" width="124" height="75" rx="2" fill="#08090b"/>
   <clipPath id="${u}c"><rect x="61" y="40" width="118" height="69"/></clipPath><g clip-path="url(#${u}c)"><g data-p="home" opacity="0"><path d="M61 40h118v69H61z" fill="#ececee"/><circle cx="69" cy="47" r="3.500" fill="#e8482f"/><circle cx="78" cy="47" r="3.500" fill="#2f86d8"/><path d="M158 45.500h14v3h-14z" fill="#b9bac0"/>
     <rect data-p="tile0" x="67" y="57" width="29" height="29" rx="2" fill="#e8482f"/><rect data-p="tile1" x="100" y="57" width="29" height="29" rx="2" fill="#2f9e6b"/><rect data-p="tile2" x="133" y="57" width="29" height="29" rx="2" fill="#f0b02a"/><rect data-p="tile3" x="166" y="57" width="29" height="29" rx="2" fill="#7a4bc4"/><rect data-p="ring" x="65.300" y="55.300" width="32.400" height="32.400" rx="3.500" fill="none" stroke="#18b9c9" stroke-width="1.700"/>
     <circle cx="90" cy="99" r="3.800" fill="#fff" stroke="#cfd0d6"/><circle cx="102" cy="99" r="3.800" fill="#fff" stroke="#cfd0d6"/><circle cx="114" cy="99" r="3.800" fill="#fff" stroke="#cfd0d6"/><circle cx="126" cy="99" r="3.800" fill="#fff" stroke="#cfd0d6"/><circle cx="138" cy="99" r="3.800" fill="#fff" stroke="#cfd0d6"/><circle cx="150" cy="99" r="3.800" fill="#fff" stroke="#cfd0d6"/></g>
    
    <path data-p="gloss" d="M150 40h29v26z" fill="#fff" opacity=".07"/></g></g>
  
  <g data-p="left"><path d="M50 31H36q-16 0-16 16v56q0 16 16 16h14z" fill="#2f3238"/><path d="M48.800 32h1.200v86h-1.200z" fill="#7cc4e4"/><circle cx="34" cy="54" r="8.700" fill="#7cc4e4"/><circle cx="34" cy="54" r="8" fill="#1a1b1f"/><circle data-p="ls" cx="34" cy="54" r="5.500" fill="#4a4b53"/><circle cx="34" cy="75" r="3.400" fill="#17181b"/><circle cx="34" cy="89" r="3.400" fill="#17181b"/><circle cx="27" cy="82" r="3.400" fill="#17181b"/><circle cx="41" cy="82" r="3.400" fill="#17181b"/><path d="M37 38.500h6v1.800h-6z" fill="#cfd0d6"/><rect x="36" y="100" width="6" height="6" rx="1" fill="#17181b"/></g>
  <g data-p="right"><path d="M190 31h14q16 0 16 16v56q0 16-16 16h-14z" fill="#2f3238"/><path d="M190 32h1.200v86H190z" fill="#f26b45"/><circle cx="206" cy="82" r="8.700" fill="#f26b45"/><circle cx="206" cy="82" r="8" fill="#1a1b1f"/><circle cx="206" cy="82" r="5.500" fill="#4a4b53"/><circle cx="206" cy="47" r="3.400" fill="#17181b"/><circle cx="206" cy="61" r="3.400" fill="#17181b"/><circle cx="199" cy="54" r="3.400" fill="#17181b"/><circle cx="213" cy="54" r="3.400" fill="#17181b"/><path d="M197 38.500h6v1.800h-6zM199.100 36.400h1.800v6h-1.800z" fill="#cfd0d6"/><circle cx="201" cy="103" r="3" fill="#17181b"/></g>`,
  pose(p,t){
  const a=q(t,.1,.6)-q(t,.95,1.3,inn);at(p.left,`translate(${-11*a} 0)`);at(p.right,`translate(${11*a} 0)`);
  op(p.home,q(t,1.65,2.1));
 }},
 remote: { crop: [62,2,116,146], d: 2.6, colors: [['White','#f5f6f7','#cfd3d8',1],['Black','#2a2b30','#17181b',1],['Pink','#f2a0bf','#d57a9d',1],['Blue','#48b4e4','#2b8fbd',1]],
  draw: (u) => `
  <g data-p="all"><path data-p="strap" d="" fill="none" stroke="#8d9097" stroke-width="2.200"/>
  <rect x="102" y="8" width="36" height="134" rx="7" fill="var(--c2)"/><rect x="103" y="8" width="33" height="133" rx="6" fill="var(--c1)"/><path d="M109 8h21q6 0 6 6v2q0-6-6-6h-21q-6 0-6 6v-2q0-6 6-6z" fill="#fff" opacity=".6"/>
  <circle cx="110.5" cy="17" r="3" fill="none" stroke="#d23b34" stroke-width=".9"/><path d="M109.300 16a1.700 1.700 0 1 0 2.400 0M110.500 15v1.700" fill="none" stroke="#d23b34" stroke-width="0.6" /><text x="110.5" y="23" font-size="2.4" font-weight="800" text-anchor="middle" fill="#8d9097" font-family="-apple-system,Helvetica,Arial,sans-serif" >POWER</text><g transform="translate(119.500 32)"><path d="M-2.89 -8.5h5.78v5.61h5.61v5.78h-5.61v5.61h-5.78v-5.61h-5.61v-5.78h5.61z" fill="#e2e5e8"/><path d="M-2.900-8.500h5.800v5.600h5.600v5.800H2.900v5.600h-5.800V2.900h-5.600v-5.800h5.600z" fill="none" stroke="#8d9097" stroke-width=".8"/></g>
  <g data-p="a"><circle cx="119.500" cy="53" r="6.500" fill="#c3c8ce" fill-opacity=".85" stroke="#8d9097" stroke-width=".8"/><text x="119.500" y="55.600" font-size="7" font-weight="700" text-anchor="middle" fill="#6a6d74" font-family="-apple-system,Helvetica,Arial,sans-serif">A</text></g>
  <circle cx="109.5" cy="69" r="2.800" fill="#e2e5e8" stroke="#8d9097" stroke-width=".7"/><circle cx="119.5" cy="69" r="2.800" fill="#f5f6f7" stroke="#4a9fd0" stroke-width=".8"/><path d="M117.700 69.200l1.800-1.700 1.800 1.700v1.500h-3.600z" fill="#4a9fd0" /><circle cx="129.5" cy="69" r="2.800" fill="#e2e5e8" stroke="#8d9097" stroke-width=".7"/>
  <path d="M108.200 69h2.600M128.200 69h2.600M129.500 67.700v2.600" fill="none" stroke="#7b7e85" stroke-width="0.7" /><text x="119.5" y="74.6" font-size="2.4" font-weight="800" text-anchor="middle" fill="#8d9097" font-family="-apple-system,Helvetica,Arial,sans-serif" >HOME</text><g fill="#5b5e65"><circle cx="114.5" cy="78" r=".9"/><circle cx="117.8" cy="78" r=".9"/><circle cx="121.1" cy="78" r=".9"/><circle cx="124.4" cy="78" r=".9"/><circle cx="114.5" cy="81.3" r=".9"/><circle cx="117.8" cy="81.3" r=".9"/><circle cx="121.1" cy="81.3" r=".9"/><circle cx="124.4" cy="81.3" r=".9"/><circle cx="114.5" cy="84.6" r=".9"/><circle cx="117.8" cy="84.6" r=".9"/><circle cx="121.1" cy="84.6" r=".9"/><circle cx="124.4" cy="84.6" r=".9"/></g>
  <circle cx="119.500" cy="95.5" r="4.300" fill="#e2e5e8" stroke="#8d9097" stroke-width=".8"/><text x="119.500" y="97.4" font-size="5" font-weight="700" text-anchor="middle" fill="#6a6d74" font-family="-apple-system,Helvetica,Arial,sans-serif">1</text><circle cx="119.500" cy="107" r="4.300" fill="#e2e5e8" stroke="#8d9097" stroke-width=".8"/><text x="119.500" y="108.9" font-size="5" font-weight="700" text-anchor="middle" fill="#6a6d74" font-family="-apple-system,Helvetica,Arial,sans-serif">2</text>
  <rect x="109" y="118" width="2.400" height="2.400" fill="#17181b"/><rect x="114.8" y="118" width="2.400" height="2.400" fill="#17181b"/><rect x="120.6" y="118" width="2.400" height="2.400" fill="#17181b"/><rect x="126.4" y="118" width="2.400" height="2.400" fill="#17181b"/><g data-p="l0" opacity="0"><rect x="106" y="115" width="9.600" height="8.600" rx="4" fill="#3fc0ff" opacity=".35"/><rect x="109" y="118" width="3.600" height="2.600" rx=".6" fill="#5fd0ff"/></g><g data-p="l1" opacity="0"><rect x="111.8" y="115" width="9.600" height="8.600" rx="4" fill="#3fc0ff" opacity=".35"/><rect x="114.8" y="118" width="3.600" height="2.600" rx=".6" fill="#5fd0ff"/></g><g data-p="l2" opacity="0"><rect x="117.6" y="115" width="9.600" height="8.600" rx="4" fill="#3fc0ff" opacity=".35"/><rect x="120.6" y="118" width="3.600" height="2.600" rx=".6" fill="#5fd0ff"/></g><g data-p="l3" opacity="0"><rect x="123.4" y="115" width="9.600" height="8.600" rx="4" fill="#3fc0ff" opacity=".35"/><rect x="126.4" y="118" width="3.600" height="2.600" rx=".6" fill="#5fd0ff"/></g>
  <text x="119.500" y="134" font-size="7" font-weight="700" text-anchor="middle" fill="#8d9097" font-family="-apple-system,Helvetica,Arial,sans-serif">Wii</text></g>`,
  pose(p,t){
  at(p.all,'rotate(16 120 128)');p.strap.setAttribute('d','M112 141q-5 9-2 8t8-5');at(p.a,`translate(0 ${bump(t,.3,.6)*1.2})`);
  const on=t<.6?0:t<1.9?(Math.floor((t-.6)/.325)%2?0:1):1;for(let i=0;i<4;i++)op(p['l'+i],t<1.9||i===0?on:0);
 }},
 nespad: { crop: [26,34,188,104], d: 2.6,
  draw: (u) => `<path d="M66 62C64 48 66 40 84 40s66 6 128-6" fill="none" stroke="#1b1b1d" stroke-width="3.6" stroke-linecap="round"/><ellipse cx="120" cy="137" rx="88" ry="4" fill="#000" opacity=".16"/><g data-p="all" ><rect x="32" y="60" width="176" height="76" rx="2.5" fill="#a5a5a5" /><rect x="32" y="59" width="176" height="74" rx="2.5" fill="#d2d2d1" /><rect x="32" y="59" width="176" height="1.3" rx="1" fill="#ececeb" /><rect x="38" y="69" width="164" height="58" rx="2" fill="#1f2729" />
 <rect x="89" y="69" width="43" height="7" rx="1.5" fill="#8b8e90" /><rect x="89" y="80" width="43" height="7.5" rx="1.5" fill="#8b8e90" /><rect x="89" y="91" width="43" height="7.5" rx="1.5" fill="#8b8e90" /><text x="100.5" y="96.6" font-size="4.4" font-weight="800" text-anchor="middle" fill="#c9302a" font-family="-apple-system,Helvetica,Arial,sans-serif" letter-spacing=".2">SELECT</text><text x="121" y="96.6" font-size="4.4" font-weight="800" text-anchor="middle" fill="#c9302a" font-family="-apple-system,Helvetica,Arial,sans-serif" letter-spacing=".2">START</text><rect x="89" y="101.5" width="43" height="16" rx="2" fill="#d2d2d1" /><rect x="93" y="106" width="14" height="6" rx="3" fill="#1b1d1e" /><g data-p="start" ><rect x="114" y="106" width="14" height="6" rx="3" fill="#1b1d1e" /></g><rect x="89" y="121" width="43" height="6" rx="1.5" fill="#8b8e90" />
 <path d="M57.22 81h11.56v11.22h11.22v11.56h-11.22v11.22h-11.56v-11.22h-11.22v-11.56h11.22z" fill="#e4e4e3"/><g data-p="dpad" ><path d="M57.9 83h10.200000000000001v9.9h9.9v10.200000000000001h-9.9v9.9h-10.200000000000001v-9.9h-9.9v-10.200000000000001h9.9z" fill="#161819"/><circle cx="63" cy="98" r="3.8" fill="#25292b" /><path d="M63 85.500l2.600 4h-5.200z" fill="none" stroke="#3a4043" stroke-width=".7" transform="rotate(0 63 98)"/><path d="M63 85.500l2.600 4h-5.200z" fill="none" stroke="#3a4043" stroke-width=".7" transform="rotate(90 63 98)"/><path d="M63 85.500l2.600 4h-5.200z" fill="none" stroke="#3a4043" stroke-width=".7" transform="rotate(180 63 98)"/><path d="M63 85.500l2.600 4h-5.200z" fill="none" stroke="#3a4043" stroke-width=".7" transform="rotate(270 63 98)"/></g>
 <text x="167" y="87" font-size="8" font-weight="800" text-anchor="middle" fill="#d8302a" font-family="-apple-system,Helvetica,Arial,sans-serif" >Nintendo<tspan font-size="3" dy="-3">®</tspan></text><rect x="140.5" y="96" width="23" height="23" rx="1.5" fill="#d2d2d1" /><circle cx="152" cy="108.3" r="9.3" fill="#7c1713" /><g data-p="b" ><circle cx="152" cy="107.3" r="9.3" fill="#e0352b" /><circle cx="150.5" cy="105.3" r="6" fill="#ee5a4c" /></g><text x="160.5" y="125.2" font-size="5.6" font-weight="800" text-anchor="middle" fill="#d8302a" font-family="-apple-system,Helvetica,Arial,sans-serif" >B</text><rect x="166.5" y="96" width="23" height="23" rx="1.5" fill="#d2d2d1" /><circle cx="178" cy="108.3" r="9.3" fill="#7c1713" /><g data-p="a" ><circle cx="178" cy="107.3" r="9.3" fill="#e0352b" /><circle cx="176.5" cy="105.3" r="6" fill="#ee5a4c" /></g><text x="186.5" y="125.2" font-size="5.6" font-weight="800" text-anchor="middle" fill="#d8302a" font-family="-apple-system,Helvetica,Arial,sans-serif" >A</text></g>
  `,
  pose(p,t){
  const up=bump(t,.2,.5),right=bump(t,.65,.95),b=bump(t,1.15,1.4),a=bump(t,1.5,1.75);
  at(p.dpad,`translate(${right} ${-up})`);at(p.b,`translate(0 ${b*1.4})`);at(p.a,`translate(0 ${a*1.4})`);at(p.start,`translate(0 ${bump(t,2,2.3)})`);
 }},
 python: { tf: 'translate(14.4 17) scale(.88)', crop: [56,18,128,128], d: 2.6,
  draw: (u) => `<ellipse cx="120" cy="142" rx="62" ry="4" fill="#000" opacity=".16"/><g data-p="cups" fill="#5d5f67"><path d="M73 130h6l5 10h-16z"/><path d="M103 130h6l5 10h-16z"/><path d="M131 130h6l5 10h-16z"/><path d="M161 130h6l5 10h-16z"/></g><g data-p="all" ><g data-p="stick" ><path d="M107 106q3-30-1-52-8-8-9-20 0-14 12-17 11-3 22 0 12 3 12 17-1 12-9 20-3 22-1 52z" fill="#2b2c30" /><path d="M107 106q3-30-1-52-8-8-9-20 0-13 11-16.800-6 6-5 16 1 10 7 18 4 26 2 54.800z" fill="#46484f" /><path d="M112 66h18M111.500 74h18M111 82h19" fill="none" stroke="#1b1c1f" stroke-width="1.4" stroke-linecap="round"/><path d="M99 40q-6 4-4 12l5 4q3-6 4-9z" fill="#d9352b" data-p="trigger"/><g data-p="fire" ><path d="M110 14q10-3 20 0l-3 21q-7 2-14 0z" fill="#d9352b" /><path d="M112 16q8-2.500 16 0l-.5 4q-7.500-2-15 0z" fill="#f0695c" /></g><rect x="112.5" y="38" width="15" height="7.5" rx="1.5" fill="#17181b" /><rect x="114.5" y="39.5" width="11" height="4.5" rx="0.8" fill="#4256d6" /></g>
 <path d="M96 108q24-11 48 0l3 8H93z" fill="#17181b" /><path d="M78 108h84q14 0 17 10l3 11q1 5-5 5H63q-6 0-5-5l3-11q3-10 17-10z" fill="#303136" /><path d="M78 108h84q14 0 16 8-58-6-116 0 2-8 16-8z" fill="#4b4d54" /><path d="M58 128q62-5 124 0 1 6-5 6H63q-6 0-5-6z" fill="#1d1e21" />
 <path d="M72 119l-1.500 6" fill="none" stroke="#1b1c1f" stroke-width="1.5" /><path d="M76 119l-1.500 6" fill="none" stroke="#1b1c1f" stroke-width="1.5" /><path d="M80 119l-1.500 6" fill="none" stroke="#1b1c1f" stroke-width="1.5" /><path d="M84 119l-1.500 6" fill="none" stroke="#1b1c1f" stroke-width="1.5" /><path d="M88 119l-1.500 6" fill="none" stroke="#1b1c1f" stroke-width="1.5" /><g data-p="b1" ></g><g data-p="b2" ><circle cx="163" cy="121" r="5.5" fill="#17181b" /><circle cx="163" cy="120.3" r="4.3" fill="#d9352b" /></g><rect x="108" y="119" width="24" height="5" rx="2.5" fill="#17181b" /><rect x="109" y="120" width="9" height="3" rx="1.5" fill="#c4c7cc" data-p="auto"/><g data-p="led" opacity="0"><circle cx="140" cy="121.5" r="4.800000000000001" fill="#ff3a30" opacity=".18"/><circle cx="140" cy="121.5" r="2.8499999999999996" fill="#ff3a30" opacity=".3"/><circle cx="140" cy="121.5" r="1.5" fill="#ff3a30"/></g><text x="120" y="131.5" font-size="5" font-weight="800" text-anchor="middle" fill="#c4c7cc" font-family="-apple-system,Helvetica,Arial,sans-serif" font-style="italic">QuickShot</text></g>`,
  pose(p,t){
  const w=q(t,.15,.55)*-1+q(t,.75,1.25)*2-q(t,1.45,1.85);at(p.stick,`rotate(${w*11} 120 108)`);
  at(p.trigger,`translate(${-bump(t,2,2.25)*2.5} 0)`);op(p.led,q(t,2.05,2.2));
 }},
 hdmi: { crop: [64,42,92,66], d: 2.6,
  draw: (u) => `<g data-p="wii"><rect x="-6" y="24" width="50" height="104" rx="4" fill="#222327"/><path d="M-6 28q0-4 4-4h42q4 0 4 4v1q0-3-4-3H-2q-4 0-4 3z" fill="#5a5c65"/><rect x="38" y="62" width="7" height="26" rx="1" fill="#0b0c0e"/><circle cx="22" cy="40" r="4" fill="#0b0c0e"/><rect x="14" y="100" width="18" height="10" rx="1.500" fill="#0b0c0e"/></g>
  <g data-p="tv"><path d="M194 104h16v7h-16z" fill="#4b4d56"/><rect x="184" y="110" width="36" height="4" rx="2" fill="#34353c"/><rect x="166" y="46" width="72" height="60" rx="3" fill="#1b1c20"/><rect x="169" y="49" width="66" height="52" fill="#0a0b0d"/>
   <g data-p="pic" opacity="0"><path d="M169 49h66v52h-66z" fill="#79cdf2"/><circle cx="221" cy="60" r="5" fill="#fff3a8"/><path d="M169 84q16-14 33 0t33-3v20h-66z" fill="#52b06a"/><path d="M188 101l10-19h8l10 19z" fill="#e9e2cf"/><circle cx="202" cy="79" r="4.500" fill="#f4f6f8"/></g>
   </g>
  <g data-p="plug"><path d="M36 0q14 0 14 10" fill="none" stroke="#26262a" stroke-width="5"/><rect x="0" y="-6" width="12" height="12" fill="#c9a347"/><path d="M10-9h22q4 0 4 4V5q0 4-4 4H10z" fill="#26262a"/><path d="M15-4h12" stroke="#4b4d56" stroke-width="1.500"/></g>
  <g data-p="box"><path d="M68 66h12v18H68z" fill="#aeb2b9"/><path d="M68 69h12M68 73h12M68 77h12M68 81h12" stroke="#80848c"/><rect x="78" y="54" width="62" height="44" rx="6" fill="#d5d9de"/><rect x="78" y="53" width="62" height="42" rx="6" fill="#f7f8f9"/><path d="M136 66h5v18h-5z" fill="#26262a"/>
   <text x="109" y="72" font-size="9.500" font-weight="800" text-anchor="middle" fill="#6a6d74" font-family="-apple-system,Helvetica,Arial,sans-serif">Wii2HDMI</text><text x="109" y="82" font-size="6" font-weight="600" text-anchor="middle" fill="#9ea2a9" font-family="-apple-system,Helvetica,Arial,sans-serif">1080p</text><circle cx="86" cy="61" r="1.600" fill="#9ea2a9"/><g data-p="led" opacity="0"><circle cx="86" cy="61" r="5.120000000000001" fill="#2f9bff" opacity=".18"/><circle cx="86" cy="61" r="3.04" fill="#2f9bff" opacity=".3"/><circle cx="86" cy="61" r="1.6" fill="#2f9bff"/></g></g>
  `,
  pose(p,t){
  const a=q(t,.1,.6,out),in1=q(t,.75,1.05),b=q(t,.6,1.1,out),in2=q(t,1.25,1.5);
  at(p.wii,`translate(${mix(-64,-8,a)} 0)`);op(p.wii,q(t,.05,.2));at(p.box,`translate(${-in1*36} 0)`);
  at(p.tv,`translate(${mix(70,0,b)} 0)`);op(p.tv,q(t,.55,.7));at(p.plug,`translate(${mix(mix(150,122,b),101,in2)} 75)`);op(p.plug,q(t,.65,.85));
  op(p.led,q(t,1.65,1.75));op(p.pic,q(t,1.9,2.35));
 }},
 other: { crop: [34,36,172,92], d: 2,
  draw: (u) => `<ellipse cx="120" cy="120" rx="68" ry="5" fill="#000" opacity=".16"/><g data-p="cord"><path d="M34 0C60 0 52 34 96 30" fill="none" stroke="#37373c" stroke-width="4"/><path d="M0-3h9v2.500H0zM0 1.500h9V4H0z" fill="#c9a347"/><path d="M8-7h20q7 0 7 7.500T28 8H8z" fill="#37373c"/></g>
  <path d="M60 48h106l10 14H50z" fill="#8a9aac"/><path d="M50 62h126v46q0 6-6 6H56q-6 0-6-6z" fill="#66788c"/><path d="M50 62h126v2H50z" fill="#b5c1cd"/><rect x="60" y="74" width="62" height="6" rx="3" fill="#3d4957"/><circle cx="72" cy="98" r="5.500" fill="#3d4957"/><circle cx="90" cy="98" r="5.500" fill="#3d4957"/><path d="M108 92v12" stroke="#4d5c6c" stroke-width="2"/><path d="M113 92v12" stroke="#4d5c6c" stroke-width="2"/><path d="M118 92v12" stroke="#4d5c6c" stroke-width="2"/><path d="M123 92v12" stroke="#4d5c6c" stroke-width="2"/>
  <g data-p="btn"><circle cx="152" cy="88" r="11" fill="#3d4957"/><circle cx="152" cy="87" r="9" fill="#dfe5ea"/><path d="M148.600 83.800a5 5 0 1 0 6.800 0M152 81v5.500" stroke="#66788c" stroke-width="1.700" fill="none" stroke-linecap="round"/></g><rect x="134" y="104" width="36" height="3" rx="1.500" fill="#3d4957"/><rect data-p="bar" x="134" y="104" width="36" height="3" rx="1.500" fill="#5fe08a"/>`,
  pose(p,t){
  const a=q(t,.05,.5,out),i=q(t,.65,.9);at(p.cord,`translate(${mix(mix(226,186,a),170,i)} 74)`);op(p.cord,q(t,.02,.15));
  at(p.btn,`translate(0 ${bump(t,1.1,1.35)*1.2})`);p.bar.setAttribute('width',36*q(t,1.3,1.9));
 }},
};
// ---------- Yours, redrawn from photos ----------
Object.assign(DRAWINGS,(()=>{
const N={},DK=(a,b,c,d,e)=>deck(a,b,c,d,e);
{const D=DK(84,98,28,64);
N.nes={crop:[12,20,216,112],d:3.700,draw:u=>`${shade(120,124,98)}
 ${D.q(-1,0,1,1,'#d3d2cf',2)}${path('M21 64h198v28H21z','#c4c3c0')}${path('M21 92h198l-7 27q-.5 2-2.500 2H30.500q-2 0-2.500-2z','#807e7f')}${path('M21 92h198l-.7 3H21.700z','#5f5d5e')}
 ${D.q(.24,0,.52,1,'#2a2829')}${D.q(.24,.27,.52,.86,'#c0bfbc')}${D.ribs(.25,.51,.32,.82,9,'#8d8b89',.9)}
 ${path('M141.500 64h27.500v28h-27.500z','#2a2829')}${path('M142 92h27v25h-27z','#1f1d1e')}${line('M21 64.500H219','#e6e5e2',1)}
 ${path('M30 65h108v26H30z','#121213')}${path('M35 68h98v21H35z','#232324')}${path('M35 68h98v5H35z','#0a0a0b')}
 ${[146,157.500].map(x=>path(`M${x} 97h7.500l2 2v13h-9.500z`,'#0c0c0d')+many(3,k=>dot(x+3,100+k*4,.9,'#a5a3a1'))+many(3,k=>dot(x+6.500,100+k*4,.9,'#a5a3a1'))).join('')}
 ${rect(41,102.500,4,3,'#4d1a17',.5)}${part('power',rect(50,99,21,9.500,'#6b696a',1)+rect(50,98,21,9,'#979595',1)+rect(50,98,21,1.200,'#b5b3b2',1))}${rect(77,99,21,9.500,'#6b696a',1)}${rect(77,98,21,9,'#979595',1)}${rect(77,98,21,1.200,'#b5b3b2',1)}
 ${txt(60.500,113,3.400,'#c9302a','POWER')}${txt(87.500,113,3.400,'#c9302a','RESET')}${glow('led',43,104,1.700,'#ff4a3a')}
 ${clip(u+'c','M0 68h240v110H0z',part('cart',`${path('M-42-46h84l6 46h-96z','#a9a9a9')}${path('M-26-45h64l4 41h-69z','#1f2f6b')}${path('M-26.500-32L-6-14l16-14 31 20v4h-69z','#e2562d')}<clipPath id="${u}n"><path d="M-26-45h64l4 41h-69z"/></clipPath><g data-cover="-27 -45 69 41" clip-path="url(#${u}n)"></g><g transform="translate(6-33) scale(1 .7)"><text data-game font-size="8.500" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text></g>${path('M-48 0h96v14h-96z','#939393')}${rect(-48,0,96,1.500,'#c4c4c4')}${many(9,i=>rect(-44+i*2.700,3,1.200,11,'#747474'))}${path('M-4 14l4-5 4 5z','#747474')}`))}
 ${part('door',`${part('face',`${rect(0,0,112,27,'#cdccc9')}${rect(0,0,112,1.200,'#e6e5e2')}${rect(0,25.500,112,1.500,'#a19f9d')}<rect x="7" y="5" width="60" height="14" rx="1" fill="none" stroke="#b5b3b0" stroke-width=".7"/><text x="10" y="12" font-size="6.600" font-weight="800" fill="#d8302a" ${F}>Nintendo</text><text x="10" y="17" font-size="3.700" font-weight="700" fill="#d8302a" ${F} textLength="53">ENTERTAINMENT SYSTEM</text>`)}${`<path data-p="under" d="M0 0h112v27H0z" fill="#a5a3a0"/>`}`)}`,
 pose(p,t){const a=Math.PI*(q(t,.05,.5,out)*.7-q(t,2.45,2.82,inn)*.7),k=Math.cos(a-.12)/Math.cos(.12);at(p.door,`translate(28 64.500) scale(1 ${k})`);op(p.face,k>0?1:0);op(p.under,k>0?0:1);
  const up=q(t,.5,.8,out),s=q(t,1.150,1.700),dn=q(t,1.900,2.080,out);at(p.cart,`translate(84 ${mix(mix(200,136,up),69,s)+dn*6}) scale(${mix(1.180,1,s)})`);op(p.cart,q(t,.5,.58));at(p.power,`translate(0 ${bump(t,2.950,3.200)*1.300})`);op(p.led,q(t,3.080,3.250))}}}
{const D=DK(77,97,34,106);
N.n64={tf:'translate(7.2 11) scale(.94)',crop:[14,34,212,108],d:2.6,colors:[['Charcoal','#424347','#2b2c2f',1],['Jungle Green','#0c7336','#084a24',.88],['Grape Purple','#6a3fb0','#472a7c',.8],['Ice Blue','#45b0dc','#2a7fa6',.76],['Fire Orange','#ee7424','#b5500f',.82],['Watermelon Red','#d83048','#98202f',.8],['Smoke','#45484d','#2e3034',.84],['Gold','#c9a24a','#96752b',1]],draw:u=>{
 const top='M44 40q3-6 11-6h130q8 0 11 6l20 53q4 12-9 13-20 1-33-8-14-9-54-9t-54 9q-13 9-33 8-13-1-9-13z';
 const front='M33 100q20 6 33-2 14-9 54-9t54 9q13 8 33 2l-9 26q-78 7-156 0z';
 const foot=(x)=>`<g transform="translate(${x} 0)">${path('M-19 107q0-10 19-10t19 10l-1 24q-1 7-18 7t-18-7z','#c3cfc4')}${path('M-19 107q0-10 19-10t19 10l-1 24q-1 7-18 7t-18-7z','var(--c1)','style="opacity:var(--see)"')}${path('M-18.600 112q3 6 18.600 6t18.600-6l-.7 19q-1 7-17.900 7t-17.900-7z','#000','opacity=".2"')}${path('M-18.200 129q3 5 18.200 5t18.200-5l-.2 3q-1 7-18 7t-18-7z','#0c0d0e','opacity=".8"')}${line('M-18.500 119q4 5.500 18.500 5.500t18.500-5.500','#000',.8,'opacity=".45"')}${path('M-17 106q2-7 17-7 13 0 16 5-6-3-16-3-12 0-17 5z','#fff','opacity=".2"')}</g>`;
 const pill=(x,y,s)=>`${rect(x-6.500,y-9,13,18,'#000',6.500,'opacity=".28"')}${line(`M${x-6} ${y+3}a6.300 6.300 0 0 0 12 0`,'#fff',.7,'opacity=".22"')}${s}`;
 return `${shade(120,136,100,5)}${part('all',`
 ${path(front,'#c3cfc4')}${path(front,'var(--c1)','style="opacity:var(--see)"')}${path(front,'#000','opacity=".22"')}${path('M39 117q81 7 162 0l-3 9q-78 7-156 0z','#000','opacity=".25"')}${line('M39 117q81 7 162 0','#000',.8,'opacity=".5"')}
 ${foot(37)}${foot(203)}
 ${path(top,'#c3cfc4')}${clip(u+'b',top,`${D.q(-.75,.05,.75,.34,'#8fa392')}${D.slats(-.7,.7,.05,.3,16,'#5f7363',.8)}${D.q(-.85,.42,-.3,.9,'#6d8871')}${D.q(.3,.42,.85,.9,'#5e7862')}${D.q(-.5,.5,-.34,.7,'#a9b6ac')}${D.q(.42,.5,.7,.62,'#c6cfc8')}${many(4,i=>dot([50,190,34,206][i],[44,44,96,96][i],2.200,'#e9efe9'))}`)}
 ${path(top,'var(--c1)','style="opacity:var(--see)"')}
 ${line('M24 93q-3 10 9 11 19 1 32-7 14-9 55-9t55 9q13 8 32 7 12-1 9-11','#fff',1.300,'opacity=".26"')}${path('M44 40q3-6 11-6h130q8 0 11 6-3-3.500-10-3.500H54q-7 0-10 3.500z','#fff','opacity=".26"')}
 ${path('M54 34h132q-1 12-8 27-3 6-10 6.500-48 2-96 0-7-.5-10-6.500-7-15-8-27z','#000','opacity=".2"')}${line('M54 35q1 11 8 26 3 6 10 6.500 48 2 96 0 7-.5 10-6.500 7-15 8-26','#fff',.8,'opacity=".2"')}
 <rect x="108" y="36.500" width="24" height="5" rx="2.500" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".7"/>${txt(120,40.500,3.900,'#000','Nintendo','opacity=".5"')}
 ${path('M72 45h96q2 0 2 2l2.500 9q.5 2-2 2h-101q-2.500 0-2-2l2.500-9q0-2 2-2z','#0d0e0f','opacity=".85"')}${path('M75 47.500h90l1.800 7H73.200z','#a7aaad')}${path('M75 47.500h90l.5 2H74.500z','#d4d6d8')}${line('M97 47.500l-.6 7M143 47.500l.6 7','#6d7073',.7)}
 ${many(19,i=>path(`M${75.500+i*4.800} 60.500h2.300l-1.400 4.300h-2.300z`,'#08090a','opacity=".8"'))}
 ${path('M100 71h40q3 0 3.500 2.500l2 8q.3 2-2 1.900-23.500-1.800-47 0-2.300.1-2-1.900l2-8q.5-2.500 3.500-2.500z','#000','opacity=".14"')}${line('M100 71h40q3 0 3.500 2.500l2 8q.3 2-2 1.900-23.500-1.800-47 0-2.300.1-2-1.900l2-8q.5-2.500 3.500-2.500z','#000',.9,'opacity=".6"')}${rect(114.500,71,11,3,'#08090a',1.200,'opacity=".8"')}${many(4,i=>path(`M${112.500+i*5} 77.500l1 1.700h-2z`,'#000','opacity=".45"'))}
 ${pill(57,80,part('switch',rect(52.500,79,9,8.500,'var(--c2)',4.200)+rect(52.500,79,9,1.500,'#fff',.7,'opacity=".25"')+line('M54.500 82.500h5M54.500 84.500h5','#000',.7,'opacity=".5"')))}${pill(183,80,rect(178,73.500,10,13,'var(--c2)',4.800)+rect(179.500,74.300,7,1.200,'#fff',.6,'opacity=".25"')+txt(183,81.500,2.600,'#fff','RESET','opacity=".45"'))}
 ${path('M99.500 94q20.500-3 41 0 2.500.4 2.200 3l-1.700 12q-.4 2.500-3 2.700-18 1.500-36 0-2.600-.2-3-2.700l-1.700-12q-.3-2.600 2.200-3z','#0b0b0d')}${line('M99.500 94q20.500-3 41 0','#fff',.6,'opacity=".25"')}${txt(119,100.300,5,'#f2f3f4','NINTENDO<tspan font-size="3.200" dy="-1.600">64</tspan>','textLength="36" lengthAdjust="spacingAndGlyphs"')}
 <g transform="translate(120 106.200) scale(.62)">${path('M-6-5.500l2.800 1.200v10L-6 4.500z','#1f8f45')}${path('M-3.200-4.300L0 1.500v5l-3.200-5.500z','#f0b929')}${path('M0-4l2.200-.8v10.500L0 6.500z','#2458c5')}${path('M-2.200-4.800L0-4V6.500l-2.200-.8z','#1b7d3a')}${path('M2.200-4.500L4 .5v4.500L2.200 1z','#d9332f')}${path('M3.600-4.500L6-5.500v10L3.600 5.700z','#2f6be0')}${path('M-6-5.500l2.200-1 2.600 1.100-2 1.100zM6-5.500l-2.200-1-2.600 1.100 2.400 1z','#e8473d')}</g>
 ${[[67.500,109],[86.500,107],[153.500,107],[172.500,109]].map(([x,y],n)=>dot(x,y+.8,8.600,'#000','opacity=".4"')+dot(x,y,8.300,'#c9cbcd')+dot(x,y,8.300,'none','stroke="#fff" stroke-opacity=".5" stroke-width=".6"')+dot(x,y-.3,6,'#8b8e91')+path(`M${x-4.800} ${y+2.400}a5.400 5.400 0 1 1 9.600 0z`,'#2b2c2f')+many(3,i=>dot(x-2.700+i*2.700,y-.6,.95,'#cfd1d3'))+many(n+1,i=>dot(x-n*.7+i*1.400,y+6.900,.42,'#55585c'))).join('')}
 ${path('M115 116.300q5 .4 10 0l-.6 2.200q-4.400.3-8.800 0z','#3a1010')}${glow('led',120,117.300,1.500,'#ff3a30')}`)}
 ${clip(u+'c','M0-90h240V56.500H0z',part('cart',`${path('M-38-54Q0-61 38-54q6 1.500 6 8V0h-88v-46q0-6.500 6-8z','#8b8d91')}${path('M-38-54Q0-61 38-54q3 .8 4.500 3-42-7-85 0 1.500-2.200 4.500-3z','#a9abaf')}${rect(-30,-50,60,37,'#6d6f74',4)}${rect(-28,-48,56,33,'#17181c',2.500)}${path('M-28-30L-6-42 8-28l20-10v20.500a2.500 2.500 0 0 1-2.500 2.500h-51a2.500 2.500 0 0 1-2.500-2.500z','#b5392b')}<text data-game y="-20" font-size="6.200" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>${rect(-30,-3,60,3,'#d6b25e')}`))}`},
 pose(p,t){const s=q(t,.1,.6,out),d=q(t,.85,1.15,inn),ps=q(t,1.35,1.5,out);at(p.cart,`translate(120 ${mix(-30,40,s)+d*21+ps*8})`);op(p.cart,q(t,.05,.15));
  at(p.all,`translate(0 ${bump(t,1.35,1.6)*.7})`);at(p.switch,`translate(0 ${-q(t,1.85,2,out)*6})`);op(p.led,q(t,2.05,2.25))}}}

{const body='M85 8h70q4 0 4 4v124q0 3-3 3.800-36 5-72 0-3-.8-3-3.800V12q0-4 4-4z';
N.gbc={tf:'translate(16.8 20) scale(.86)',crop:[68,16,104,134],d:2.4,colors:[['Black','#36373b','#222327',1],['Pokémon Yellow','#eeb544','#c98f22',1,'#2b3f9e','#d8382c','#2f8f4a'],['Yellow','#f8cf1f','#d3a30f',1],['Berry','#cf2a5c','#9d1b43',1],['Grape','#5f3f9c','#442c74',1],['Kiwi','#8cc63f','#699a24',1],['Teal','#0f97a8','#0a7280',1],['Atomic Purple','#a596cf','#7768a8',.74]],draw:u=>`${shade(120,144,42,4)}
 ${part('cart',`${path('M-25 0h50q2 0 2 2v50h-54V2q0-2 2-2z','#a9abb0')}${path('M-25 0h50q2 0 2 2v1h-54V2q0-2 2-2z','#fff','opacity=".35"')}${many(3,i=>rect(-25,3+i*1.800,8,.9,'#7d8086')+rect(17,3+i*1.800,8,.9,'#7d8086'))}${rect(-19,11,38,32,'#e0b32c',2)}${path('M-19 30h38v11q0 2-2 2h-34q-2 0-2-2z','#c8432f')}<text data-game y="22" font-size="4.300" font-weight="800" text-anchor="middle" fill="#2a2005" ${F}></text>`)}
 ${part('switch',rect(158,33,3.200,10,'#1c1c20',1))}${rect(79.700,33,2,11,'#1c1c20',.8,'opacity=".6"')}
 ${path(body,'#c9ccd4')}${clip(u+'b',body,`${rect(84,78,72,60,'#d9dbe2')}${rect(86,112,17,22,'#5d8f78',1)}${many(12,i=>dot(89+i%4*3.600,115+(i/4|0)*6,1,'#26352e'))}${rect(104,128,1.300,14,'#8d8fa0')}${rect(122,130,1.300,12,'#8d8fa0')}${dot(146.300,128,10.500,'#4a4b55')}${rect(100,6,40,6,'#b98d86')}${[[88,110],[107,107],[128,110],[152,110]].map(([x,y])=>dot(x,y,1.600,'#7a7c90')).join('')}`)}
 ${path(body,'var(--c1)','style="opacity:var(--see)"')}
 ${path('M81 118q39 9 78 0v18q0 3-3 3.800-36 5-72 0-3-.8-3-3.800z','#000','opacity=".08"')}${path('M81 12q0-4 4-4h70q4 0 4 4v124q0 3-3 3.800l-1.500.2q2.700-1 2.700-4V13.500q0-3.500-3.500-3.500H86.300q-3.500 0-3.500 3.500V136q0 3 2.700 4L84 139.800q-3-.8-3-3.800z','#000','opacity=".2"')}${path('M85 8h70q4 0 4 4v1q-1-3.500-4.500-3.500h-69Q82 9.500 81 13v-1q0-4 4-4z','#fff','opacity=".4"')}${txt(99,12.300,2.700,'#000','▲ COMM.','opacity=".28"')}
 ${path('M87.500 13.500h65q2.300 0 2.300 2.300v55.700q0 2.200-2.300 2.600-32.500 4-65 0-2.300-.4-2.300-2.600V15.800q0-2.300 2.300-2.300z','#000','opacity=".35" stroke="#000" stroke-opacity=".25" stroke-width="1.200"')}${path('M88 14h64q2 0 2 2v55.200q0 1.800-2 2.100-32 3.900-64 0-2-.3-2-2.100V16q0-2 2-2z','#1b1c20')}${path('M88 14h64q2 0 2 2v20L112 75q-13 0-24-1.700-2-.3-2-2.100V16q0-2 2-2z','#fff','opacity=".04"')}
 ${rect(97.500,21.500,45,40.500,'#0b0b0d')}<clipPath id="${u}c"><rect x="97" y="21" width="46" height="42"/></clipPath><g transform="translate(98.300 22.300) scale(.945 .92) translate(-97 -21)" clip-path="url(#${u}c)">${rect(97,21,46,42,'#8c948b')}<rect data-p="white" x="97" y="21" width="46" height="42" fill="#f8faf2" opacity="0"/>
  <g data-p="logo" opacity="0"><text x="120" y="41" font-size="7.600" font-weight="900" font-style="italic" text-anchor="middle" ${F} textLength="36" lengthAdjust="spacingAndGlyphs">${[...'GAME BOY'].map((c,i)=>`<tspan fill="${['#d8322c','#e8782a','#e0a81a','#4fa53a','','#2a8fd0','#3f55c0','#8a3fb0'][i]}">${c}</tspan>`).join('')}</text>${txt(120,56,4.800,'#23242a','Nintendo')}</g></g>
 ${dot(88.800,33,1.200,'#5b1a1a')}${glow('led',88.800,33,1.150,'#ff3a30')}${[91.200,93,94.800].map(x=>line(`M${x} 31.800q1 1.200 0 2.400`,'#9aa3ad',.6)).join('')}${txt(91.300,38,2.500,'#9aa3ad','POWER')}
 <text x="99.800" y="70.300" font-size="5.500" font-weight="800" fill="#aeb8c0" ${F} font-style="italic" textLength="22.500" lengthAdjust="spacingAndGlyphs">GAME BOY</text>${[...'COLOR'].map((c,i)=>`<text x="${126+i*3.700}" y="${70.300+(i%2?.2:-.1)}" font-size="${i%2&&i<4?5.300:5.900}" font-weight="900" text-anchor="middle" fill="${['#d6337a','#7a5cd0','#7cc142','#f0c22e','#3f9fe0'][i]}" style="font-family:Arial Rounded MT Bold,Nunito,Helvetica,sans-serif">${c}</text>`).join('')}
 <rect x="108.700" y="81" width="22.600" height="5.600" rx="2.800" fill="none" stroke="#000" stroke-opacity=".32" stroke-width=".7"/><path d="M111 87.200h18" stroke="#fff" stroke-opacity=".25" stroke-width=".5"/>${txt(120,85.300,4.200,'#000','Nintendo','opacity=".34"')}
 ${pad(96.800,98.500,10.600,'#000').replace('/>',' opacity=".45"/>')}${part('dpad',`<g style="fill:var(--k1,#222327)">${pad(96.800,98.200,9.700,'').replace('fill=""','')}</g>${dot(96.800,98.200,2.200,'#000','opacity=".25"')}${[0,90,180,270].map(a=>`<path d="M96.800 90.700l1.600 2.600h-3.200z" fill="#000" opacity=".25" transform="rotate(${a} 96.800 98.200)"/>`).join('')}${path('M93.500 88.500h6.600v.8h-6.600zM87.100 94.900h6.400v.8h-6.400zM100.100 94.900h6.400v.8h-6.400z','#fff','opacity=".22"')}`)}
 ${[['b',134,100.700,'B','--k3'],['a',148.400,95.700,'A','--k2']].map(([n,x,y,l,k])=>dot(x,y+.3,5.700,'#000','opacity=".45"')+part(n,`<circle cx="${x}" cy="${y}" r="4.900" style="fill:var(${k},#26272b)"/>${path(`M${x-4} ${y-2}a4.500 4.500 0 0 1 8 0 5.500 5.500 0 0 0-8 0z`,'#fff','opacity=".3"')}${txt(x,y+1.700,4.600,'#000',l,'opacity=".4"')}`)).join('')}
 ${[114.200,126].map(x=>rect(x-4,119,8,4.200,'#000',2.100,'opacity=".22"')+rect(x-3.300,119.700,6.600,2.700,'#1d1e22',1.350)+rect(x-2.400,120,4.800,.7,'#fff',.35,'opacity=".25"')).join('')}${txt(113.800,127.200,2.700,'#000','SELECT','opacity=".3"')}${txt(126.300,127.200,2.700,'#000','START','opacity=".3"')}
 <g transform="translate(146.300 128) rotate(-14)">${many(42,i=>{const r=i/6|0,c=i%6;return dot(-6.600+c*2.500+(r%2)*1.250,-7.200+r*2.400,.72,'#000',`opacity="${(r+c)%2?.75:.4}"`)})}</g>
 <g data-p="poke"><text x="120" y="114.800" font-size="7.600" font-weight="900" text-anchor="middle" fill="#f6c945" stroke="#24377f" stroke-width="1.600" paint-order="stroke" ${F} textLength="27" lengthAdjust="spacingAndGlyphs">Pokémon</text></g>`,
 tint:(p,i)=>op(p.poke,i===1?1:0),
 pose(p,t){const s=q(t,.1,.65,out),d=q(t,.75,1.1,inn);at(p.cart,`translate(120 ${mix(mix(-60,-34,s),4,d)})`);op(p.cart,q(t,.05,.2));at(p.switch,`translate(0 ${-q(t,1.25,1.4,out)*5})`);
  op(p.led,q(t,1.4,1.5));op(p.white,q(t,1.45,1.65));op(p.logo,q(t,1.7,2.15))}}}

N.wii={crop:[44,2,150,146],d:2.8,colors:[['Black','#1b1c1f','#101113',1,'#33353b'],['White','#f3f4f5','#fbfbfc',1,'#c9ccd1'],['Red','#c81f2a','#b01822',1,'#7c1118']],
 draw:u=>`${shade(124,142,66,5)}${path('M68 116l92-10 26 8v16l-30 8-88 4z','#6f7277')}${path('M66 117l40 4v24l-38-4q-2 0-2-2z','#a9acb1')}${path('M106 121l80-9v17l-80 16z','#85888e')}${path('M66 117l94-10 26 5-80 9z','#c3c6ca')}
 ${path('M104 7l64 8v96l-64 11z','var(--c2)')}${path('M104 7l64 8v30q-40 6-64 34z','#fff','opacity=".07"')}${path('M104 7l64 8v1.300L104 8.300z','#fff','opacity=".45"')}
 ${path('M70 10l34-3v115l-32-3q-2 0-2-2z','var(--c1)')}${path('M70 10l34-3v1.300l-34 3z','#fff','opacity=".5"')}${line('M104 7v115','#fff',.8,'opacity=".25"')}
 ${rect(73,17,9,5,'var(--k1)',1)}${rect(73,27,9,4,'var(--k1)',1)}<rect x="72.500" y="40" width="10" height="41" rx="1" fill="none" stroke="var(--k1)" stroke-width="1"/>${rect(73,99,9,5,'var(--k1)',1)}${txt(77.500,25.500,2.600,'#8d9097','POWER')}${txt(77.500,34,2.600,'#8d9097','RESET')}${txt(77.500,97.500,2.600,'#8d9097','EJECT')}
 ${dot(75.500,19.500,1.100,'#5b1a1a')}${glow('led',75.500,19.500,1.100,'#46e06a')}
 <g data-p="halo" opacity="0" stroke="#3fc0ff" stroke-linecap="round" fill="none"><path d="M93.500 22v78" stroke-width="15" opacity=".16"/><path d="M93.500 22v78" stroke-width="9" opacity=".3"/><path d="M93.500 22v78" stroke-width="5.500" opacity=".9"/></g>${line('M93.500 20v82','#050506',3.600)}
 ${clip(u+'c','M-90-20h183.500v190H-90z',part('disc',`<g transform="matrix(.5 .07 0 1 0 0)">${flat(35,1,['#8fd6f7','#f7b7d0'])}</g>`))}${txt(81,114,8.500,'#9a9da4','Wii','letter-spacing="-.5" style="font-family:Arial Rounded MT Bold,Nunito,Helvetica,sans-serif"')}`,
 pose(p,t){op(p.led,q(t,.1,.2));const s=q(t,.2,.8,out),d=q(t,1,1.35,inn)*.35+q(t,1.35,1.9,out)*.65;at(p.disc,`translate(${mix(mix(0,46,s),118,d)} ${mix(mix(50,58,s),63,d)})`);op(p.disc,q(t,.15,.3)*(d<1?1:0));at(p.spin,`rotate(${t*70})`);op(p.halo,q(t,1.7,2.6)*.7)}};

N.gamecube={tf:'translate(0 12)',crop:[48,34,138,120],d:3.6,colors:[['Indigo','#4a3f92','#372e72',1,'#5a4fa6'],['Black','#26262b','#17171a',1,'#34343b'],['Platinum','#b4b8c0','#8f949e',1,'#c8ccd3'],['Spice Orange','#e8791f','#b85a10',1,'#f2933f']],draw:u=>{const D=DK(44,52,32,74);return `${shade(120,131,60)}${line('M88 34q0-10 10-10h44q10 0 10 10','#26262b',5)}${D.q(-1,0,1,1,'var(--k1)',3)}${path('M66.500 74h107v50q0 6-6 6H72.500q-6 0-6-6z','var(--c1)')}${rect(66.500,74,107,1.300,'#fff',0,'opacity=".25"')}
 ${D.e(0,.5,.68,.46,'#15131f')}${D.e(0,.52,.62,.41,'#2c2a35')}${D.e(0,.52,.1,.07,'#b9bdc6')}
 ${part('lidback','<ellipse cy="19" rx="33" ry="19" fill="var(--c2)"/><ellipse cy="19" rx="27" ry="15" fill="var(--c1)"/>')}${part('disc',flat(24,.6,['#9b8fe6','#f2a24e']))}
 ${part('lid','<ellipse cy="19.500" rx="33.500" ry="19.500" fill="var(--c2)"/><ellipse cy="18.700" rx="33" ry="19" fill="var(--k1)"/><ellipse cy="18.700" rx="22" ry="12.500" fill="#17161c"/><text y="19" font-size="4" font-weight="800" text-anchor="middle" fill="#c9ccd3" '+F+'>GAMECUBE</text><text y="15" font-size="2.600" font-weight="600" text-anchor="middle" fill="#c9ccd3" letter-spacing="1" '+F+'>NINTENDO</text>')}
 ${part('btn',D.e(-.8,.86,.08,.07,'#e4e6ea'))}${D.e(.8,.86,.08,.07,'var(--c1)')}${D.e(.8,.14,.08,.07,'var(--c1)')}${D.e(0,.95,.03,.025,'#5b3414')}
 ${path('M78 84h84l-3 36q0 3-3 3H84q-3 0-3-3z','#c3c6cd')}${path('M78 84h84l-.2 2H78.200z','#e6e8ec')}${[89,110,130,151].map(x=>dot(x,95.500,6,'#9a9ea7')+dot(x,95.500,4.700,'#17161c')+path(`M${x-3} 97.500h6v1.500h-6z`,'#55585f')).join('')}${[84,122].map(x=>rect(x,107,34,10,'#b0b4bc',1.500)+rect(x+2,109.500,30,2,'#6b6f78',1)).join('')}${glow('led',120,72.500,1.600,'#ff9a2e')}`},
 pose(p,t){const k=lidPose(p,t,120,34.500,-1.250);discIn(p,t,120,-22,53,k);at(p.btn,`translate(0 ${bump(t,2.4,2.6)*.9})`);op(p.led,q(t,2.5,2.65))}};

return N})());

// ---------- Nintendo ----------
Object.assign(DRAWINGS,(()=>{
const N={};
const dots=(x,y,nx,ny,g,r,c)=>many(nx*ny,i=>dot(x+i%nx*g,y+(i/nx|0)*g,r,c));
const face4=(x,y,d,r,c,l=[],lc='#fff')=>[[0,-1],[1,0],[0,1],[-1,0]].map(([a,b],i)=>dot(x+a*d,y+b*d,r,Array.isArray(c)?c[i]:c)+(l[i]?txt(x+a*d,y+b*d+r*.42,r*1.200,Array.isArray(lc)?lc[i]:lc,l[i]):'')).join('');

N.switch={crop:[14,24,212,104],d:2.6,colors:[['Neon Blue and Red','#1fb4e0','#f4544a',1],['Gray','#6f7278','#6f7278',1],['Neon Purple and Orange','#a35be0','#f49a2a',1],['OLED White','#f1f1f2','#f1f1f2',1]],draw:u=>`${shade(120,126,96)}
 ${rect(50,33,140,88,'#2a2b2f',3)}${rect(50,33,140,1.200,'#55575e',.6)}${rect(57,41,126,71,'#0a0b0d',2)}${screen(60,44,120,65,'home')}
 
 ${part('left',`${path('M50 33H35q-17 0-17 17v54q0 17 17 17h15z','var(--c1)')}${path('M50 33H35q-17 0-17 17v2q0-17 17-17h15z','#fff','opacity=".35"')}${dot(34,57,9,'#1b1c20')}${dot(34,57,6.500,'#3a3b42')}${face4(34,83,6.600,3.500,'#1b1c20',['▲','▶','▼','◀'].map(()=>''))}${rect(38,40,7,2,'#1b1c20',.5)}${rect(38,101,6,6,'#1b1c20',1)}`)}
 ${part('right',`${path('M190 33h15q17 0 17 17v54q0 17-17 17h-15z','var(--c2)')}${path('M190 33h15q17 0 17 17v2q0-17-17-17h-15z','#fff','opacity=".35"')}${face4(206,57,6.600,3.500,'#1b1c20',['X','A','B','Y'])}${dot(206,83,9,'#1b1c20')}${dot(206,83,6.500,'#3a3b42')}${path('M195.500 40h2.500v-2.500h2V40h2.500v2H200v2.500h-2V42h-2.500z','#1b1c20')}${dot(199,104,3.500,'#1b1c20')}${dot(199,104,2.300,'#4a4b52')}`)}`,
 pose(p,t){const a=q(t,.1,.6)-q(t,.9,1.3,inn);at(p.left,`translate(0 ${-22*a})`);at(p.right,`translate(0 ${-22*a})`);lights(p,t,1.65)}};

{const D=deck(74,94,38,84);
N.snes={tf:'translate(12 18) scale(.9)',crop:[28,30,184,107],d:3,draw:u=>`${shade(120,125,96)}${part('all',`${D.q(-1,0,1,1,'#c9c7cd',2)}${path('M25 84h190v34q0 4-4 4H29q-4 0-4-4z','#bdbbc2')}${rect(25,84,190,1.200,'#e2e0e6')}
 ${path('M66 34h108l6 32v18H60V66z','#d3d1d7')}${path('M60 66h120v14H60z','#c2c0c7')}${path('M66 34h108l.4 2H65.600z','#ebeaee')}${path('M74 39h92l2 9H72z','#a9a7af')}${path('M76 41h88l1 5H75z','#29282d')}
 ${D.q(-.36,.72,.36,1,'#8f8d96')}${part('switch',D.q(-.58,.64,-.16,.86,'#6a4fb8',1.500)+D.q(-.58,.64,-.16,.7,'#8a72d0',1)+D.t(-.37,.8,3.600,'#cfc4f0','POWER'))}${D.q(.16,.64,.58,.86,'#6a4fb8',1.500)}${D.q(.16,.64,.58,.7,'#8a72d0',1)}${D.q(-.12,.68,.12,.98,'#a9a7af',1.500)}${D.t(.37,.8,3.600,'#cfc4f0','RESET')}${D.t(0,.88,3.600,'#6b6973','EJECT')}
 ${path('M25 104h190v14q0 4-4 4H29q-4 0-4-4z','#aeacb4')}${[86,128].map(x=>rect(x,92,30,14,'#8b8992',5)+rect(x+2,94,26,10,'#2a292e',4)+many(7,i=>dot(x+6+i*3,99,1,'#c9c7cd'))).join('')}${txt(52,101,4.200,'#7a7882','SUPER NINTENDO')}${txt(52,105,2.600,'#7a7882','ENTERTAINMENT SYSTEM')}${dot(176,98,1.700,'#5b1a1a')}${glow('led',176,98,1.700,'#ff3a30')}`)}
 ${clip(u+'c','M0-80h240V45H0z',part('cart',`${path('M-31-50h62v5h15a3 3 0 0 1 3 3V0h-98v-42a3 3 0 0 1 3-3h15z','#b4b2b9')}${path('M-49-36h13V-4h-13zM36-36h13V-4H36z','#a09ea6')}${many(5,i=>line(`M-47 ${-32+i*6}h9M38 ${-32+i*6}h9`,'#86848d',2))}${rect(-31,-46,62,34,'#6a4fb8',3)}${rect(-29,-44,58,30,'#2a63c9',2)}${path('M-29-24q14-8 29 0t29 0v8a2 2 0 0 1-2 2h-54a2 2 0 0 1-2-2z','#4fae4f')}<text data-game y="-29" font-size="5.700" font-weight="800" text-anchor="middle" fill="#ffd84a" ${F}></text>`))}`,
 pose(p,t){drop(p,t,120,-20,30,58);at(p.all,`translate(0 ${thud(t)})`);at(p.switch,`translate(0 ${-q(t,1.900,2.050,out)*5})`);op(p.led,q(t,2.100,2.250))}}}

{const s='M50 34h140q9 0 11 8l12 48v22q0 8-8 8H35q-8 0-8-8V90l12-48q2-8 11-8z',D=deck(76,92,36,90);
N.superFamicom={tf:'translate(12 18) scale(.9)',crop:[28,30,184,107],d:3,draw:u=>`${shade(120,124,94)}${part('all',`${path(s,'#d0d1d2')}${path('M27 90h186v22q0 8-8 8H35q-8 0-8-8z','#bfc0c2')}${rect(27,90,186,1.200,'#e8e9ea')}${path('M66 38h108q8 0 10 8l6 28q1 8-8 8H58q-9 0-8-8l6-28q2-8 10-8z','#a3a5a9')}
 ${path('M76 44h88l2 10H74z','#8b8d92')}${path('M78 46h84l1 6H77z','#26272b')}${D.q(-.13,.5,.13,.76,'#8b8d92',2)}${D.t(0,.67,4,'#5f6166','EJECT')}${part('switch',D.q(-.6,.48,-.34,.72,'#8b8d92',2)+D.q(-.58,.5,-.36,.56,'#c2c4c8')+D.t(-.47,.68,3.600,'#5f6166','POWER'))}${D.q(.34,.48,.6,.72,'#8b8d92',2)}${D.q(.36,.5,.58,.56,'#c2c4c8')}${D.t(.47,.68,3.600,'#5f6166','RESET')}
 <g transform="translate(166 81) scale(.8 .55)">${dot(0,-5,4.500,'#e2b01f')}${dot(6,0,4.500,'#d83a3a')}${dot(-6,0,4.500,'#2f9e55')}${dot(0,5,4.500,'#2f63c9')}</g>
 ${many(24,i=>rect(36+i*7.200,95,3,14,'#8f9196',1))}${rect(84,100,72,17,'#a3a5a9',2)}${[90,122].map(x=>rect(x,103,28,11,'#7d7f85',4)+rect(x+2,105,24,7,'#26272b',3)+many(7,i=>dot(x+5+i*3,108.500,.9,'#d0d1d2'))).join('')}${rect(164,112,8,2.500,'#5b1a1a',1)}${glow('led',168,113.200,1.700,'#ff3a30')}`)}
 ${clip(u+'c','M0-80h240V51H0z',part('cart',`${path('M-32-52h64q13 0 13 14V0h-90v-38q0-14 13-14z','#b3b5b9')}${path('M-32-52h64q13 0 13 14v1q0-13-13-13h-64q-13 0-13 13v-1q0-14 13-14z','#dcdde0')}${rect(-33,-46,66,33,'#8b8d92',5)}${rect(-31,-44,62,29,'#d8402f',4)}${path('M-31-24q15-9 31-1t31-2v8a4 4 0 0 1-4 4h-54a4 4 0 0 1-4-4z','#f2c230')}<text data-game y="-31" font-size="5.200" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>`))}`,
 pose:(p,t)=>N.snes.pose(p,t)}}

{const D=deck(72,86,32,84);
N.famicom={crop:[14,12,212,120],d:2.4,draw:u=>`${shade(120,125,100)}${part('all',`
 ${path('M34 58h172v56q0 8-8 8H42q-8 0-8-8z','#a3222a')}${D.q(-1,0,1,1,'#ece7dc',3)}${path('M33 84h174v26q0 4-4 4H37q-4 0-4-4z','#e2dccf')}${rect(33,84,174,1.200,'#faf7f0')}${many(14,i=>D.q(-.42+i*.062,.02,-.39+i*.062,.16,'#cfc8b8'))}
 ${D.q(-.62,.2,.62,.52,'#a3222a',1)}${path('M82 44h76l2 10H80z','#1b1210')}
 ${D.q(-.62,.66,-.4,.8,'#a3222a',1.500)}${D.q(.4,.66,.62,.8,'#a3222a',1.500)}${D.t(-.51,.62,3.300,'#8d2a2a','POWER')}${D.t(.51,.62,3.300,'#8d2a2a','RESET')}${part('eject',D.q(-.2,.64,.2,.9,'#b92730',2)+D.q(-.12,.6,.12,.7,'#d8434a',2))}
 ${rect(46,91,148,13,'#a3222a',1)}${txt(98,100,8,'#f0e6d2','FAMILY COMPUTER','textLength="86"')}${txt(174,100,4,'#f0e6d2','Nintendo')}${rect(106,110,28,8,'#c23a40',1.500)}
 ${part('flap',`${path('M-45-22h90l4 22h-98z','#b92730')}${path('M-45-22h90l.4 2h-90.800z','#d8434a')}`)}${part('flapback',path('M-45-22h90l4 22h-98z','#8d1d24'))}
 ${[['cl',14,1],['cr',204,-1]].map(([k,x,d])=>part(k,`${rect(x,48,22,64,'#a3222a',3)}${rect(x+3,52,16,56,'#c9a86a',1.500)}<g transform="translate(${x+11} 66)">${pad(0,0,6.500,'#17181b')}</g>${rect(x+7,77,3,6,'#17181b',1)}${rect(x+12,77,3,6,'#17181b',1)}${dot(x+11,91,3.600,'#17181b')}${dot(x+11,100.500,3.600,'#17181b')}`)).join('')}`)}
 ${clip(u+'c','M0-90h240V52H0z',part('cart',`${path('M-37-40h74q3 0 3 3V0h-80v-37q0-3 3-3z','#e8a01f')}${path('M-37-40h74q3 0 3 3v1h-80v-1q0-3 3-3z','#f7c25a')}${rect(-33,-34,66,24,'#c2342f',1.500)}${path('M-33-20q16-7 33-1t33-3v12.500a1.500 1.500 0 0 1-1.500 1.500h-63a1.500 1.500 0 0 1-1.500-1.500z','#3f8fd6')}<text data-game y="-23.500" font-size="6.500" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>${rect(-26,-7,52,2,'#b97d10')}`))}`,
 pose(p,t){const f=q(t,.05,.45),k=mix(1,-.9,f);at(p.flap,`translate(120 ${mix(56,42,f)}) scale(1 ${k>0?k:0})`);op(p.flap,k>0?1:0);at(p.flapback,`translate(120 42) scale(1 ${k<0?-k:0})`);op(p.flapback,k<0?1:0);
  const T=t-.35;at(p.cart,`translate(120 ${mix(mix(-20,28,q(T,.05,.5,out)),58,q(T,.95,1.25,inn))+4*q(T,1.4,1.55,out)})`);op(p.cart,q(T,.05,.15));at(p.all,`translate(0 ${thud(T)})`)}}}

{const body='M42 57.500h112q22 0 26 24 2 14 2 30 0 14-5 22-8 13-26 13H45q-18 0-26-13-5-8-5-22 0-16 2-30 4-24 26-24z';
const logo=(x,y,k,hole)=>`<g transform="translate(${x} ${y}) scale(${k})"><text x="-1" y="3.200" font-size="9" font-weight="500" text-anchor="end" fill="#9a9da4" style="font-family:Arial Rounded MT Bold,Nunito,Helvetica,sans-serif" letter-spacing="-.2">Wii</text>${rect(-.5,-4.600,6,6.200,'#9a9da4',1.600)}<path d="M1-3.200v2q0 1.500 1.500 1.500t1.500-1.500v-2" fill="none" style="stroke:${hole}" stroke-width="1.100"/></g>`;
const stick=(x,y)=>`${dot(x,y,8.600,'#000','opacity=".22"')}${path(`M${x-8} ${y+2.500}a8.300 8.300 0 0 0 16 0`,'none','stroke="#fff" stroke-opacity=".22" stroke-width=".8"')}${dot(x,y+.7,6.300,'#000','opacity=".4"')}${dot(x,y,6,'var(--k1)')}${dot(x,y-.4,4.200,'#000','opacity=".12"')}${path(`M${x-4.800} ${y-2.200}a5.300 5.300 0 0 1 9.600 0 7 7 0 0 0-9.600 0z`,'#fff','opacity=".28"')}`;
const btn=(x,y,r,l,s,c='#a9acb3')=>dot(x,y+.5,r+.4,'#000','opacity=".38"')+dot(x,y,r,'var(--k1)')+path(`M${x-r*.8} ${y-r*.35}a${r*.9} ${r*.9} 0 0 1 ${r*1.6} 0 ${r*1.2} ${r*1.2} 0 0 0-${r*1.6} 0z`,'#fff','opacity=".25"')+(l?txt(x,y+s*.36,s,c,l,'style="font-weight:600"'):'');
N.wiiu={crop:[8,2,226,148],d:1.900,colors:[['Black','#232428','#17181b',1,'#2c2d32'],['White','#f1f2f4','#e2e4e7',1,'#f6f7f8']],draw:u=>`${shade(172,56,60,3)}${shade(98,147,80,3)}
 ${part('box',`${path('M124 8h92q3 0 4 2l5.500 18H114.500l5.500-18q1-2 4-2z','var(--c1)')}${path('M124 8h92q3 0 4 2l.4 1Q219 9 216 9h-92q-3 0-4.400 2l.4-1q1-2 4-2z','#fff','opacity=".35"')}${line('M125.500 8.500l-4.500 18','#000',.6,'opacity=".4"')}${rect(186,12,16,3.400,'none',1.700,'stroke="#000" stroke-opacity=".35" stroke-width=".5"')}${txt(194,14.700,2.700,'#000','Nintendo','opacity=".4"')}${many(5,i=>path(`M${206+i*.6} ${13+i*2.200}h5l.3 1.100h-5z`,'#000','opacity=".5"'))}
 ${rect(112,25,116,30,'var(--c2)',9)}${rect(113,25.300,114,28.700,'var(--c1)',8.500,'opacity=".55"')}${path('M121 25h98q7 0 8.500 6-2.500-4.500-8.500-4.500h-98q-6 0-8.500 4.500 1.500-6 8.500-6z','#fff','opacity=".35"')}${path('M112.500 48q2 7 8.500 7h98q6.500 0 8.500-7-2 5-8.500 5h-98q-6.500 0-8.500-5z','#000','opacity=".22"')}
 ${rect(130,32,88,2.400,'#050506',1.200)}${rect(130,34.300,88,.6,'#fff',.3,'opacity=".18"')}${rect(137,39.500,68,10.500,'none',1.200,'stroke="#000" stroke-opacity=".5" stroke-width=".7"')}${path('M165 39.500h12l-1.500 1.500h-9z','#000','opacity=".4"')}${line('M138 50.600h66','#fff',.5,'opacity=".2"')}
 ${rect(117,33,7,5,'none',1.700,'stroke="#8d9097" stroke-width=".6"')}${path('M120.500 34.200l1.400 1.700h-2.800zM119.100 36.300h2.800v.6h-2.800z','#8d9097')}${dot(120.500,45.500,3.100,'none','stroke="#8d9097" stroke-width=".6"')}${line('M119.300 44.500a1.600 1.600 0 1 0 2.400 0M120.500 43.700v1.700','#8d9097',.6)}${dot(130,45.500,1.300,'#a32031')}${dot(120.500,40.500,.7,'#5b1a1a')}${glow('led',120.500,40.500,.9,'#3fb4ff')}${logo(217,48.500,.72,'var(--c2)')}`)}
 ${part('pad',`${path('M42 57.500h112q22 0 26 24 2 14 2 30 0 14-5 22-8 13-26 13H45q-18 0-26-13-5-8-5-22 0-16 2-30 4-24 26-24z','#000','opacity=".3" transform="translate(0 1.500)"')}${path(body,'var(--c1)')}${line(body,'#000',1.600,'opacity=".22"')}${path('M42 57.500h112q22 0 26 24l.5 3.500Q175 59.500 154 59.300H42Q21 59.500 15.500 85l.5-3.500q4-24 26-24z','#fff','opacity=".4"')}${path('M19 133.500q8 13 26 13h106q18 0 26-13-8 9.500-26 9.500H45q-18 0-26-9.500z','#000','opacity=".2"')}
 ${rect(74,60.600,48,5.600,'#0c0c0e',2.800)}${dot(98,63.400,1.700,'#2f3238')}${dot(98,63.400,.8,'#6b7078')}
 ${rect(50,71.700,96,57,'#000',1.200,'opacity=".28"')}${line('M51 128.700h94','#fff',.6,'opacity=".25"')}${rect(51.200,72.900,93.600,54.800,'#060607',.8)}${rect(52.500,74.200,91,52.300,'#1a1b1f')}${screen(52.500,74.200,91,52.300,'grid')}
 ${stick(28.300,75)}${stick(167.700,75)}
 ${pad(35.200,96,8.300,'#000').replace('/>',' opacity=".38"/>')}${pad(35.200,95.500,7.800,'var(--k1)')}${line('M35.200 89.500v2.600M35.200 99v2.600M29.200 95.500h2.600M38.700 95.500h2.600','#a9acb3',.6)}
 ${[[161.300,87.900,'X'],[168.700,95.100,'A'],[161.300,102.300,'B'],[153.900,95.100,'Y']].map(([x,y,l])=>btn(x,y,3.200,l,3.600)).join('')}
 ${btn(154.400,112.200,2.300)}${line('M153.400 112.200h2M154.400 111.200v2','#a9acb3',.5)}${txt(154.400,117,1.900,'#9a9da4','START')}${btn(154.400,121.200,2.300)}${line('M153.400 121.200h2','#a9acb3',.5)}${txt(154.400,126,1.900,'#9a9da4','SELECT')}
 <rect x="31.200" y="114.500" width="7" height="5.200" rx="1" fill="none" stroke="#9a9da4" stroke-width=".6"/>
 ${rect(39.200,136.200,3.600,1.500,'#000',.7)}${rect(152.700,136.200,3.600,1.500,'#000',.7)}${logo(60,137.500,.82,'var(--c1)')}
 ${dot(98,137,3.700,'#000','opacity=".2"')}${dot(98,137,3.300,'none','stroke="#9a9da4" stroke-width=".7"')}${path('M98 134.900l2.200 1.900h-.6v1.700h-3.200v-1.700h-.6z','#9a9da4')}${txt(98,143.500,1.900,'#9a9da4','HOME')}
 ${rect(131.900,134.800,4.400,4.400,'#000',1,'opacity=".3"')}${txt(134.100,137.900,2.600,'#4fb0e0','TV')}${dot(142.900,137,2.300,'#000','opacity=".3"')}${line('M142 136.200a1.300 1.300 0 1 0 1.800 0M142.900 135.500v1.400','#d2323c',.5)}${dot(125.300,137,.6,'#000','opacity=".6"')}`)}`,
 pose(p,t){op(p.led,q(t,.2,.4));lights(p,t,1)}}}

/** Both Game Boys that hold their cartridge at the back. */
N.gameBoy={tf:'translate(16.8 20) scale(.86)',crop:[70,16,100,132],d:2.5,colors:[['Gray','#c5c3c0','#a19f9b',1],['Play It Loud Red','#c8313a','#9b2029',1],['Play It Loud Yellow','#efc02f','#c3971a',1],['Play It Loud Green','#1f9a5a','#157042',1],['Play It Loud Black','#2f3034','#1b1c1f',1]],draw:u=>`${shade(120,146,44,4)}
 ${part('cart',`${rect(-25,0,50,52,'#a5a4a6',2)}${rect(-21,3,42,5,'#929194',2.500)}${txt(0,7,3.600,'#c5c3c5','Nintendo GAME BOY')}${rect(-19,11,38,30,'#e8d9c0',2)}${path('M-19 28h38v11a2 2 0 0 1-2 2h-34a2 2 0 0 1-2-2z','#2f63c9')}<text data-game y="22" font-size="5" font-weight="800" text-anchor="middle" fill="#c2342f" ${F}></text>`)}
 ${path('M84 5h72q5 0 5 5v112q0 21-21 21H84q-5 0-5-5V10q0-5 5-5z','var(--c2)')}${path('M85 6h69q5 0 5 5v109q0 20-20 20H85q-5 0-5-5V11q0-5 5-5z','var(--c1)')}${line('M80 15h79M88 6v9M151 6v9','#000',.8,'opacity=".18"')}
 ${path('M89 21h61q4 0 4 4v36q0 12-12 12H89q-4 0-4-4V25q0-4 4-4z','#6d6c78')}${line('M89 25.500h12','#9b2a5a',.9)}${line('M89 27.500h12','#3d4f9b',.9)}${line('M142 25.500h8','#9b2a5a',.9)}${line('M142 27.500h8','#3d4f9b',.9)}${txt(121.500,28,2.700,'#c5c3d0','DOT MATRIX WITH STEREO SOUND')}
 ${rect(97,31,45,38,'#8a9a2a')}<svg x="97" y="31" width="45" height="38" viewBox="0 0 45 38" overflow="hidden">${part('white',rect(0,0,45,38,'#9bbc0f'),'opacity="0"')}${part('logo',`<text x="22.500" y="21" font-size="6.200" font-weight="800" font-style="italic" text-anchor="middle" fill="#1f3d12" ${F}>Nintendo</text>`)}</svg>
 ${dot(90.500,44,1.500,'#4d1a1f')}${glow('led',90.500,44,1.400,'#ff3a30')}${txt(90.500,50,2.300,'#c5c3d0','BATTERY')}
 <text x="83.500" y="80.500" font-size="5.200" font-weight="700" fill="#2b3580" ${F}>Nintendo <tspan font-size="6.600" font-style="italic" font-weight="800">GAME BOY</tspan></text>
 ${dot(97,97,12,'#000','opacity=".08"')}${part('dpad',pad(97,97,10,'#232327'))}${rect(-17,-7,34,14,'#000',7,'opacity=".08" transform="translate(140 97) rotate(-25)"')}${part('b',dot(132.500,100.500,5.600,'#9b1f52')+dot(132,99.700,4.700,'#b52a63'))}${part('a',dot(147.500,93.500,5.600,'#9b1f52')+dot(147,92.700,4.700,'#b52a63'))}${txt(136,109,3.600,'#2b3580','B')}${txt(151,102,3.600,'#2b3580','A')}
 ${[[106,119],[119,119]].map(([x,y])=>rect(-5,-1.700,10,3.400,'#8f8d8a',1.700,`transform="translate(${x} ${y}) rotate(-25)"`)).join('')}${txt(107,126,2.700,'#2b3580','SELECT')}${txt(120,126,2.700,'#2b3580','START')}
 ${many(6,i=>line(`M${132+i*4.600} ${134-i*.2}l4.500-11`,'#000',1.700,'opacity=".28" stroke-linecap="round"'))}`,
 pose(p,t){const s=q(t,.1,.65,out),d=q(t,.75,1.1,inn);at(p.cart,`translate(120 ${mix(mix(-60,-28,s),0,d)})`);op(p.cart,q(t,.05,.2));op(p.led,q(t,1.2,1.3));op(p.white,q(t,1.25,1.35));at(p.logo,`translate(0 ${mix(-24,0,q(t,1.4,2.3,lin))})`);op(p.logo,t>1.35?1:0)}};

N.gameBoyAdvance={tf:'translate(12 17) scale(.9)',crop:[22,26,196,122],d:2.3,colors:[['Black','#37383c','#232428',1,'#cfd1d4'],['Indigo','#443f86','#2f2b63',1,'#b9b8c0'],['Glacier','#a9cbe8','#7ea6c8',.8,'#e4e8ee'],['Arctic White','#eceef0','#c6cad0',1,'#c3c6cc'],['Fuchsia','#e36aa6','#b7487f',.82,'#e9dfe6'],['Platinum','#b4b8bf','#8b9099',1,'#7d8189']],draw:u=>{
 const b='M69 24q51-4 102 0 6 .5 11 4.500 5 4 12 6.500 9 3 18 5 6 1.500 7 7l4.500 60q.5 8-6 11-6 2.500-15 4-12 2-20 6-8 4.500-16 6-46.500 8-93 0-8-1.500-16-6-8-4-20-6-9-1.500-15-4-6.500-3-6-11L21 47q1-5.500 7-7 9-2 18-5 7-2.500 12-6.500 5-4 11-4.500z';
 return `${shade(120,140,88,4)}
 ${part('cart',`${path('M-37-46h74q3 0 3 3v7l-2 2V0h-76v-34l-2-2v-7q0-3 3-3z','#3c3d43')}${path('M-37-46h74q3 0 3 3v.7q-.5-2-3-2h-74q-2.500 0-3 2v-.7q0-3 3-3z','#fff','opacity=".3"')}${rect(-26,-43.500,52,5.600,'#2a2b30',2.800)}${txt(0,-39.400,3.900,'#85878f','GAME BOY ADVANCE',it)}${rect(-33,-35.500,66,30,'#1f7a4a',2)}${path('M-33-14l22-9 14 7 30-11v19.500q0 2-2 2h-62q-2 0-2-2z','#d9a62e')}<text data-game y="-20" font-size="6" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>`)}
 ${path('M17.500 47q-.5-10 9-12.500 14-3 38-6.500v14l-42 22zM222.500 47q.5-10-9-12.500-14-3-38-6.500v14l42 22z','var(--k1)')}${path('M17.500 47q-.5-10 9-12.500 14-3 38-6.500v1.500q-24 3.500-37 6.500-8.500 2-10 11zM222.500 47q.5-10-9-12.500-14-3-38-6.500v1.500q24 3.500 37 6.500 8.500 2 10 11z','#fff','opacity=".45"')}${path('M18 51l-4 58q-.5 9 7 12l8 2V51zM222 51l4 58q.5 9-7 12l-8 2V51z','var(--k1)')}${path('M14 107q-.7 11 7 14l8 2v-4zM226 107q.7 11-7 14l-8 2v-4z','#000','opacity=".18"')}
 ${path(b,'#d6dbe2')}${clip(u+'b',b,`${rect(24,90,40,26,'#8fa3a0',2)}${rect(180,56,34,30,'#8fa3a0',2)}${dot(203,107,12,'#6b6e78')}${rect(66,128,108,12,'#a4a8b2')}`)}
 ${path(b,'var(--c1)','style="opacity:var(--see)"')}${line(b,'#000',2,`opacity=".28" clip-path="url(#${u}b)"`)}${path('M69 24q51-4 102 0 6 .5 11 4.500 5 4 12 6.500 9 3 18 5 6 1.500 7 7-2-4.500-7-5.500-9-2-18-5-7-2.500-12-6-5-4-11-4.500-51-4-102 0-6 .5-11 4.500-5 3.500-12 6-9 3-18 5-5 1-7 5.500 1-5.500 7-7 9-2 18-5 7-2.500 12-6.500 5-4 11-4.500z','#fff','opacity=".38"')}
 <rect x="107" y="27.500" width="26" height="6.200" rx="3.100" fill="#000" fill-opacity=".12" stroke="#000" stroke-opacity=".4" stroke-width=".7"/>${txt(120,32.300,4.700,'#000','Nintendo','opacity=".42"')}
 ${path('M77 38.500q43-3 86 0 7 .6 7.700 7l4.300 65q.4 7-6.500 8.500-48.500 10-97 0-6.900-1.500-6.500-8.500l4.300-65q.7-6.400 7.700-7z','#000','opacity=".32"')}${path('M77.500 39.500q42.500-3 85 0 6.300.5 6.900 6.500l4.300 64.500q.3 6.200-5.900 7.500-47.800 9.600-95.600 0-6.200-1.300-5.900-7.500L70.600 46q.6-6 6.900-6.500z','#1a1b1f')}${path('M77.500 39.500q42.500-3 85 0 6.300.5 6.900 6.500l.8 12L98 122q-14-1-25.800-4-6.200-1.300-5.900-7.500L70.600 46q.6-6 6.900-6.500z','#fff','opacity=".045"')}
 ${rect(72.500,45.500,95,63,'#0a0a0c')}${rect(74,47,92,61,'#949b98')}${path('M74 47h92v2.500H76.500V108H74z','#000','opacity=".22"')}${screen(74,47,92,61,'gba')}
 <text x="93" y="117.700" font-size="7" font-weight="900" fill="#f1f2f4" ${F} ${it} textLength="27" lengthAdjust="spacingAndGlyphs">GAME BOY</text><text x="121.500" y="117.700" font-size="5.400" font-weight="800" fill="#f1f2f4" ${F} textLength="27" lengthAdjust="spacingAndGlyphs">ADVANCE</text>
 ${pad(43,72.500,13.600,'#000').replace('/>',' opacity=".5"/>')}${part('dpad',`${pad(43,72,12.600,'var(--k1)')}${dot(43,72,2.900,'#000','opacity=".13"')}${[0,90,180,270].map(a=>`<path d="M43 62.300l2.100 3.300h-4.200z" fill="#000" opacity=".15" transform="rotate(${a} 43 72)"/>`).join('')}${path('M38.700 59.400H47.300v1H38.700zM30.400 67.700h8.300v1h-8.300zM47.300 67.700h8.300v1h-8.300z','#fff','opacity=".5"')}`)}
 ${[['START',97],['SELECT',109]].map(([l,y])=>`<g transform="rotate(7 54 ${y})">${rect(33,y-4,25.500,8,'#000',4,'opacity=".2"')}${txt(42.500,y+1.300,3.700,'#000',l,'opacity=".5" '+it)}${dot(54,y+.4,4,'#000','opacity=".4"')}${dot(54,y,3.500,'var(--k1)')}</g>`).join('')}
 ${[['b',187,79,'B'],['a',207,72,'A']].map(([n,x,y,l])=>dot(x,y+.7,8,'#000','opacity=".45"')+part(n,dot(x,y,7.200,'var(--k1)')+path(`M${x-6} ${y-2.500}a6.600 6.600 0 0 1 12 0 8 8 0 0 0-12 0z`,'#fff','opacity=".5"')+txt(x,y+2.600,7,'#000',l,'opacity=".25"'))).join('')}
 ${dot(187.500,49,2.200,'#000','opacity=".45"')}${dot(187.500,49,1.500,'#4b5a4e')}${glow('led',187.500,49,1.500,'#5df07a')}${txt(199,50.700,4.200,'#000','POWER','opacity=".45" '+it)}
 ${many(5,i=>line(`M${190.500+i*.3} ${98.500+i*4.500}l22-2.600`,'#000',2,'opacity=".62" stroke-linecap="round"')+line(`M${190.500+i*.3} ${99.900+i*4.500}l22-2.600`,'#fff',.5,'opacity=".18" stroke-linecap="round"'))}`},
 pose(p,t){const s=q(t,.1,.6,out),d=q(t,.8,1.150,inn);at(p.cart,`translate(120 ${mix(mix(-22,21,s),67,d)})`);op(p.cart,q(t,.05,.2));op(p.led,q(t,1.350,1.450));lights(p,t,1.500)}};

N.ds={crop:[46,4,148,140],d:2.3,colors:[['Electric Blue','#1f3fd6','#142c9c',1,'#2b2d36'],['Titanium','#b9bcc3','#8c9099',1,'#3a3c44'],['Lite White','#f3f4f5','#cfd2d7',1,'#d9dce0'],['Lite Pink','#f3b6cb','#d48aa6',1,'#f7cad9'],['Lite Black','#222327','#121316',1,'#2c2d33']],draw:u=>`${shade(120,142,66,4)}
 ${part('lid',`${path('M-62-64h124q4 0 4 4V0H-66v-60q0-4 4-4z','var(--c2)')}${path('M-61-62h122q3 0 3 3V0H-64v-59q0-3 3-3z','var(--c1)')}${rect(-37,-56,74,48,'#17181c',2)}${rect(-32,-52,64,42,'#4c5057')}${screen(-32,-52,64,42,'ds')}${[-50,50].map(x=>dots(x-4,-38,3,3,4,.9,'#0008')).join('')}`)}${part('lidback',`${path('M-62 0h124q4 0 4 4v56H-66V4q0-4 4-4z','var(--c2)')}${path('M-61 0h122q3 0 3 3v55H-64V3q0-3 3-3z','var(--c1)')}${txt(0,34,8,'#fff','NINTENDO DS','opacity=".55"')}`)}
 ${path('M56 74h128q3 0 3 3v58q0 6-6 6H59q-6 0-6-6V77q0-3 3-3z','var(--c2)')}${path('M57 74h126q2 0 2 2v57q0 5-5 5H60q-5 0-5-5V76q0-2 2-2z','var(--c1)')}${rect(55,70,130,6,'var(--c2)',3)}${rect(75,70,90,6,'var(--c1)',2)}
 ${rect(85,80,70,52,'#17181c',2)}${rect(89,83,62,44,'#4c5057')}${part('touch',`${rect(89,83,62,44,'#fdfdfe')}${txt(120,102,4.200,'#7a7f88','Touch the Touch Screen','style="font-weight:500"')}${txt(120,108.500,4.200,'#7a7f88','to continue.','style="font-weight:500"')}`,'opacity="0"')}
 ${pad(70,98,8.500,'var(--k1)')}${face4(170,98,6,3.200,'var(--k1)',['X','A','B','Y'],'#9aa')}${dot(168,119,1.800,'var(--k1)')}${dot(168,126,1.800,'var(--k1)')}${dot(181,80,1.200,'#1d5b2a')}${glow('led',181,80,1.200,'#5df07a')}
 `,
 pose(p,t){const c=q(t,.05,.45)-q(t,.7,1.250),k=mix(1,-1,c);at(p.lid,`translate(120 72) scale(1 ${Math.max(0,k)})`);op(p.lid,k>0?1:0);at(p.lidback,`translate(120 74) scale(1 ${Math.max(0,-k)*1.13})`);op(p.lidback,k>0?0:1);if(p.lidback.nextElementSibling)p.lidback.parentNode.append(p.lidback);
  op(p.led,q(t,1.300,1.400));lights(p,t,1.500);op(p.touch,q(t,1.500,1.950))}};

N.ds3={crop:[42,2,156,142],d:2.6,colors:[['Aqua Blue','#1ba3b8','#0f7384',1,'#0d5562'],['Cosmo Black','#2b2c31','#17181b',1,'#17181b'],['Flame Red','#c9252f','#8f1720',1,'#6e1118'],['Midnight Purple','#4a3a78','#31265a',1,'#211a40']],draw:u=>`${shade(120,142,68,4)}
 ${part('lid',`${path('M-64-66h128q6 0 6 6V0H-70v-60q0-6 6-6z','#0c0d0f')}${rect(-46,-56,92,48,'#1b1c20',1)}${rect(-44,-54,88,44,'#5a5e66')}${screen(-44,-54,88,44,'ds3')}${dot(0,-61,1.700,'#3a3c44')}${dots(-60,-34,2,3,4,.9,'#4a4c55')}${dots(56,-34,2,3,4,.9,'#4a4c55')}${rect(63,-50,3,14,'#3a3c44',1.500)}${rect(62.500,-40,4,4,'#c9ccd3',1,'data-p="depth"')}${txt(0,-3,4,'#8d9097','NINTENDO <tspan fill="#e0525a">3DS</tspan>')}`)}${part('lidback',`${path('M-64 0h128q6 0 6 6v54H-70V6q0-6 6-6z','var(--c1)')}${dot(-9,14,2.800,'#0c0d0f')}${dot(9,14,2.800,'#0c0d0f')}${txt(0,40,8,'#fff','NINTENDO 3DS','opacity=".6"')}`)}
 ${path('M50 76h140v58q0 8-8 8H58q-8 0-8-8z','var(--c2)')}${path('M50 76h140v55q0 8-8 8H58q-8 0-8-8z','var(--c1)')}${rect(50,70,140,7,'var(--c2)',3)}${path('M50 80h140v1H50z','#fff','opacity=".25"')}
 ${rect(83,82,74,49,'#0c0d0f',2)}${rect(88,85,64,43,'#5a5e66')}${part('touch',`${rect(88,85,64,43,'#e9f4f7')}${many(8,i=>rect(92+i%4*14.500,90+(i/4|0)*14,12,11.500,['#e8573f','#2f9e6b','#2f6fd6','#f0b02a','#8a5fd6','#18b0b9','#e06aa0','#7a8694'][i],2.500))}${rect(88,119,64,9,'#cfe1e6')}`,'opacity="0"')}
 ${dot(67,93,8,'var(--k1)')}${dot(67,93,6,'#c9ccd3')}${dot(67,93,4,'#a9adb6')}${pad(67,115,7.500,'var(--k1)')}${face4(173,96,6,3.200,'var(--k1)',['X','A','B','Y'],['#4aa3ff','#ff5a50','#ffd23f','#5fe08a'])}${rect(98,133,12,2.500,'var(--k1)',1)}${rect(114,133,12,2.500,'var(--k1)',1)}${rect(130,133,12,2.500,'var(--k1)',1)}${dot(181,133,2,'var(--k1)')}${glow('led',184,82.500,1.100,'#3fa0ff')}
 `,
 pose(p,t){const c=q(t,.05,.45)-q(t,.7,1.250),k=mix(1,-1,c);at(p.lid,`translate(120 72) scale(1 ${Math.max(0,k)})`);op(p.lid,k>0?1:0);at(p.lidback,`translate(120 74) scale(1 ${Math.max(0,-k)*1.13})`);op(p.lidback,k>0?0:1);if(p.lidback.nextElementSibling)p.lidback.parentNode.append(p.lidback);
  op(p.led,q(t,1.300,1.400));lights(p,t,1.500);op(p.touch,q(t,1.500,1.950));at(p.depth,`translate(0 ${-q(t,2,2.350)*9})`)}};

N.virtualBoy={crop:[36,2,168,144],d:2.4,draw:u=>`${shade(120,142,58,4)}${line('M120 96L84 138M120 96l36 42M120 90v20','#1b1c20',5,'stroke-linecap="round"')}${line('M74 139h22M144 139h22','#1b1c20',5,'stroke-linecap="round"')}${rect(112,88,16,14,'#2a2b30',3)}${dot(120,97,4,'#0c0d0f')}
 ${part('cart',`${path('M-19 0h38v20q0 2-2 2h-34q-2 0-2-2z','#2a2a2f')}${rect(-16,4,32,14,'#b3242b',1)}<text data-game y="12.500" font-size="4.200" font-weight="800" text-anchor="middle" fill="#ffd9d9" ${F}></text>`)}
 ${path('M64 18q56-14 112 0 14 3 18 18l5 28q3 20-15 22-64 9-128 0-18-2-15-22l5-28q4-15 18-18z','#a3161f')}${path('M64 16q56-14 112 0 14 3 18 18l5 26q2 14-9 17-70 9-140 0-11-3-9-17l5-26q4-15 18-18z','#d3202b')}${path('M64 16q56-14 112 0 10 2 15 11-72-16-142 0 5-9 15-11z','#ee4a50')}${path('M96 12q24-4 48 0l4 10q-28-4-56 0z','#5b5d64')}${many(5,i=>line(`M${104+i*8} 13.500l${(i-2)*.8} 6`,'#33343a',2))}
 ${path('M58 40q62-9 124 0 8 2 9 10l2 18q1 10-9 11-64 7-128 0-10-1-9-11l2-18q1-8 9-10z','#1b1c20')}${path('M66 45q54-7 108 0 6 1 7 7l1 13q0 7-7 8-55 5-110 0-7-1-7-8l1-13q1-6 7-7z','#08080a')}
 ${[92,148].map((x,i)=>`<ellipse cx="${x}" cy="59" rx="19" ry="11" fill="#1a0406"/><svg x="${x-17}" y="49" width="34" height="20" viewBox="-17 -10 34 20" overflow="hidden"><g data-p="eye${i}" opacity="0"><ellipse rx="17" ry="10" fill="#4a060a"/><path d="M-17 8L-6-2H6L17 8M-10 2h20M-15 6.500h30M0-2V8" stroke="#ff2a33" stroke-width=".9" fill="none"/><path d="M-9 2.500v-5h18v5" stroke="#ff2a33" stroke-width=".7" fill="none" stroke-dasharray="1.500 .7"/><circle data-p="ball${i}" r="1.700" fill="#ff6a6a"/></g></svg>`).join('')}
 ${txt(120,87,6,'#e9b8ba','VIRTUAL BOY',it)}`,
 pose(p,t){const s=q(t,.1,.55,out),d=q(t,.75,1.100,inn);at(p.cart,`translate(${mix(mix(214,172,s),165,d)} ${mix(100,70,d)})`);op(p.cart,q(t,.05,.2));op(p.eye0,q(t,1.350,2));op(p.eye1,q(t,1.350,2));for(const i of [0,1])at(p['ball'+i],`translate(${i?-.8:.8} -6.500)`)}};
return N})());

// ---------- PlayStation and Xbox ----------
Object.assign(DRAWINGS,(()=>{
const N={};
const PS=(x,y,k,c=['#d8332f','#e8b01f','#2f9e6b','#2f63c9'])=>`<g transform="translate(${x} ${y}) scale(${k})">${path('M-2-9l5 1.500q4 1.500 4 5T3 1V-5L1-5.600V8l-3-1z',c[0])}${path('M-3 2v2.200l-4 1.500q2 1 4 .3v2q-5 1-8-.8-1.500-1.500 1-2.700z',c[1])}${path('M2 2.200q5-1.200 8 .3 2 1.300-.5 2.400L2 7.600V5.300l4.500-1.700q-2-.7-4.500-.1z',c[3])}</g>`;

{const D=deck(84,98,36,88);
}

{const D=deck(82,100,40,76);
}

{}

{const body='M52 34h136q42 2 42 44t-42 44H52Q10 120 10 78t42-44z';
}

{const body='M54 38h132q46 2 46 39t-46 39H54Q8 114 8 77t46-39z';
}

const orb=(x,y,r,c)=>`<g transform="translate(${x} ${y}) scale(${r/10})" fill="${c}"><path d="M-6.200-7.800Q0-11.800 6.200-7.800 3-8 0-5-3-8-6.200-7.800zM-7.600-6.500q2.800.4 5 3.500-5 5-5.200 9.600-5.200-6.600.2-13.100zM7.600-6.500q-2.800.4-5 3.500 5 5 5.200 9.600 5.200-6.600-.2-13.100zM0-.8q6 5 6.200 9.400Q0 12-6.200 8.600-6 4.200 0-.8z"/></g>`;

{const m=[2.96,.62,-.96,1.170];
N.xbox={crop:[8,12,222,134],d:2.800,draw:u=>`<g transform="translate(18 -2) scale(.172)">${soft([[14,560],[20,640],[944,846],[985,836],[1222,500],[1180,440]])}
 ${poly([[285,138],[325,128],[448,282],[72,380]],'#0b0c0d')}${clip(u+'l','M285 138L325 128 448 282 72 380z',many(19,i=>{const [x,y]=between([288,136],[60,372],i/18);return line(`M${x} ${y}l420 82`,'#3f4145',5)+line(`M${x} ${y+4}l420 82`,'#1d1e20',4)}))}
 ${poly([[795,350],[1178,284],[1186,300],[1180,472],[978,748],[970,560]],'#08090a')}${clip(u+'r','M795 350L1178 284 1186 300 1180 472 978 748 970 560z',many(22,i=>{const [x,y]=between([1172,286],[976,566],i/21),h=mix(178,184,i/21);return line(`M${x-420} ${y-86}L${x} ${y}l1 ${h}`,'#46484c',4.500,'stroke-linejoin="round"')+line(`M${x-420} ${y-81}L${x-4} ${y+5}l1 ${h}`,'#1b1c1e',4)}))}
 ${poly([[24,430],[366,500],[508,450],[566,570],[974,630],[970,788],[942,806],[560,744],[40,600]],'#0c0d0e')}${poly([[22,440],[362,526],[374,700],[350,701],[36,606]],'#1c1d1f')}${poly([[366,505],[556,546],[566,748],[376,697]],'#17181a')}${poly([[558,574],[974,640],[970,790],[942,812],[568,749]],'#1c1d1f')}${poly([[950,640],[975,606],[976,770],[970,790],[942,812]],'#101113')}
 ${line('M23 446L362 531M560 582L948 646 974 612','#050506',7)}${line('M24 474L364 562M368 531L556 572M560 606L948 670 974 640','#08090a',4)}${line('M368 534L462 556V584','#08090a',3)}
 ${poly([[344,97],[660,133],[722,196],[860,173],[1180,250],[1191,262],[1186,290],[800,352],[975,566],[974,606],[946,638],[566,574],[556,545],[506,456],[372,500],[358,524],[26,440],[22,420],[72,378],[440,283],[310,136],[314,112]],'#323438')}
 ${path('M344 97L660 133 722 196 860 173 1180 250 1191 262 800 330q-90-70-190-70-120 4-170 24L310 136l4-24z','#fff','opacity=".045"')}${line('M314 113L344 98 660 134 722 197 860 174 1180 251','#5d6066',3)}${line('M24 421L72 379 440 284M802 354L974 566','#55585d',3)}${line('M26 440L358 524 372 501 506 458 556 545 566 574 946 638 974 606','#0c0d0e',3)}
 ${poly([[682,152],[850,177],[724,196]],'#404347')}${poly([[376,507],[504,464],[546,540]],'#2b2d30')}
 <g transform="rotate(4 618 318)"><ellipse cx="618" cy="316" rx="130" ry="67" fill="#202225"/><ellipse cx="618" cy="319" rx="124" ry="61" fill="#2b2d30"/><ellipse cx="617" cy="327" rx="104" ry="54" fill="#1f6410"/><ellipse cx="617" cy="321" rx="103" ry="52" fill="#46ad22"/><path d="M522 304q20-34 95-35t95 35q-30-20-95-20t-95 20z" fill="#9fe06a" opacity=".7"/></g>
 <text transform="translate(620 331) rotate(8) skewX(-18) scale(1.450 1)" font-size="38" font-weight="500" text-anchor="middle" fill="#eef8e6" ${F}>XBOX</text>
 ${[[198,616,1],[295,641,2],[630,719,3],[740,741,4]].map(([x,y,n])=>`<g transform="rotate(12 ${x} ${y})">${rect(x-36,y-25,72,50,'#050506',24)}${rect(x-25,y-12,50,27,'#2c2e32',9)}${rect(x-22,y-1,44,9,'#0b0c0d',3)}${dot(x-4,y-44,12,'#0e0f10')}${txt(x-4,y-38,17,'#55585d',n)}</g>`).join('')}
 ${dot(464,636,25,'#0b0c0d')}${dot(463,634,20,'#a3a6aa')}${dot(460,630,13,'#c9ccd0')}${path('M452 641h20l-8-14z','#6b6e73')}${dot(464,689,16,'#0b0c0d')}${dot(463,687,12,'#a3a6aa')}${part('ring','<circle cx="463" cy="634" r="23" fill="none" stroke="#7dff4a" stroke-width="6"/><circle cx="463" cy="634" r="31" fill="none" stroke="#7dff4a" stroke-width="13" opacity=".3"/>','opacity="0"')}
 ${level(u,[281,521],m,.223,['#3a3c41','#25272a'],`${poly([[101,480],[461,560],[461,588],[101,508]],'#232527')}${poly([[101,480],[461,560],[461,564],[101,484]],'#4a4d52')}`,62)}
 ${part('mark',`<text transform="translate(174 517) rotate(14) skewX(-10) scale(1.300 1)" font-size="38" font-weight="600" text-anchor="middle" fill="#d9dbde" ${F}>XBOX</text>`)}</g>`,
 pose(p,t){op(p.ring,q(t,.1,.25));levelPose(p,t,m);const o=(q(t,.3,.9)-q(t,1.75,2.350))*132;at(p.mark,`translate(${o*m[2]} ${o*m[3]})`)}}}

{const m=[2.43,.62,-1.130,1.020],face='M132 393C104 410 98 556 124 582 420 632 660 694 868 781 852 730 852 640 882 586z';
N.xbox360={crop:[20,12,212,128],d:3.700,colors:[['White','#f3f3f1','#e2e3e1',1,'#c2c5c6','#b9bec1'],['Elite Black','#303236','#1f2023',1,'#0f1012','#8d9296']],draw:u=>`<g transform="translate(8 -8) scale(.188)">${soft([[108,560],[118,612],[866,814],[904,804],[1180,464],[1130,420]])}
 ${path('M392 130l32 4-190 158-26 34q-8-4-5-34z','#4f5557')}${path('M398 136l34 4-196 160-24 14q-2-14 6-26z','#c9ccd0')}
 ${path('M882 586L1143 298q4 70-2 132-3 26-20 44L886 774q-10 12-18 6-14-60-12-120 4-40 26-74z','#36413f')}${clip(u+'g','M886 594L1136 312q3 60-2 116-3 22-18 40L886 760q-10 8-14 4-10-50-9-100 4-40 23-70z',many(15,r=>many(24,i=>{const x=868+i*12+(r%2)*6;return dot(x,(1512-x*1.060)+r*17-(r%2)*6,3.300,'#8fa09c')})))}${line('M882 586L1143 298','#fff',4,'opacity=".6"')}
 ${path('M425 131q6-3 14-1l690 158q16 4 14 12L882 586 132 393z','var(--c1)')}${line('M132 393L425 131q6-3 14-1l690 158','#fff',3,'opacity=".5"')}
 ${[[[404,166],[196,362]],[[1044,318],[862,528]]].map(([a,b])=>many(19,i=>many(4,j=>{const [x,y]=between(a,b,i/18);return `<ellipse cx="${x+j*11+(i%2)*4}" cy="${y+j*3}" rx="4" ry="3" fill="#000" opacity=".2"/>`}))).join('')}
 ${path(face,'var(--c2)')}<linearGradient id="${u}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".35" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient>${path(face,`url(#${u}f)`)}${line('M132 393L882 586','#000',2.500,'opacity=".28"')}
 <g transform="rotate(13.800 334 521)">${rect(140,499,388,44,'#3a3d40',22)}</g>
 ${line('M193 566l42 10M193 565l42 10','#141517',25,'stroke-linecap="round"')}${[[311,586],[429,616]].map(([x,y])=>rect(x-52,y-12,104,24,'none',12,`stroke="#000" stroke-opacity=".25" stroke-width="2.500" transform="rotate(13.500 ${x} ${y})"`)).join('')}<circle cx="508" cy="637" r="12" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="2.500"/>
 ${rect(782,611,37,140,'none',18,'stroke="#000" stroke-opacity=".25" stroke-width="2.500" transform="rotate(-3 800 681)"')}
 ${dot(659,641,57,'#000','opacity=".06"')}${dot(660,638,52,'#fff','opacity=".25"')}${dot(661,636,37,'#85898c')}${dot(661,636,33,'#eceded')}${path('M654 628a11 11 0 1 0 15 2M662 622v13','none','stroke="#6b6f72" stroke-width="3.500" stroke-linecap="round"')}
 ${many(4,i=>`<path data-p="r${i}" d="M661 591.500A44.500 44.500 0 0 1 705.500 636" fill="none" stroke="#7fe02a" stroke-width="9" transform="rotate(${[-90,0,180,90][i]} 661 636)" stroke-dasharray="56 400" stroke-dashoffset="-7" opacity="0"/>`)}${part('halo',dot(661,636,62,'#8fff3a','opacity=".3"'),'opacity="0"')}
 ${level(u,[334,524],m,.246,['#d3d6d8','#b4b8bb'],`<g transform="rotate(13.800 334 521)">${rect(142,501,384,38,'var(--k2)',19)}${rect(146,502,376,8,'#fff',4,'opacity=".45"')}${dot(162,520,18,'#000','opacity=".12"')}${dot(162,520,16,'var(--k2)')}${path('M156 520l9-6v12z','#6b6f72')}<text x="446" y="530" font-size="27" font-weight="500" text-anchor="middle" fill="#6b7074" ${F}>XBOX 360</text></g>`,70,22)}</g>`,
 pose(p,t){levelPose(p,t,m,122);op(p.halo,q(t,3.300,3.600)*.5);for(let i=0;i<4;i++){const spin=t>2.450&&t<3.250&&((t-2.450)/.09|0)%4===[0,1,3,2][i]?1:0;op(p['r'+i],t<2.450?0:t<3.250?spin:i===0?1:q(t,3.250,3.300)*(1-q(t,3.350,3.500)))}}}}

{const m=[1.970,.455,-.8,.89];
N.xboxOne={crop:[14,8,212,132],d:3,colors:[['Black','#0d0d0f','#1f2022',1,'#3d4043','#0a0a0c','#85888c'],['One S White','#f5f5f6','#e6e7e9',1,'#e9eaec','#dcdde0','#fff']],draw:u=>`<g transform="translate(-58 -50) scale(.238)">${soft([[322,620],[326,668],[980,826],[1014,816],[1190,520],[1150,470]])}
 ${poly([[990,682],[1160,411],[1156,500],[1000,790],[984,799]],'var(--c2)')}${poly([[992,722],[1157,452],[1155,502],[1000,788],[990,790]],'#000','opacity=".4"')}${many(12,i=>{const [x,y]=between([998,730],[1152,470],i/11);return line(`M${x} ${y}v${mix(52,30,i/11)}`,'#000',4,'opacity=".35"')})}${line('M992 720L1157 450','#000',3,'opacity=".5"')}
 ${poly([[848,347],[1160,410],[991,682],[656,603]],'var(--k1)')}${many(25,i=>{const a=between([852,352],[668,598],i/24),b=between([1140,412],[982,670],i/24);return line(`M${a}L${b}`,'#000',5,'opacity=".5"')+line(`M${a[0]} ${a[1]+4}L${b[0]} ${b[1]+4}`,'#fff',2,'opacity=".14"')})}${line('M1142 409L984 674','#000',3,'opacity=".4"')}
 ${poly([[554,286],[849,347],[657,603],[333,531]],'var(--c1)')}${poly([[554,286],[720,320],[500,568],[333,531]],'#fff','opacity=".06"')}${line('M333 531L554 286 849 347','#fff',2.500,'opacity=".3"')}${line('M849 347L657 603','#000',3,'opacity=".7"')}
 ${poly([[333,531],[657,603],[652,722],[337,646]],'var(--c2)')}${poly([[333,531],[657,603],[656,617],[333,545]],'var(--k3)')}${poly([[334,586],[651,659],[651,678],[334,604]],'var(--k3)')}${poly([[334,602],[651,675],[651,679],[334,606]],'#000','opacity=".5"')}${poly([[366,597],[630,658],[628,668],[380,611]],'#020203')}${rect(634,661,10,8,'#000',1,'opacity=".4"')}
 ${poly([[656,603],[992,682],[985,799],[651,722]],'var(--k2)')}${line('M657 604L992 683','#fff',2.500,'opacity=".22"')}${line('M655 605L651 722','#000',4,'opacity=".6"')}
 ${part('off',orb(911,729,17,'#a9acb0'))}${part('orb',dot(911,729,31,'#fff','opacity=".2"')+dot(911,729,20,'#fff','opacity=".25"')+orb(911,729,17,'#fff'),'opacity="0"')}
 <g transform="translate(376 526) matrix(1 .22 -.35 .8 0 0)">${orb(0,0,13,'#a9acb0')}<text x="18" y="8" font-size="22" font-weight="600" fill="#a9acb0" ${F}>XBOX</text></g>
 <clipPath id="${u}c"><path d="M-900 ${(633-1400*.231).toFixed(1)}L1800 ${(633+1300*.231).toFixed(1)}V2000H-900z"/></clipPath><g clip-path="url(#${u}c)">${part('disc',flatDisc(m))}</g></g>`,
 pose(p,t){const s=q(t,.1,.6,out),d=q(t,.95,1.750),l=mix(mix(190,92,s),-66,d);at(p.disc,`translate(${498+l*m[2]} ${633+l*m[3]})`);op(p.disc,q(t,.08,.2)*(d<1?1:0));op(p.orb,q(t,1.900,2.400))}}}

N.xboxSeries={crop:[62,4,116,142],d:2.400,draw:u=>`${shade(122,142,42,3.500)}<ellipse cx="120" cy="139.500" rx="27" ry="3" fill="#0a0b0c"/>
 <linearGradient id="${u}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3c41"/><stop offset=".5" stop-color="#2a2b2f"/><stop offset="1" stop-color="#1f2023"/></linearGradient>
 ${path('M91 8h58l5 20H86z','#1a1b1d')}${clip(u+'t','M92.500 9.200h55l4.400 17.600H88.100z',`${rect(80,5,80,26,'#0b0c0d')}<ellipse cx="120" cy="18" rx="25" ry="8.500" fill="#107c10"/><ellipse cx="120" cy="18" rx="17" ry="5.500" fill="#3fc43a"/><path fill-rule="evenodd" fill="#1f2023" d="M80 5h80v26H80z${many(6,r=>many(12,i=>{const w=mix(4.750,5.300,r/5),x=120+(i-5.500)*w,y=10.700+r*2.950;return `M${(x-w*.4).toFixed(2)} ${y.toFixed(2)}a${(w*.4).toFixed(2)} 1.120 0 1 0 ${(w*.8).toFixed(2)} 0 ${(w*.4).toFixed(2)} 1.120 0 1 0 ${(-w*.8).toFixed(2)} 0z`}))}"/>`)}${line('M91 8h58l5 20H86z','#3f4146',.8)}
 ${path('M86 28h68l-2.500 110q0 1.500-1.500 1.500H90q-1.500 0-1.500-1.500z',`url(#${u}f)`)}${line('M86 28.500h68','#5a5d63',1)}${line('M86.500 29l2.500 109','#fff',.7,'opacity=".18"')}
 ${part('off',orb(94.500,37,3.700,'#6b6e74'))}${part('orb',dot(94.500,37,7.500,'#fff','opacity=".18"')+dot(94.500,37,4.800,'#fff','opacity=".25"')+orb(94.500,37,3.700,'#fff'),'opacity="0"')}
 ${dot(95.500,86.500,1.400,'#0c0d0e')}${dot(95.500,86.300,.9,'#4a4d52')}${rect(94,91,2.900,42,'#050506',1.200)}${line('M97.200 92v40','#4a4d52',.5)}${dot(145,122.500,1.400,'#0c0d0e')}${dot(145,122.300,.9,'#4a4d52')}${rect(143.700,127,2.600,6,'#0c0d0e',.6)}
 ${clip(u+'c','M-60-20H95.500v190H-60z',part('disc',edgeDisc(20,['#8fe05a','#5fae2a'])))}`,
 pose(p,t){edgePose(p,t,[18,122],[62,116],[107,112]);op(p.orb,q(t,1.850,2.200))}};

return N})());

// ---------- Sega ----------
Object.assign(DRAWINGS,(()=>{
const N={};
const SEGA=(x,y,s,c='#fff',o='')=>`<text x="${x}" y="${y}" font-size="${s}" font-weight="900" font-style="italic" text-anchor="middle" fill="${c}" letter-spacing="-.2" ${F} ${o}>SEGA</text>`;
/** The Genesis from above; it's also what the 32X and the Sega CD sit on. */
const D=deck(78,96,34,92);
const genTop=(led='led')=>`${D.q(-1,0,1,1,'#1d1e21',3)}${D.q(-.98,.02,.98,.06,'#33353a')}
 ${D.e(.02,.43,.6,.5,'#0c0d0f')}${D.e(.02,.41,.585,.47,'#2b2c31')}${D.e(.02,.41,.55,.43,'#17181b')}${D.e(.02,.42,.47,.36,'#232428')}
 ${path(`M${D.X(.02,.4)-46} ${D.Y(.3)}a46 25 0 0 1 92 0`,'none','stroke="#e8e9ec" stroke-width=".7" opacity=".55"')}
 ${D.t(.02,.17,6.500,'#c9ccd3','16-BIT','letter-spacing="1.400"')}${D.q(-.36,.28,.4,.5,'#08090a',2)}${D.q(-.35,.3,.39,.34,'#3a3c42')}
 ${D.t(.02,.68,3.400,'#c9ccd3','HIGH DEFINITION GRAPHICS · STEREO SOUND')}
 ${D.slats(.66,.95,.12,.62,8,'#0c0d0f',1.700)}${D.slats(-.95,-.66,.12,.4,7,'#0c0d0f',1.700)}
 ${D.q(-.93,.5,-.88,.84,'#0c0d0f',1.500)}${part('vol',D.q(-.945,.74,-.865,.8,'#5a5c63',1))}${D.q(-.8,.5,-.62,.6,'#0c0d0f',1)}${part('power',D.q(-.8,.5,-.71,.6,'#e8e9ec',.6))}${D.t(-.71,.7,3,'#c9ccd3','OFF · ON')}${D.q(-.8,.75,-.62,.86,'#33353a',1.500)}${D.t(-.71,.95,3,'#c9ccd3','RESET')}
 ${D.q(-.44,.82,.98,.93,'#0c0d0f')}${D.q(-.44,.82,.98,.835,'#c2242c')}${D.t(.36,.905,6.200,'#e8e9ec','GENESIS','letter-spacing="2.200" style="font-weight:900"')}${D.t(-.27,.905,6.200,'#e8e9ec','SEGA',it)}${dot(D.X(.88,.87),D.Y(.875),1.500,'#5b1a1a')}${glow(led,D.X(.88,.87),D.Y(.875),1.600,'#ff3a30')}`;
const genFront=(y,h)=>`${path(`M23 ${y}h194v${h-4}q0 4-4 4H27q-4 0-4-4z`,'#141518')}${rect(23,y,194,1.200,'#3a3c42')}${[58,146].map(x=>rect(x,y+7,36,12,'#0a0b0c',2)+path(`M${x+4} ${y+9.500}h28l-3 7h-22z`,'#33353a')+many(5,i=>dot(x+9.500+i*4.300,y+13,.9,'#c9ccd3'))).join('')}${dot(34,y+13,3,'#0a0b0c')}${dot(34,y+13,1.600,'#5a5c63')}`;
const genCart=(lab,c='#17181b')=>`${path('M-34-44q34-9 68 0V-6h-3V0h-62v-6h-3z',c)}${path('M-34-44q34-9 68 0v1.500q-34-9-68 0z','#fff','opacity=".25"')}${rect(-29,-39,58,29,'#0c0d0f',1.500)}${rect(-28,-38,56,27,lab[0],1)}${path('M-28-20q14-9 28-2t28-5v15a1 1 0 0 1-1 1h-54a1 1 0 0 1-1-1z',lab[1])}${rect(-28,-38,8,27,'#c2242c')}${`<text transform="translate(-22 -24) rotate(-90)" font-size="6" font-weight="900" font-style="italic" text-anchor="middle" fill="#fff" ${F}>SEGA</text>`}<text data-game data-label="-20 -38 48 27" x="4" y="-28" font-size="5.600" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>`;
const onSwitch=(p,t,a)=>{at(p.power,`translate(${q(t,a,a+.15,out)*7} 0)`);op(p.led,q(t,a+.2,a+.35))};

N.genesis={tf:'translate(14.4 20) scale(.88)',crop:[28,44,184,96],d:2.800,draw:u=>`${shade(120,121,100)}${part('all',`${genTop()}${genFront(92,28)}`)}${clip(u+'c','M0-90h240V53H0z',part('cart',genCart(['#2f63c9','#4fae4f'])))}`,
 pose(p,t){drop(p,t,122,-24,32,64);at(p.all,`translate(0 ${thud(t)})`);onSwitch(p,t,1.900)}};

N.sega32x={tf:'translate(24 30) scale(.8)',crop:[36,34,168,112],d:2.9,draw:u=>`${shade(120,121,100)}${part('all',`${genTop()}${genFront(92,28)}`)}
 ${clip(u+'c','M0-120h240V9H0z',part('cart',genCart(['#e2a01f','#c2342f'],'#232428')))}
 ${clip(u+'d','M0-120h240V66H0z',part('mush',`${path('M-26 0h52v20h-52z','#0c0d0f')}${path('M-47-10q0-30 24-34h46q24 4 24 34 0 12-14 13-33 4-66 0-14-1-14-13z','#1d1e21')}${path('M-46-13q1-27 23-31h46q22 4 23 31-3-24-24-28h-44q-21 4-24 28z','#4a4c53')}${path('M-34-38h68l3 9h-74z','#0a0b0c')}${path('M-31-36h62l2 4.500h-66z','#33353a')}${path('M-46-8q46 9 92 0 0 9-13 10-33 4-66 0-13-1-13-10z','#141518')}${`<text x="0" y="-12" font-size="13" font-weight="900" font-style="italic" text-anchor="middle" fill="#f2c230" ${F}>32<tspan fill="#e23a2c">X</tspan></text>`}${SEGA(0,-1,5.500,'#e8e9ec')}`))}`,
 pose(p,t){at(p.cart,`translate(122 ${mix(mix(-40,-4,q(t,.05,.5,out)),22,q(t,.95,1.250,inn))})`);op(p.cart,q(t,.05,.15));at(p.mush,'translate(122 52)');at(p.all,`translate(0 ${bump(t,1.23,1.45)*.7})`);onSwitch(p,t,1.900)}};

N.segaCd={tf:'translate(16 0) scale(.86)',crop:[20,8,200,120],d:4,draw:u=>`${shade(120,146,106)}
 ${`<g transform="translate(0 -14)">${path('M20 88h200l8 24H12z','#232428')}</g>`}${path('M12 98h216v40q0 5-5 5H17q-5 0-5-5z','#141518')}${rect(12,98,216,1.300,'#3a3c42')}
 ${`<g transform="translate(0 -18)">${genTop('gled')}${genFront(92,22)}</g>`}
 ${rect(36,106,112,12,'#0c0d0f',1.500)}${txt(184,115,8,'#e8e9ec','SEGA CD',`${it} letter-spacing=".4"`)}${rect(158,119,52,1,'#c2242c')}${many(8,i=>rect(24+i*3.600,126,1.800,11,'#0a0b0c'))}${dot(200,131,1.600,'#5b1a1a')}${dot(208,131,1.600,'#1a3a1a')}${glow('led',200,131,1.600,'#ff3a30')}${glow('access',208,131,1.600,'#5df07a')}${txt(204,137,2.600,'#8d9097','POWER  ACCESS')}
 ${clip(u+'c','M0 104.500h240V210H0z',part('tray',`${trayArt(76,['#2b2c31'],['#8fb0ff','#c9a6f2'])}${path('M-56 0h112v11h-112z','#1d1e21')}${rect(-56,0,112,1.200,'#4a4c53')}${txt(-40,7.500,4,'#8d9097','CD-ROM')}`))}${trayAir(76,['#8fb0ff','#c9a6f2'])}`,
 pose(p,t){trayPose(p,t,92,106,38,76);op(p.led,q(t,.1,.25));op(p.gled,q(t,.05,.2));op(p.access,q(t,2.500,2.650))}};

{const D=deck(82,98,34,90);
N.saturn={crop:[12,24,216,106],d:3.600,draw:u=>`${shade(120,123,102)}${boxed(D,82,98,34,90,120,['#232428','#17181b','#4a4c53'],0,6)}${D.q(-.985,.93,.985,.95,'#0c0d0f')}
 ${D.q(-.97,.06,-.68,.5,'#1b1c1f')}${D.ribs(-.95,-.7,.1,.46,8,'#0c0d0f',1.300)}${D.ribs(.7,.95,.1,.46,8,'#0c0d0f',1.300)}
 ${D.e(0,.46,.6,.45,'#0c0d0f')}${D.e(0,.46,.55,.4,'#17181b')}${D.e(0,.46,.4,.34,'#2b2c31')}${D.e(0,.46,.07,.06,'#c9ccd3')}
 ${part('lidback','<ellipse cy="24" rx="53" ry="24" fill="#17181b"/><ellipse cy="24" rx="44" ry="19" fill="#232428"/>')}${part('disc',flat(33,.6,['#8fb0ff','#f2c98f']))}
 ${part('lid',`<ellipse cy="25" rx="54" ry="25" fill="#0c0d0f"/><ellipse cy="24" rx="53.500" ry="24" fill="#2b2c31"/><ellipse cy="24" rx="50" ry="21.500" fill="none" stroke="#45474e" stroke-width=".8"/>${path('M-22-1h44l4 7q-26-4-52 0z','#45474e')}<g transform="translate(0 20) scale(1 .68)">${dot(0,0,9,'#2f63c9')}<ellipse rx="17" ry="5" fill="none" stroke="#e8e9ec" stroke-width="2.200" transform="rotate(-22)"/>${path('M-8.400-3A9 9 0 0 1 8.400-3.400q-9 1-16.800 6z','#5f8fe8')}</g>${txt(0,40,6.500,'#e8e9ec','SEGA SATURN','letter-spacing=".5"')}`)}
 ${part('power',D.e(-.8,.72,.1,.1,'#5a5c63')+D.e(-.8,.7,.09,.09,'#8d9097'))}${D.t(-.8,.9,3.200,'#8d9097','POWER')}${D.e(-.56,.82,.07,.07,'#5a5c63')}${part('open',D.e(.8,.72,.1,.1,'#5a5c63')+D.e(.8,.7,.09,.09,'#8d9097'))}${D.t(.8,.9,3.200,'#8d9097','OPEN')}
 ${rect(66,98,108,15,'#0c0d0f',2)}${[72,124].map(x=>rect(x,101,44,9,'#232428',1.500)+rect(x+4,103.500,36,4,'#000',1)+many(9,i=>rect(x+7+i*3.600,105,1.500,1.200,'#d6b25e'))).join('')}${SEGA(44,109,10,'#e8e9ec')}${rect(186,103,14,2.500,'#0c0d0f',1)}${dot(205,104,1.500,'#1a3a1a')}${dot(211,104,1.500,'#5b1a1a')}${glow('led',205,104,1.500,'#5df07a')}${glow('acc',211,104,1.500,'#ffb02a')}`,
 pose(p,t){const k=lidPose(p,t,120,35,-.7);discIn(p,t,120,-24,60,k);at(p.open,`translate(0 ${bump(t,0,.2)*1.200})`);at(p.power,`translate(0 ${q(t,2.200,2.350)*1.200})`);op(p.led,q(t,2.350,2.500));op(p.acc,q(t,2.600,2.750))}}}

{const D=deck(70,88,34,92);
const swirl=(k,c='#e8622a')=>`<path transform="scale(${k})" d="M1.500-1Q-2-3-3 .8-3.200 5 2 5.500 8 5 8-1.500 7-8-1-8-9-7-9 2-8 10 0 11" fill="none" stroke="${c}" stroke-width="2.300" stroke-linecap="round"/>`;
N.dreamcast={crop:[22,24,196,104],d:3.800,colors:[['White','#ecebe6','#d8d7d1',1,'#e8622a'],['Sega Sports Black','#26272b','#17181b',1,'#c9ccd3'],['Blue swirl (Europe)','#ecebe6','#d8d7d1',1,'#3f6fd0']],draw:u=>`${shade(120,121,92)}${path('M54 34h132q5 0 6 4l17 54v22q0 7-7 7H38q-7 0-7-7V92l17-54q1-4 6-4z','var(--c1)')}${path('M31 92h178v22q0 7-7 7H38q-7 0-7-7z','var(--c2)')}${rect(31,92,178,1.200,'#fff',0,'opacity=".5"')}${path('M54 34h132q5 0 6 4l.4 1.500q-1-3.500-6-3.500H53.600q-5 0-6 3.500L48 38q1-4 6-4z','#fff','opacity=".6"')}
 ${D.e(0,.46,.56,.46,'#0002')}${D.e(0,.46,.52,.42,'#5a5b5e')}${D.e(0,.46,.47,.37,'#2b2c31')}${D.e(0,.46,.07,.06,'#c9ccd3')}
 ${part('lidback',`${path('M-40 2h80q8 22-10 40-30 10-60 0-18-18-10-40z','#b9b8b3')}`)}${part('disc',flat(32,.6,['#ffb98f','#8fb0ff']))}
 ${part('lid',`${path('M-38 1q38-6 76 0 12 24-8 42-30 9-60 0-20-18-8-42z','#0000','stroke="#000" stroke-opacity=".22" stroke-width="1.600"')}${path('M-38 1q38-6 76 0 12 24-8 42-30 9-60 0-20-18-8-42z','var(--c1)')}${path('M-38 1q38-6 76 0l.8 1.800q-38.800-6-77.600 0z','#fff','opacity=".7"')}<g transform="translate(0 18) scale(1 .68)"><g data-p="swirl"><path d="M1.500-1Q-2-3-3 .8-3.200 5 2 5.500 8 5 8-1.500 7-8-1-8-9-7-9 2-8 10 0 11" fill="none" style="stroke:var(--k1)" stroke-width="2.300" stroke-linecap="round"/></g></g>${txt(0,36,6.500,'#8d8c88','Dreamcast','style="font-weight:600"')}`)}
 ${part('power',D.e(-.76,.8,.12,.11,'#0002')+D.e(-.76,.78,.11,.1,'var(--c2)'))}${D.t(-.76,.96,2.800,'#8d8c88','POWER')}${part('open',D.e(.76,.8,.12,.11,'#0002')+D.e(.76,.78,.11,.1,'var(--c2)'))}${D.t(.76,.96,2.800,'#8d8c88','OPEN')}${path(`M118.300 ${D.Y(.955)}h3.400l-1.700 2.400z`,'#c9a98f')}${part('led',path(`M118.300 ${D.Y(.955)}h3.400l-1.700 2.400z`,'#ff7a1a')+dot(120,D.Y(.965),4,'#ff7a1a','opacity=".3"'),'opacity="0"')}
 ${rect(48,98,144,16,'#0001',4)}${[56,91,126,161].map((x,i)=>`${path(`M${x} 101h23v7l-3 4h-17l-3-4z`,'#b9b8b3')}${path(`M${x+3} 103h17v4.500l-2 2.500h-13l-2-2.500z`,'#232428')}${txt(x-3,109,3.600,'#a5a49f','ABCD'[i])}`).join('')}${SEGA(120,119.300,5,'#8d8c88')}`,
 pose(p,t){const k=lidPose(p,t,120,36,-.76);discIn(p,t,120,-24,61,k);at(p.open,`translate(0 ${bump(t,0,.2)*1.200})`);at(p.power,`translate(0 ${q(t,2.150,2.300)*1.200})`);op(p.led,q(t,2.250,2.450))}}}

{const D=deck(82,100,40,92);
N.masterSystem={tf:'translate(14.4 18) scale(.88)',crop:[22,48,196,92],d:2.900,draw:u=>`${shade(120,121,104)}${part('all',`${D.q(-1,0,1,1,'#1b1c1f',3)}${path('M18.500 92h203l-5 20q-1 6-7 6H30.500q-6 0-7-6z','#101114')}${rect(18.500,92,203,1.200,'#45474e')}
 ${D.q(-.5,.05,.5,.3,'#0a0b0c',2)}${D.q(-.36,.1,.36,.22,'#000')}${D.q(-.48,.05,.48,.075,'#45474e')}
 ${D.q(-.97,.38,.97,.4,'#c2242c')}${D.q(-.97,.44,.2,.94,'#141518')}${D.q(.24,.44,.97,.94,'#c2242c')}
 ${path(`M${D.X(.3,.9)} ${D.Y(.9)}L${D.X(.52,.52)} ${D.Y(.52)}h12l-9 15h30l-1 5z`,'#fff','opacity=".9"')}${D.t(.72,.6,3.600,'#fff','CARD · CARTRIDGE')}
 ${D.t(-.62,.58,6.500,'#fff','SEGA',it)}${D.t(-.36,.76,9.500,'#fff','MASTER SYSTEM','letter-spacing=".6" textLength="100"')}${D.t(-.66,.89,4,'#e23a2c','Power Base')}${dot(D.X(.08,.86),D.Y(.86),1.500,'#5b1a1a')}${glow('led',D.X(.08,.86),D.Y(.86),1.600,'#ff3a30')}
 ${rect(34,98,44,6,'#000',1)}${rect(34,98,44,1,'#45474e')}${txt(56,110,3,'#8d9097','SEGA CARD')}${part('power',rect(92,98,16,8,'#33353a',1.500)+rect(92,98,16,1.200,'#6b6f78',.6))}${rect(114,98,16,8,'#33353a',1.500)}${txt(100,111,2.800,'#8d9097','POWER')}${txt(122,111,2.800,'#8d9097','RESET')}${[148,180].map(x=>path(`M${x} 97h25l-3 12h-19z`,'#000')+many(5,i=>dot(x+5.500+i*3.500,101,.9,'#c9ccd3'))+many(4,i=>dot(x+7+i*3.500,105,.9,'#c9ccd3'))).join('')}`)}
 ${clip(u+'c','M0-90h240V48H0z',part('cart',`${path('M-30-44h60q3 0 3 3V0h-66v-41q0-3 3-3z','#1b1c1f')}${path('M-30-44h60q3 0 3 3v1h-66v-1q0-3 3-3z','#4a4c53')}${many(5,i=>rect(-28,-39+i*2.400,56,1,'#0a0b0c'))}${rect(-27,-26,54,22,'#c2242c',1)}${many(6,i=>rect(-27+i*9,-26,.6,22,'#fff',0,'opacity=".3"'))}${rect(-27,-19,54,.6,'#fff',0,'opacity=".3"')}${rect(-27,-11,54,.6,'#fff',0,'opacity=".3"')}<text data-game data-label="-27 -26 54 22" y="-12.500" font-size="6" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>`))}`,
 pose(p,t){drop(p,t,120,-24,30,57);at(p.all,`translate(0 ${thud(t)})`);at(p.power,`translate(0 ${bump(t,1.900,2.200)*1.500})`);op(p.led,q(t,2.050,2.200))}}}

{N.gameGear={crop:[8,18,224,112],d:2.4,draw:u=>`${shade(120,126,102,4)}
 ${part('cart',`${path('M-26-4h52V34h-52z','#232428')}${rect(-22,0,44,16,'#c2342f',1)}<text data-game y="10" font-size="6" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>`)}
 ${path('M40 34h160q14 0 20 12 8 16 8 34t-8 32q-5 10-20 10-14 0-24-5H64q-10 5-24 5-15 0-20-10-8-14-8-32t8-34q6-12 20-12z','#0f1012')}${path('M40 33h160q14 0 20 12 8 16 8 33t-8 31q-5 10-20 10-14 0-24-5H64q-10 5-24 5-15 0-20-10-8-14-8-31t8-33q6-12 20-12z','#2b2c31')}${path('M40 33h160q14 0 20 12l1 2.500Q214 35 200 35H40q-14 0-21 12.500L20 45q6-12 20-12z','#fff','opacity=".3"')}
 ${path('M66 38h108q6 0 6 6v58q0 6-6 6H66q-6 0-6-6V44q0-6 6-6z','#0c0d0f')}${rect(80,45,80,54,'#4a4e4a',1)}${part('segalogo',`${rect(80,45,80,54,'#fff',1)}<g clip-path="url(#${u}s)"><text data-p="word" x="120" y="77" font-size="20" font-weight="900" font-style="italic" text-anchor="middle" fill="#1f56c9" ${F}>SEGA</text></g><clipPath id="${u}s"><rect x="80" y="45" width="80" height="54"/></clipPath>`,'opacity="0"')}
 ${txt(108,105.500,5,'#e8e9ec','GAME GEAR','letter-spacing=".5"')}${rect(140,101,16,1.600,'#e23a2c')}${rect(140,103.200,16,1.600,'#4fae4f')}${rect(140,105.400,16,1.600,'#2f63c9')}
 ${dot(36,70,16,'#1b1c1f')}${dot(36,70,14.500,'#0c0d0f')}${dot(36,70,13,'#33353a')}${pad(36,70,10,'#17181b')}
 ${dot(192,82,8,'#0c0d0f')}${dot(192,81,7,'#3a3c42')}${txt(192,83.500,6.500,'#c9ccd3','1')}${dot(210,69,8,'#0c0d0f')}${dot(210,68,7,'#3a3c42')}${txt(210,70.500,6.500,'#c9ccd3','2')}
 ${rect(188,48,18,6,'#2f63c9',3)}${rect(188,48,18,1.500,'#7fa6f0',1)}${txt(197,46,3.400,'#8fb0ff','START')}${SEGA(36,47,7,'#e8e9ec')}${dot(56,42,1.500,'#5b1a1a')}${glow('led',56,42,1.500,'#ff3a30')}${many(5,i=>rect(29+i*3.500,98,1.700,9,'#0c0d0f',.8))}`,
 pose(p,t){at(p.cart,`translate(120 ${mix(mix(-44,-6,q(t,.1,.550,out)),40,q(t,.750,1.050,inn))})`);op(p.cart,q(t,.05,.2));op(p.led,q(t,1.250,1.350));op(p.segalogo,q(t,1.350,1.500));at(p.word,`translate(${mix(-90,0,q(t,1.500,2.200,out))} 0)`)}}}
return N})());

// ---------- Atari and the rest ----------
Object.assign(DRAWINGS,(()=>{
const N={};
const fuji=(x,y,k,c)=>`<g transform="translate(${x} ${y}) scale(${k})" fill="${c}"><path d="M-1.200-8h2.400V8h-2.400zM-2.400-8v5Q-3 5-9 8V5.500Q-4 3-4-8zM2.400-8v5Q3 5 9 8V5.500Q4 3 4-8z"/></g>`;
const wood=(u,x,y,w,h,o='')=>`<linearGradient id="${u}w" x2="0" y2="1"><stop stop-color="#8a5630"/><stop offset=".5" stop-color="#6e4021"/><stop offset="1" stop-color="#54301a"/></linearGradient><g ${o}>${rect(x,y,w,h,`url(#${u}w)`,1)}${many(6,i=>line(`M${x+2} ${y+(i+.6)*h/6.300}q${w*.2} ${i%2?1.600:-1.600} ${w*.45} 0t${w*.52} ${i%2?-.8:.8}`,i%2?'#3f2210':'#a06a3e',.6,'opacity=".6"'))}</g>`;

{const D=deck(84,100,36,88);
N.atari2600={tf:'translate(14.4 20) scale(.88)',crop:[22,46,196,96],d:3,draw:u=>`${shade(120,122,104)}${part('all',`
 ${D.q(-1,.36,1,1,'#1d1c1b',2)}${D.ribs(-.99,.99,.42,.96,9,'#0c0b0b',1.500)}${D.ribs(-.99,.99,.4,.94,9,'#3a3836',.5)}
 ${path(`M${D.X(-1,0)} ${D.Y(0)-6}h${2*84}L${D.X(1,.36)} ${D.Y(.36)}H${D.X(-1,.36)}z`,'#262423')}${rect(D.X(-1,0),D.Y(0)-6,168,1.300,'#57534f')}
 ${D.q(-.44,.02,.44,.3,'#0c0b0b',2)}${D.q(-.36,.07,.36,.2,'#000')}${D.q(-1,.345,1,.375,'#d8641f')}
 ${[-.86,-.62,.62,.86].map((u,i)=>`${D.q(u-.035,.02,u+.035,.26,'#0c0b0b',1)}<g data-p="s${i}">${rect(D.X(u,.12)-2,D.Y(.12)-9,4,11,'#b9bcc2',1.500)}${rect(D.X(u,.12)-2,D.Y(.12)-9,1.400,11,'#fff',.7)}</g>`).join('')}${[['POWER',-.86],['TV TYPE',-.62],['SELECT',.62],['RESET',.86]].map(([s,u])=>D.t(u,.33,2.800,'#d8a06a',s)).join('')}
 ${path('M19 88h202v26q0 4-4 4H23q-4 0-4-4z','#141312')}${wood(u,24,92,192,20)}${rect(19,88,202,1.200,'#57534f')}${fuji(42,102,.7,'#f0e2cf')}${txt(74,104.800,8.500,'#f0e2cf','ATARI','letter-spacing="1.200"')}${txt(174,104.500,4.600,'#f0e2cf','VIDEO COMPUTER SYSTEM','letter-spacing=".3"')}`)}
 ${clip(u+'c','M0-90h240V44H0z',part('cart',`${path('M-31-46h62V0h-62z','#232221')}${path('M-31-46h62v2h-62z','#57534f')}${many(9,i=>rect(-29+i*6.800,-43,4,3,'#0c0b0b'))}${rect(-28,-38,56,32,'#e8622a',1)}${path('M-28-22h56V-7a1 1 0 0 1-1 1h-54a1 1 0 0 1-1-1z','#f2b03a')}${path('M-28-22q14-8 28 0t28 0v5q-14 8-28 0t-28 0z','#2f8f6b')}<text data-game y="-28" font-size="6.200" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>${fuji(0,-11,.42,'#fff')}`))}`,
 pose(p,t){drop(p,t,120,-24,28,54);at(p.all,`translate(0 ${thud(t)})`);at(p.s0,`translate(0 ${q(t,1.900,2.020,out)*6})`);at(p.s3,`translate(0 ${bump(t,2.350,2.650)*6})`)}}}

{const D=deck(86,102,30,96);
N.atari5200={tf:'translate(14.4 20) scale(.88)',crop:[20,42,200,100],d:2.900,draw:u=>`${shade(120,121,106)}${part('all',`${D.q(-1,0,1,1,'#1b1b1d',3)}${D.ribs(-.98,.98,.05,.5,9,'#0a0a0b',1.600)}${D.ribs(-.98,.98,.035,.485,9,'#38383c',.5)}
 ${D.q(-.4,.1,.4,.36,'#232326',2)}${D.q(-.32,.17,.32,.29,'#000',1)}${D.q(-1,.56,1,.86,'#c3c6cb')}${D.q(-1,.56,1,.585,'#eef0f2')}${D.q(-1,.84,1,.86,'#8d9097')}
 ${D.t(-.63,.76,9,'#232326','ATARI','letter-spacing="1.600"')}${D.t(-.26,.76,9,'#c2342f','5200','letter-spacing=".6"')}${fuji(D.X(-.93,.71),D.Y(.71),.6,'#232326')}${D.t(.52,.76,4.200,'#5a5c62','SUPERSYSTEM','letter-spacing="1"')}${part('power',D.q(.82,.64,.92,.78,'#c2342f',1.500))}
 ${path('M16.500 96h207l-4 15q-1 7-8 7H28.500q-7 0-8-7z','#101012')}${rect(17,96,206,1.200,'#45454a')}${many(4,i=>rect(66+i*28,101,22,8,'#000',1.500)+rect(69+i*28,103.500,16,3,'#33333a',.6))}${dot(206,105,1.700,'#5b1a1a')}${glow('led',206,105,1.700,'#ff3a30')}`)}
 ${clip(u+'c','M0-90h240V45H0z',part('cart',`${path('M-33-46h66l-2 46h-62z','#1b1b1d')}${rect(-33,-46,66,1.600,'#5a5a60')}${rect(-28,-40,56,33,'#c3c6cb',1.500)}${rect(-26,-32,52,23,'#2f3f9b',1)}${path('M-26-20q13-7 26 0t26 0v10a1 1 0 0 1-1 1h-50a1 1 0 0 1-1-1z','#e8a01f')}<text data-game y="-24" font-size="6" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>${txt(0,-34.300,4.500,'#c2342f','ATARI 5200')}`))}`,
 pose(p,t){drop(p,t,120,-24,28,56);at(p.all,`translate(0 ${thud(t)})`);at(p.power,`translate(0 ${bump(t,1.900,2.150)*1.500})`);op(p.led,q(t,2,2.200))}}}

{const D=deck(82,98,40,88);
N.atari7800={tf:'translate(14.4 20) scale(.88)',crop:[22,50,196,88],d:2.900,draw:u=>`${shade(120,119,102)}${part('all',`${D.q(-1,0,1,1,'#17171a',3)}${D.q(-.98,.02,.98,.06,'#38383c')}${D.q(-.38,.12,.38,.44,'#232326',2)}${D.q(-.32,.2,.32,.36,'#000',1)}
 ${D.q(-1,.56,1,.9,'#b9bcc2')}${D.q(-1,.56,1,.58,'#eef0f2')}${['#c2342f','#e8762a','#f2c230','#4fae4f','#2f63c9'].map((c,i)=>D.q(-1,.9+i*.018,1,.918+i*.018,c)).join('')}
 ${fuji(D.X(-.88,.73),D.Y(.73),.62,'#17171a')}${D.t(-.63,.79,8.500,'#17171a','ATARI','letter-spacing="1"')}${D.t(-.34,.79,8.500,'#c2342f','7800')}${D.t(.02,.77,3.200,'#5a5c62','PRO SYSTEM')}
 ${[.3,.48,.66,.84].map((u,i)=>part('k'+i,D.q(u-.065,.65,u+.065,.8,i?'#5a5c62':'#c2342f',1.500)+D.q(u-.06,.65,u+.06,.68,'#fff',0,'opacity=".3"'))).join('')}
 ${path('M20.500 88h199l-3 22q-1 6-7 6H30.500q-6 0-7-6z','#0f0f11')}${[36,170].map(x=>path(`M${x} 95h30l-4 13h-22z`,'#000')+many(5,i=>dot(x+7+i*4,100,1,'#c9ccd3'))+many(4,i=>dot(x+9+i*4,104,1,'#c9ccd3'))).join('')}${dot(120,102,1.700,'#5b1a1a')}${glow('led',120,102,1.700,'#ff3a30')}`)}
 ${clip(u+'c','M0-90h240V52H0z',part('cart',`${path('M-31-44h62V0h-62z','#232326')}${rect(-31,-44,62,1.800,'#5a5a60')}${rect(-27,-38,54,31,'#c3c6cb',1)}${rect(-27,-33,54,26,'#7a2a8f',1)}${path('M-27-18l14-9 12 8 14-10 14 9v12a1 1 0 0 1-1 1h-52a1 1 0 0 1-1-1z','#2fa0b8')}<text data-game y="-25" font-size="5.800" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>`))}`,
 pose(p,t){drop(p,t,120,-24,30,61);at(p.all,`translate(0 ${thud(t)})`);at(p.k0,`translate(0 ${bump(t,1.900,2.150)*1.500})`);op(p.led,q(t,2,2.200))}}}

N.lynx={tf:'translate(12 6) scale(.9)',crop:[12,28,216,94],d:1.3,draw:u=>`${shade(120,132,106,4)}${part('unit',`${path('M22 34h196q14 0 14 16v50q0 16-14 16h-52l-6-6H80l-6 6H22q-14 0-14-16V50q0-16 14-16z','#2b2b2f')}${path('M22 32h196q14 0 14 16v50q0 16-14 16h-52l-6-6H80l-6 6H22q-14 0-14-16V48q0-16 14-16z','#4b4c52')}${path('M22 32h196q14 0 14 16v1.500q0-15.500-14-15.500H22Q8 34 8 49.500V48q0-16 14-16z','#fff','opacity=".35"')}
 ${rect(68,38,104,66,'#232326',4)}${rect(77,43,86,52,'#555a5e',1)}${screen(77,43,86,52,'lynx')}${`<text x="120" y="102.500" font-size="6.500" font-weight="900" font-style="italic" text-anchor="middle" fill="#f2802a" letter-spacing="1.200" ${F}>LYNX</text>`}
 ${dot(38,72,20,'#3a3b40')}${dot(38,72,18,'#17171a')}${path('M38 56q6 0 6 5v5h5q5 0 5 6t-5 6h-5v5q0 5-6 5t-6-5v-5h-5q-5 0-5-6t5-6h5v-5q0-5 6-5z','#2f3035')}${path('M38 56q6 0 6 5v1q0-4.500-6-4.500T32 62v-1q0-5 6-5z','#fff','opacity=".25"')}
 ${[[190,52],[212,46],[190,96],[212,102]].map(([x,y],i)=>dot(x,y,7.500,'#17171a')+dot(x,y-.8,6.500,'#2f3035')+txt(x,y+1.800,6,'#f2802a','BAAB'[i])).join('')}${[62,72,82].map((y,i)=>rect(178,y,20,5.500,'#17171a',2.700)+rect(203,y+1.500,18,2.500,['#8d9097','#8d9097','#8d9097'][i],1)).join('')}${txt(38,46,4.600,'#c9ccd3','ATARI','letter-spacing=".8"')}${fuji(38,40,.36,'#c9ccd3')}${dot(60,102,1.600,'#5b1a1a')}${glow('led',60,102,1.600,'#ff3a30')}`)}`,
 pose(p,t){op(p.led,q(t,.2,.35));lights(p,t,.550)}};

{const D=deck(66,84,40,92);
N.jaguar={tf:'translate(14.4 20) scale(.88)',crop:[22,48,196,90],d:2.4,draw:u=>`${shade(120,121,102)}${part('all',`${path('M64 38q56-9 112 0 34 4 42 38 5 22-6 34-6 7-20 7H48q-14 0-20-7-11-12-6-34 8-34 42-38z','#0f0f11')}${path('M64 36q56-9 112 0 34 4 42 36 3 14-2 20-96 14-192 0-5-6-2-20 8-32 42-36z','#2b2b2f')}${path('M64 36q56-9 112 0 34 4 42 36l.3 1.500Q210 42 176 38.500q-56-9-112 0Q30 42 21.700 73.500L22 72q8-32 42-36z','#fff','opacity=".28"')}
 ${path('M70 41q50-8 100 0l3 14q-53-6-106 0z','#17171a')}${path('M84 44q36-5 72 0l1 5q-37-4-74 0z','#000')}
 ${path('M58 60q62-8 124 0l8 26q-70 9-140 0z','#1b1b1e')}<g transform="translate(120 80) scale(1 .8)"><text font-size="21" font-weight="900" font-style="italic" text-anchor="middle" fill="#d8281f" letter-spacing="-.4" ${F}>JAGUAR</text>${many(4,i=>path(`M${-46+i*2} ${-9+i*4}l${92-i*5}-3-${88-i*4} 4z`,'#1b1b1e'))}</g>
 
 ${dot(40,80,7,'#0f0f11')}${part('power',dot(40,79.500,5.800,'#c2242c')+path('M35 77.500a5.800 5.800 0 0 1 10 0q-5-2-10 0z','#ff8a80'))}${glow('led',40,79.500,6.500,'#ff3a30')}${txt(40,70,3.200,'#8d9097','POWER')}${fuji(200,80,.5,'#8d9097')}
 ${[72,132].map(x=>rect(x,103,36,8,'#000',2)+rect(x+4,105.500,28,3,'#33333a',.8)).join('')}${txt(120,115,4,'#8d9097','ATARI   64-BIT INTERACTIVE MULTIMEDIA SYSTEM')}`)}
 ${clip(u+'c','M0-90h240V46.500H0z',part('cart',`${path('M-28-42h4a5 5 0 0 1 9 0h30a5 5 0 0 1 9 0h4q3 0 3 3V0h-62v-39q0-3 3-3z','#232326')}${rect(-27,-33,54,29,'#0c0c0e',1.500)}${path('M-27-16l18-12 14 9 22-12v26a1 1 0 0 1-1 1h-52a1 1 0 0 1-1-1z','#a81f18')}<text data-game y="-23" font-size="5.800" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>`))}`,
 pose(p,t){drop(p,t,120,-24,30,58);at(p.all,`translate(0 ${thud(t)})`);at(p.power,`translate(0 ${bump(t,1.850,2.100)})`);op(p.led,q(t,2,2.200)*.45)}}}

{const D=deck(82,98,42,96);
N.turboGrafx16={crop:[12,24,216,100],d:3,draw:u=>`${shade(120,120,102)}${boxed(D,82,98,42,96,117,['#1f1f22','#141416','#45454a'])}
 ${path(`M${D.X(-1,0)} ${D.Y(0)-10}h164L${D.X(1,.4)} ${D.Y(.4)}v4H${D.X(-1,.4)}v-4z`,'#0f0f11')}${path(`M${D.X(-1,0)} ${D.Y(0)-10}h164L${D.X(1,.4)} ${D.Y(.4)}H${D.X(-1,.4)}z`,'#2b2b2f')}${rect(D.X(-1,0),D.Y(0)-10,164,1.300,'#5a5a60')}${many(16,i=>line(`M${46+i*9.900} 35l${(i-7.500)*.7} 22`,'#0f0f11',1))}
 ${`<linearGradient id="${u}g"><stop stop-color="#f2802a"/><stop offset="1" stop-color="#f2c230"/></linearGradient>`}${D.t(-.42,.72,10,`url(#${u}g)`,'TurboGrafx-16',`${it} letter-spacing=".3"`)}${D.t(-.42,.86,3.600,'#8d9097','ENTERTAINMENT SUPERSYSTEM','letter-spacing=".8"')}
 ${D.q(.26,.56,.72,.98,'#0c0c0e',2)}${path(`M${D.X(.42,.98)} ${D.Y(.98)}a10 5 0 0 1 20 0z`,'#33333a')}${rect(D.X(.28,.62),D.Y(.6),44,1.500,'#000')}
 ${D.q(.8,.5,.92,.96,'#0c0c0e',1.500)}${part('power',D.q(.81,.76,.91,.94,'#c9ccd3',1))}${D.t(.86,.47,3,'#8d9097','ON')}
 ${rect(38,102,30,9,'#000',4)}${dot(53,106.500,3,'#33333a')}${txt(53,99.600,2.800,'#8d9097','')}${txt(178,109,6,'#c9ccd3','NEC','letter-spacing="1"')}${glow('led',D.X(.96,.6),D.Y(.6),1.300,'#5df07a')}
 ${clip(u+'c',`M0 ${D.Y(.61)}h240V190H0z`,part('card',`${path('M-20-24h40l3 26q0 2-2 2h-42q-2 0-2-2z','#f0f1f3')}${path('M-18.500-14h37l1.700 13h-40.400z','#e8762a')}${path('M-18-9q9-5 18 0t18 0l1 8h-38z','#2f63c9')}<text data-game data-label="-19 -14 38 13" y="-9" font-size="4.800" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>${txt(0,-17,3.400,'#232326','TURBOCHIP')}`))}`,
 pose(p,t){const s=q(t,.05,.5,out),d=q(t,.85,1.350,io);at(p.card,`translate(${D.X(.5,.8)} ${mix(mix(164,126,s),D.Y(.93),d)})`);op(p.card,q(t,.03,.15));at(p.power,`translate(0 ${-q(t,1.700,1.850,out)*10})`);op(p.led,q(t,1.950,2.100))}}}

{const D=deck(84,102,44,96);
N.neoGeo={tf:'translate(19.2 28) scale(.84)',crop:[22,56,196,82],d:3.100,draw:u=>`${shade(120,119,106)}${part('all',`${D.q(-1,0,1,1,'#1b1b1e',3)}${D.q(-.98,.02,.98,.05,'#45454a')}${D.q(-.6,.06,.6,.34,'#0c0c0e',2)}${D.q(-.54,.12,.54,.26,'#000')}
 ${D.q(-.97,.44,.97,.46,'#c9a648')}${`<linearGradient id="${u}g" x2="0" y2="1"><stop stop-color="#fbeaa0"/><stop offset=".55" stop-color="#d8aa3a"/><stop offset="1" stop-color="#8f6a1c"/></linearGradient>`}<g transform="translate(120 ${D.Y(.78)}) scale(1 .72)"><text font-size="21" font-weight="900" text-anchor="middle" fill="url(#${u}g)" letter-spacing="1.500" style="font-family:Georgia,'Times New Roman',serif">NEO·GEO</text></g>${D.t(0,.92,3.800,'#c9a648','ADVANCED ENTERTAINMENT SYSTEM','letter-spacing="1"')}
 ${D.e(-.8,.68,.1,.15,'#0c0c0e')}${D.e(-.8,.66,.09,.13,'#33333a')}${D.e(.72,.7,.07,.1,'#0c0c0e')}${part('power',D.e(.72,.68,.062,.09,'#5a5a60'))}${D.e(.88,.7,.07,.1,'#0c0c0e')}${D.e(.88,.68,.062,.09,'#5a5a60')}${D.t(.72,.86,2.800,'#8d9097','POWER')}${D.t(.88,.86,2.800,'#8d9097','RESET')}
 ${path('M17 96h206l-6 14q-2 6-8 6H31q-6 0-8-6z','#0f0f11')}${rect(17,96,206,1.200,'#45454a')}${[60,140].map(x=>rect(x,101,40,9,'#000',2)+rect(x+4,103.500,32,4,'#33333a',1)).join('')}${dot(200,105,1.700,'#5b1a1a')}${glow('led',200,105,1.700,'#ff3a30')}`)}
 ${clip(u+'c','M0-120h240V54H0z',part('cart',`${path('M-50-58h100q3 0 3 3V0H-53v-55q0-3 3-3z','#232326')}${path('M-50-58h100q3 0 3 3v1.500h-106V-55q0-3 3-3z','#5a5a60')}${rect(-46,-51,92,42,'#0c0c0e',1.500)}${path('M-46-28q23-14 46-3t46-5v26a1.500 1.500 0 0 1-1.500 1.500h-89a1.500 1.500 0 0 1-1.500-1.500z','#c2342f')}${path('M-46-18q23-9 46 0t46-3v11a1.500 1.500 0 0 1-1.500 1.500h-89a1.500 1.500 0 0 1-1.500-1.500z','#e8a01f')}<text data-game y="-36" font-size="9" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>${txt(0,-3,4,'#c9a648','NEO·GEO  330 MEGA')}`))}`,
 pose(p,t){drop(p,t,120,-30,28,64);at(p.all,`translate(0 ${thud(t)})`);at(p.power,`translate(0 ${bump(t,2.050,2.300)*1.200})`);op(p.led,q(t,2.150,2.350))}}}

{const D=deck(82,98,34,72);
N.threeDO={crop:[12,22,216,102],d:3.700,draw:u=>`${shade(120,121,102)}${boxed(D,82,98,34,72,118,['#2f3035','#1d1e21','#5a5c62'])}${D.slats(-.7,.7,.2,.6,24,'#1b1c1f',1.500)}
 ${rect(21,82,198,2,'#0c0d0f')}${rect(21,80,198,2,'#c9a648')}${txt(50,79,5.600,'#c9ccd3','Panasonic','style="font-weight:700"')}
 ${rect(58,86,124,13,'#0c0d0f',1.500)}${`<g transform="translate(200 95)">${path('M0-8l8 5v8l-8 5-8-5v-8z','#2f63c9')}${path('M0-8l8 5-8 5-8-5z','#e8a01f')}${path('M0 2v8l8-5v-8z','#c2342f')}</g>`}${txt(200,112,6,'#e8e9ec','3DO')}
 ${part('power',rect(28,88,16,8,'#45474e',1.500)+rect(28,88,16,1.200,'#8d9097',.6))}${txt(36,102,3,'#8d9097','POWER')}${rect(28,107,34,3,'#0c0d0f',1.500)}${txt(120,110,4.600,'#c9a648','R·E·A·L  INTERACTIVE MULTIPLAYER','letter-spacing=".6"')}${dot(50,92,1.500,'#5b1a1a')}${glow('led',50,92,1.500,'#5df07a')}
 ${clip(u+'c','M0 86h240V210H0z',part('tray',`${trayArt(74,['#33353a'],['#f2c98f','#8fb0ff'])}${path('M-61 0h122v12h-122z','#26272b')}${rect(-61,0,122,1.200,'#5a5c62')}${txt(0,8,4,'#8d9097','COMPACT DISC')}`))}${trayAir(74,['#f2c98f','#8fb0ff'])}`,
 pose(p,t){at(p.power,`translate(0 ${bump(t,0,.2)})`);op(p.led,q(t,.1,.25));trayPose(p,t,120,86.500,44,74)}}}

/** A phone-like keypad controller with a disc or a knob. */
const keypad=(x,y,w,c,k,n=4)=>many(n,r=>many(3,i=>rect(x+i*w/3+.6,y+r*(w/3.300)+.5,w/3-1.200,w/3.300-1.100,c,.8)+txt(x+(i+.5)*w/3,y+(r+.68)*(w/3.300),w/7.500,k,['1','2','3','4','5','6','7','8','9','C','0','E'][r*3+i])));
{const D=deck(86,102,36,94);
N.intellivision={crop:[12,34,196,86],d:1.900,draw:u=>`${shade(114,121,104)}<g transform="translate(-6 0)">${part('all',`${D.q(-1,0,1,1,'#3a2a20',3)}${D.q(-.98,.02,.98,.05,'#7a5f4a')}${D.q(-.98,.05,-.0,.0,'#3a2a20')}
 ${D.q(-.94,.08,-.38,.96,'#1b1512',2)}${D.q(.02,.08,.58,.96,'#1b1512',2)}${D.q(-.3,.1,-.06,.96,'#2b1f18',1)}${D.q(.66,.1,.96,.96,'#2b1f18',1)}
 ${D.t(-.18,.26,3.400,'#d6b25e','MATTEL')}${D.t(.81,.26,3.400,'#d6b25e','POWER')}${D.q(.72,.36,.9,.5,'#d6b25e',1)}${part('power',D.q(.725,.37,.8,.49,'#f7f0dc',.6))}${D.q(.72,.66,.9,.8,'#c9b48a',1.500)}${D.t(.81,.9,3,'#d6b25e','RESET')}
 ${path('M17 94h206v18q0 6-6 6H23q-6 0-6-6z','#2b1f18')}${wood(u,17,97,206,15)}${rect(17,94,206,1.200,'#d6b25e')}${rect(70,99.500,100,10,'#2b1f18',1)}${txt(120,107,6.500,'#e8cf8a','INTELLIVISION','letter-spacing="1.500"')}`)}
 ${[['l',D.X(-.66,.5)],['r',D.X(.3,.5)]].map(([k,x])=>`${line(`M${x} 48${many(7,i=>`q${i%2?-7:7} 1.500 0 3`)}`,'#1b1512',1.600)}${part(k,`<g transform="translate(${x} 40) scale(1 .8)">${rect(-17,-3,34,66,'#16110e',4)}${rect(-17,-3,34,1.500,'#7a5f4a',1)}${rect(-14.500,1,29,35,'#d6b25e',1.500)}${keypad(-13,2.500,26,'#2b1f18','#e8cf8a')}${dot(0,50,11,'#0c0908')}${part(k+'d',dot(0,50,10,'#c99f45')+dot(0,50,7.500,'#e2c070')+dot(0,46,1.300,'#8f6a1c'))}${rect(-19,8,2.500,8,'#c99f45',1)}${rect(16.500,8,2.500,8,'#c99f45',1)}</g>`)}`).join('')}
 ${clip(u+'c','M221 0h80v150h-80z',part('cart',`${path('M0-13h42q3 0 3 3v20q0 3-3 3H0z','#1b1512')}${rect(0,-13,43,1.500,'#7a5f4a')}${path('M6-10h30v20H6z','#2f63c9')}${path('M6 0q8-6 15 0t15 0v10H6z','#e8762a')}<text data-game data-label="6 -10 30 20" x="21" y="-3" font-size="4.600" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>`))}</g>`,
 tf:'translate(6 10) scale(.86)',pose(p,t){const s=q(t,.05,.5,out),d=q(t,.85,1.250,io);at(p.cart,`translate(${mix(mix(286,228,s),188,d)} 80)`);op(p.cart,q(t,.05,.15));at(p.all,`translate(${-bump(t,1.180,1.450)*1.500} 0)`);at(p.power,`translate(${q(t,1.550,1.700,out)*7} 0)`);}}}

{const D=deck(86,102,34,94);
N.colecoVision={tf:'translate(14.4 20) scale(.88)',crop:[20,44,200,96],d:2.200,draw:u=>`${shade(120,121,106)}${part('all',`${D.q(-1,0,1,1,'#1b1b1e',3)}${D.q(-.98,.02,.98,.05,'#45454a')}
 ${D.q(-.96,.08,.18,.98,'#0c0c0e',2)}${D.q(.24,.1,.96,.42,'#26262a',1.500)}${D.q(.34,.17,.86,.32,'#000',1)}${D.t(.6,.5,3,'#8d9097','CARTRIDGE')}
 ${D.q(.24,.58,.96,.72,'#c3c6cb',1)}${D.t(.6,.695,5.600,'#17171a','<tspan fill="#c2342f">C</tspan><tspan fill="#e8762a">O</tspan><tspan fill="#d6a51f">L</tspan><tspan fill="#3f9b4a">E</tspan><tspan fill="#2f63c9">C</tspan><tspan fill="#7a3fa8">O</tspan>VISION','letter-spacing=".5"')}
 ${D.q(.28,.8,.5,.93,'#5a5a60',1)}${part('power',D.q(.285,.81,.38,.92,'#e8e9ec',.6))}${D.q(.68,.8,.9,.93,'#5a5a60',1.500)}${D.t(.6,.9,3,'#8d9097','OFF·ON')}
 ${path('M17 94h206v17q0 7-7 7H24q-7 0-7-7z','#0f0f11')}${rect(17,94,206,1.200,'#45454a')}${txt(192,109,4.600,'#8d9097','COLECO','letter-spacing="1"')}${rect(26,101,120,4,'#000',1)}`)}
 ${[['l',D.X(-.7,.5)],['r',D.X(-.1,.5)]].map(([k,x])=>part(k,`<g transform="translate(${x} 41) scale(1 .8)">${rect(-17,-2,34,64,'#26262a',4)}${rect(-17,-2,34,1.500,'#5a5a60',1)}${rect(-14,26,28,33,'#0c0c0e',1.500)}${keypad(-13,27,26,'#c3c6cb','#17171a')}${dot(0,12,10,'#0c0c0e')}${part(k+'k',dot(0,12,7.500,'#3a3a40')+dot(-1,10.500,5,'#5a5a60'))}${rect(-19,8,2.500,10,'#c2342f',1)}${rect(16.500,8,2.500,10,'#c2342f',1)}</g>`)).join('')}
 ${clip(u+'c','M0-90h240V49H0z',part('cart',`${path('M-25-40h50l2 4V0h-54v-36z','#1b1b1e')}${path('M-25-40h50l1 2h-52z','#5a5a60')}${rect(-23,-33,46,28,'#c3c6cb',1)}${rect(-23,-27,46,22,'#17171a',1)}${['#c2342f','#e8762a','#f2c230','#3f9b4a','#2f63c9'].map((c,i)=>rect(-23,-13+i*1.600,46,1.600,c)).join('')}<text data-game data-label="-23 -33 46 20" y="-17" font-size="5.600" font-weight="800" text-anchor="middle" fill="#fff" ${F}></text>`))}`,
 pose(p,t){drop(p,t,D.X(.6,.24),-24,28,58);at(p.all,`translate(0 ${thud(t)})`);at(p.power,`translate(${q(t,1.850,2,out)*9} 0)`);}}}

{const D=deck(94,108,58,112);
const rows=[[16,0],[15,.02],[15,.0],[14,.03]],text='LOAD"*",8,1',at0=text.split('').map((_,i)=>[(i*7+3)%4,(i*5+2)%13]);
N.commodore64={crop:[4,46,232,86],d:4,draw:u=>`${shade(120,134,112)}${D.q(-1,0,1,1,'#b9ab93',3)}${path('M10.500 112h219v14q0 8-8 8H18.500q-8 0-8-8z','#a39479')}${path('M10.500 112h219v2h-219z','#cfc3ad')}${D.q(-.99,.0,.99,.03,'#d8cdb8')}
 ${D.q(-.97,.07,.97,.2,'#a99b83')}${rect(D.X(-.92,.09),D.Y(.09),52,6.500,'#d8cdb8',.8)}${['#c2342f','#e8762a','#f2c230','#3f9b4a','#2f63c9'].map((c,i)=>rect(D.X(-.92,.09)+42,D.Y(.09)+1+i*.9,8,.9,c)).join('')}${`<text x="${D.X(-.92,.09)+20}" y="${D.Y(.09)+4.900}" font-size="4.800" font-weight="700" text-anchor="middle" fill="#4a4034" ${F}>commodore 64</text>`}
 ${D.slats(.1,.7,.09,.18,26,'#8a7d66',1)}${dot(D.X(.88,.13),D.Y(.13),1.800,'#5b1a1a')}${glow('led',D.X(.88,.13),D.Y(.13),1.700,'#ff3a30')}${D.t(.78,.16,3,'#4a4034','POWER')}
 ${D.q(-.9,.26,.7,.96,'#2b2018',2)}${D.q(.76,.26,.94,.96,'#2b2018',2)}
 ${rows.map(([n,o],r)=>many(n,i=>{const a=-.885+o,w=(1.570-o)/n,v=.285+r*.135;return part('k'+r+'_'+i,D.q(a+i*w+.006,v,a+(i+1)*w-.006,v+.115,'#4a382b',.6)+D.q(a+i*w+.018,v+.008,a+(i+1)*w-.018,v+.075,'#6b5443',.6))})).join('')}
 ${part('space',D.q(-.6,.84,.34,.94,'#4a382b',.6)+D.q(-.59,.845,.33,.9,'#6b5443',.6))}${many(4,i=>D.q(.775,.29+i*.17,.925,.42+i*.17,'#9a8a72',.8)+D.q(.785,.295+i*.17,.915,.375+i*.17,'#b9ab93',.6)+D.t(.85,.36+i*.17,3,'#2b2018','f'+(i*2+1)))}
 ${part('tv',`${rect(66,3,108,48,'#6a62c8',3)}${rect(72,8,96,38,'#3a32a0',1)}<text x="120" y="15" font-size="4.300" text-anchor="middle" fill="#8f88ee" style="font-family:ui-monospace,Menlo,monospace">**** COMMODORE 64 BASIC V2 ****</text><text x="76" y="24" font-size="4.300" fill="#8f88ee" style="font-family:ui-monospace,Menlo,monospace">READY.</text><text data-p="type" x="76" y="30" font-size="4.300" fill="#8f88ee" style="font-family:ui-monospace,Menlo,monospace"></text><text data-p="then" x="76" y="38" font-size="4.300" fill="#8f88ee" style="font-family:ui-monospace,Menlo,monospace">SEARCHING FOR *</text>${rect(0,0,2.600,4.300,'#8f88ee',0,'data-p="cur"')}`,'opacity="0"')}`,
 pose(p,t){op(p.led,q(t,.05,.2));op(p.tv,q(t,.25,.5));at(p.tv,`translate(0 ${mix(10,0,q(t,.25,.6,out))})`);const n=Math.floor(clamp((t-.8)/1.700)*text.length+.001);p.type.textContent=text.slice(0,n);at0.forEach(([r,i],j)=>{const a=.8+j*1.700/text.length;at(p['k'+r+'_'+i],`translate(0 ${bump(t,a,a+.16)*2})`)});at(p.space,`translate(0 ${bump(t,2.700,2.880)*2})`);op(p.then,q(t,2.900,2.950));const done=t>2.900;at(p.cur,`translate(${done?76:76+n*2.590} ${done?40:26.300})`);op(p.cur,(t*2.500|0)%2?0:1)}}}

N.pc={crop:[18,8,204,132],d:2.4,draw:u=>`${shade(104,137,66,4)}${shade(198,137,28,4)}
 ${path('M88 112h32l4 20H84z','#8d9097')}${rect(70,130,68,5,'#aeb3bb',2)}${rect(24,20,144,94,'#17181b',5)}${rect(24,20,144,1.300,'#5a5c62',1)}${rect(29,25,134,82,'#0a0b0d',1.500)}<svg x="29" y="25" width="134" height="82" viewBox="0 0 134 82" overflow="hidden">${part('desk',`<rect width="134" height="82" fill="#2a63b0"/><path d="M0 60q40-30 134-12v34H0z" fill="#4f8fd6"/>${many(4,i=>rect(6,6+i*15,9,9,['#f2c230','#4fae4f','#e8e9ec','#e8573f'][i],1.500))}${rect(0,75,134,7,'#0d1a30',0,'opacity=".7"')}`,'opacity="0"')}</svg>${dot(96,110.500,1.200,'#33353a')}${glow('led',160,110.500,1,'#5df07a')}
 ${rect(176,22,42,113,'#1b1c1f',3)}${path('M179 22h36q3 0 3 3H176q0-3 3-3z','#4a4c53')}${rect(181,32,32,74,'#0a0b0d',2)}${[48,70,92].map((y,i)=>`${dot(197,y,10,'#17181b')}${part('ring'+i,`<circle cx="197" cy="${y}" r="9.300" fill="none" stroke="${['#5fd0ff','#a37bff','#ff6fae'][i]}" stroke-width="1.700"/>`,'opacity=".12"')}<g transform="translate(197 ${y})">${part('fan'+i,many(5,j=>`<path d="M0 0Q5-3 7.600-1.500 6 3 1 1z" fill="#3a3c44" transform="rotate(${j*72})"/>`)+dot(0,0,1.900,'#5a5c62'))}</g>`).join('')}${dot(187,27.500,1.700,'#33353a')}${part('btn',dot(187,27.500,2.600,'#fff','opacity=".9"'),'opacity="0"')}${rect(194,26.500,6,2,'#33353a',.6)}${rect(202,26.500,6,2,'#33353a',.6)}${rect(181,111,32,18,'#141518',1)}${many(6,i=>rect(183,113.500+i*2.600,28,1,'#2b2c31'))}`,
 pose(p,t){op(p.btn,q(t,.1,.25));for(let i=0;i<3;i++){op(p['ring'+i],.12+q(t,.3,.9)*.88);at(p['fan'+i],`rotate(${q(t,.3,2.4,inn)*720})`)}op(p.led,q(t,1,1.1));op(p.desk,q(t,1.300,1.900))}};
return N})());

// ---------- Controllers: shared parts ----------
/** An outline that is the same on both sides: from the middle at the top, down the right, and back up the left. Six numbers are a curve, two a line. */
const sym=(y0,segs,cx=120)=>{const at0=[[0,y0]],n=v=>+v.toFixed(2);let d=`M${cx} ${y0}`;
  for(const s of segs){d+=s.length>2?`C${n(cx+s[0])} ${s[1]} ${n(cx+s[2])} ${s[3]} ${n(cx+s[4])} ${s[5]}`:`L${n(cx+s[0])} ${s[1]}`;at0.push(s.slice(-2))}
  for(let i=segs.length-1;i>=0;i--){const s=segs[i],[x,y]=at0[i];d+=s.length>2?`C${n(cx-s[2])} ${s[3]} ${n(cx-s[0])} ${s[1]} ${n(cx-x)} ${y}`:`L${n(cx-x)} ${y}`}
  return d+'z'};
/** A molded shell: its side below, the top lit from above. */

/** A stick in its well; the cap is a part of its own. */
const stick=(p,x,y,r,{well='#0e0f11',cap='#2b2c31',top='#3a3c42',rim='#4b4d55'}={})=>`${dot(x,y,r*1.280,well)}${part(p,`${dot(x,y+r*.12,r,'#000','opacity=".35"')}${dot(x,y,r,cap)}${dot(x,y,r*.93,rim)}${dot(x,y,r*.86,cap)}${dot(x,y,r*.66,top)}${path(`M${x-r*.6} ${y-r*.2}a${r*.64} ${r*.64} 0 0 1 ${r*1.2} 0 ${r*.75} ${r*.6} 0 0 0 ${-r*1.2} 0z`,'#fff','opacity=".12"')}`)}`;
/** A round button with a letter. */

/** Buttons going down and sticks leaning, each [part, from, to, how far right, how far down]. */
const moves=(p,t,l)=>{const sum={};for(const [k,a,b,x=0,y=1.100] of l){const v=bump(t,a,b),s=sum[k]??=[0,0];s[0]+=x*v;s[1]+=y*v}for(const k in sum)at(p[k],`translate(${sum[k][0]} ${sum[k][1]})`)};
/** The PlayStation signs. */

// ---------- Nintendo controllers ----------
Object.assign(DRAWINGS,(()=>{
const N={};

{const s=sym(47,[[52,46],[75,44,90,60,90,81],[90,102,74,118,52,118],[36,118,32,107,18,107],[0,107]]);
}

{const s=sym(12,[[14,11,20,12,26,15],[29,17,28,23,32,23.5],[40,24,47,23.5,53,26],[65,30,69,41,69,54],[69,74,67,92,63,107],[61,115,50,115,46,107],[43,96,42,87,39,79],[37,71,32,69,29,70],[25,71,24,76,23,82],[19,103,16,117,13,129],[10,140,4,142,0,142]]);
}

{const s=sym(17,[[18,17,36,19,46,24],[60,31,66,43,67,60],[69,77,71,92,71,110],[70,127,56,129,51,117],[47,107,45,99,43,92],[39,99,32,102,25,102],[13,102,8,92,10,82],[11,72,7,67,0,67]]);
}

{const s=sym(24,[[24,24,48,20,62,24],[80,28,92,48,92,72],[92,100,78,120,58,120],[42,120,30,112,0,112]]);
}

{const s=sym(18,[[22,18,40,18,50,23],[62,29,67,42,70,58],[74,78,78,98,76,113],[73,128,59,126,51,112],[46,103,43,95,36,93],[24,91,12,91,0,91]]);
}

{
}
return N})());

// ---------- Nintendo: light guns, cameras, paks and the rest ----------
/** A slot in a machine that a card or pak goes into, from above; what is below its lip is hidden behind it. */

/** A card that waits over the slot and then goes in. */

Object.assign(DRAWINGS,(()=>{
const N={};

// Drawn in the pixels of the photo they come from, then scaled.

return N})());

// ---------- PlayStation and Xbox accessories ----------
Object.assign(DRAWINGS,(()=>{
const N={};
const PS=[['t',0,-1,'#3fb59a'],['o',1,0,'#e0505a'],['x',0,1,'#6f9fe0'],['s',-1,0,'#d886bd']];

/** The four keys of a PlayStation cross. */

const logo=(x,y,k,c)=>`<g transform="translate(${x} ${y}) scale(${k})" fill="${c}"><path d="M-2.500-9l5 1.600q4 1.400 4 5.400 0 4.500-3.500 3.200V-4.500q0-1.600-1.500-1.900V9l-4-1.300z"/><path d="M-3.500 1.500l-5.500 2q-4 2 0 3.300 2.600.7 5.500-.2V4.800l-2.200.6q-2.300 0-.3-1l2.500-.8zM2.500 3.600q6-1.200 8 .6 1.600 1.800-1.800 3L2.500 9.300V7.100l4.700-1.600q1.400-.8-.4-.8l-4.300 1.200z"/></g>`;

{const s=sym(20,[[14,20,24,20,31,19],[36,15,56,13,66,22],[78,38,80,60,86,104],[88,126,80,131,72,130],[60,129,56,118,50,100],[47,89,44,86,38,85],[26,84,12,84,0,84]]);
}

{const s=sym(15,[[16,15,30,15,38,17],[44,14,58,14,63,26],[74,44,80,70,84,102],[86,124,83,132,77,136],[68,132,60,129,56,122],[52,106,50,94,40,88],[26,84,12,84,0,84]]);
}

// ---------- Xbox ----------
const X=(x,y,r,c)=>`<g transform="translate(${x} ${y}) scale(${r/10})"><path d="M-6.500-7Q0-11 6.500-7 3-7.500 0-4.500-3-7.500-6.500-7zM-7.500-6q3 .5 5 3.500-5 5-5.500 9.500-5-6 .5-13zM7.500-6q-3 .5-5 3.500 5 5 5.500 9.500 5-6-.5-13zM0-.5q6 5 6 9-6 4-12 0 0-4 6-9z" fill="${c}"/></g>`;

{const s=sym(20,[[28,17,48,20,59,28],[78,38,84,66,88,98],[90,126,78,135,67,132],[54,129,46,114,37,105],[24,112,10,113,0,113]]);
}
{const s=sym(20,[[20,15,38,17,52,23],[70,31,78,58,84,90],[88,122,76,134,65,130],[52,124,50,106,40,99],[28,92,12,92,0,92]]);
}
{const s=sym(28,[[10,28,16,31,24,29],[42,18,64,22,72,42],[80,64,88,96,85,118],[81,133,64,129,54,113],[45,98,32,94,0,94]]);
}
{const s=sym(18,[[18,18,36,17,48,20],[68,26,76,52,82,86],[88,118,86,134,75,134],[60,134,55,113,47,103],[38,95,22,94,0,94]]);
}

return N})());

// ---------- Sega and Atari accessories ----------
Object.assign(DRAWINGS,(()=>{
const N={};
/** A round Sega cross: a dished disk with a raised cross. */

{const s=sym(34,[[14,34,22,27,38,26],[74,25,92,46,92,78],[93,106,82,121,66,116],[48,110,42,97,26,94],[14,92,8,92,0,92]]);
}

const swirl=(x,y,r,c)=>line(many(34,i=>{const a=i*.42+1,k=r*(1-i/36);return `${i?'L':'M'}${(x+Math.cos(a)*k).toFixed(2)} ${(y+Math.sin(a)*k*.92).toFixed(2)}`}),c,r*.2,'stroke-linecap="round" stroke-linejoin="round"');
{const s=sym(12,[[24,11,46,14,53,28],[72,32,79,46,79,68],[80,92,82,112,74,130],[70,138,62,136,58,124],[54,110,46,102,36,100],[20,98,10,98,0,98]]);
}

return N})());


export { many, out, inn, q, bump, mix, F, at, op, glow, txt, rect, dot, path, line, part, flatDisc, level, levelPose, moves, deck };
