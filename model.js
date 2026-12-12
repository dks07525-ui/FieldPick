/* FieldPick — point pattern classifier. Coordinates are fractions of a square field. */
'use strict';
const FieldPick = (() => {
  const classes = ['무작위형', '군집형', '경계 집중형'];
  const mean = a => a.reduce((s,x) => s+x,0)/a.length;
  function rng(seed) {
    let x=seed>>>0;
    return () => {
      x=(x+0x6D2B79F5)>>>0;
      let t=Math.imul(x^(x>>>15),x|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Three explicit sampling mechanisms. Labels describe the generator, not material properties.
  function generate(label,n,r) {
    const centers=Array.from({length:3+Math.floor(r()*5)},()=>[.1+.8*r(),.1+.8*r()]);
    const spread=.035+.085*r(), band=.035+.095*r(), fraction=.55+.45*r();
    const jitter=()=>spread*(r()+r()+r()+r()-2)*Math.sqrt(3);
    return Array.from({length:n},()=>{
      let x=r(),y=r();
      if (r()<fraction) {
        if(label===1) {
          const c=centers[Math.floor(r()*centers.length)];
          do { x=c[0]+jitter(); y=c[1]+jitter(); } while(x<0||x>=1||y<0||y>=1);
        } else if(label===2) {
          const offset=r()<.5?band*r():1-band*r();
          if(r()<.5) x=offset; else y=offset;
        }
      }
      return {x,y};
    });
  }
  function features(points) {
    const n=points.length, nearest=new Float64Array(n).fill(2);
    const grid=new Uint16Array(25);
    let edge=0, close=0;
    for(let i=0;i<n;i++) {
      const {x,y}=points[i];
      grid[Math.min(4,Math.floor(5*x))+5*Math.min(4,Math.floor(5*y))]++;
      if(Math.min(x,1-x,y,1-y)<.1) edge++;
      for(let j=0;j<i;j++) {
        const d2=(x-points[j].x)**2+(y-points[j].y)**2;
        nearest[i]=Math.min(nearest[i],d2);
        nearest[j]=Math.min(nearest[j],d2);
        if(n*d2<.25) close++;
      }
    }
    const nn=Array.from(nearest,v=>Math.sqrt(n*v)), avg=mean(nn);
    // Ratio of pairs in the same cell to the uniform expectation.
    const pairs=grid.reduce((s,v)=>s+v*(v-1),0)*25/(n*(n-1));
    return [avg,Math.sqrt(mean(nn.map(v=>(v-avg)**2))),edge/n,pairs,2*close/n];
  }
  function samples(seed,perClass) {
    const r=rng(seed), rows=[];
    for(let label=0;label<3;label++)
      for(let i=0;i<perClass;i++)
        rows.push({label,f:features(generate(label,30+Math.floor(r()*121),r))});
    return rows;
  }
  const training=samples(20261201,180);
  const center=training[0].f.map((_,j)=>mean(training.map(row=>row.f[j])));
  const scale=center.map((v,j)=>Math.sqrt(mean(training.map(row=>(row.f[j]-v)**2))));
  const transform=f=>f.map((v,j)=>(v-center[j])/scale[j]);
  const bank=training.map(row=>({label:row.label,z:transform(row.f)}));
  function predict(f) {
    const z=transform(f), votes=[0,0,0];
    const neighbors=bank.map(({label,z:b})=>({label,d:b.reduce((s,v,i)=>s+(v-z[i])**2,0)}))
      .sort((a,b)=>a.d-b.d).slice(0,11);
    neighbors.forEach(t=>votes[t.label]++);
    const top=Math.max(...votes), label=votes.indexOf(top);
    return {votes,label,top,uncertain:top<8 || neighbors[10].d>9};
  }
  function validate() {
    const matrix=classes.map(()=>[0,0,0]);
    const test=samples(20261209,60);
    for(const {f,label} of test) matrix[label][predict(f).label]++;
    const correct=matrix.reduce((a,row,i)=>a+row[i],0);
    return {matrix,correct,n:test.length};
  }
  function demo(mode='mixed') {
    const sizes=rng(913), base=Array.from({length:72},()=>+(4+8*sizes()).toFixed(2));
    const r=rng(2405);
    return ['A','B','C','D','E','F'].map((id,i)=>{
      const label=mode==='mixed'?[0,1,0,2,0,0][i]:0;
      const pts=generate(label,72,r);
      return {id,points:pts.map(({x,y},j)=>({
        x:+x.toFixed(5),y:+y.toFixed(5),d:+(base[j]+(mode==='mixed'&&i===4?5:0)).toFixed(2)
      }))};
    });
  }
  function toCSV(data) {
    return 'field,x,y,diameter_um\n'+data.flatMap(g=>g.points.map(p=>[g.id,p.x,p.y,p.d].join(','))).join('\n')+'\n';
  }
  function parse(text) {
    const lines=text.trim().split(/\r?\n/);
    if(lines.shift().trim().toLowerCase()!=='field,x,y,diameter_um')
      throw Error('첫 줄은 field,x,y,diameter_um 순서여야 합니다.');
    const groups=new Map();
    lines.forEach((line,i)=>{
      if(!line.trim()) return;
      const cols=line.split(',').map(s=>s.trim()), [id]=cols;
      const [x,y,d]=cols.slice(1).map(Number);
      if(cols.length!==4 || !/^[가-힣A-Za-z0-9_][가-힣A-Za-z0-9_.-]{0,19}$/.test(id)
        || cols.slice(1).some(s=>!/^(\d+(\.\d*)?|\.\d+)$/.test(s))
        || !(x>=0&&x<=1&&y>=0&&y<=1&&d>0&&d<=1000000))
        throw Error((i+2)+'행 오류 · 시야 이름, 0~1 좌표, 양수인 지름을 확인하세요.');
      if(!groups.has(id)) groups.set(id,[]);
      const pts=groups.get(id);
      if(pts.some(p=>p.x===x&&p.y===y)) throw Error((i+2)+'행 · 같은 시야에 중복 좌표가 있습니다.');
      pts.push({x,y,d});
      if(pts.length>500||groups.size>40) throw Error('최대 40개 시야, 시야당 500개까지 가능합니다.');
    });
    if(groups.size<2) throw Error('시야가 2개 이상 필요합니다. 시야 이름을 구분하세요.');
    return Array.from(groups,([id,points])=>{
      if(points.length<10) throw Error(id+' 시야의 입자가 10개 미만입니다.');
      return {id,points};
    });
  }
  function inspect({id,points}) {
    const f=features(points), n=points.length, model=predict(f);
    const unsure=model.uncertain||n<30||n>150;
    return {id,points,n,f,...model,unsure,pattern:unsure?'판정 보류':classes[model.label]};
  }
  function audit(fields,cut,limit) {
    const n=fields.reduce((a,b)=>a+b.n,0);
    const counts=fields.map(g=>g.points.filter(p=>p.d>=cut).length);
    const total=counts.reduce((a,b)=>a+b,0), pct=100*total/n;
    const rows=fields.map((g,i)=>{
      const local=100*counts[i]/g.n, without=100*(total-counts[i])/(n-g.n);
      const delta=without-pct, sensitive=Math.abs(delta)+1e-10>=limit;
      const reasons=[];
      if(sensitive) reasons.push('비율 민감');
      if(g.unsure) reasons.push('판정 보류');
      else if(g.label!==0) reasons.push(g.pattern);
      return {...g,local,without,delta,sensitive,reasons,count:counts[i]};
    });
    rows.sort((a,b)=>Number(b.sensitive)-Number(a.sensitive)||Number(!!b.reasons.length)-Number(!!a.reasons.length)
      ||Math.abs(b.delta)-Math.abs(a.delta)||b.top-a.top||a.id.localeCompare(b.id,'en'));
    return {rows,pct,n,total,flagged:rows.filter(r=>r.reasons.length).length};
  }
  return {classes,rng,generate,features,predict,validate,demo,parse,toCSV,inspect,audit};
})();
if(typeof module!=='undefined') module.exports=FieldPick;
