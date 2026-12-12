'use strict';
const $=id=>document.getElementById(id);
const M=FieldPick, fmt=x=>x.toFixed(1)+'%', diff=x=>(x>0?'+':'')+x.toFixed(1)+'%p';
let data, fields, current, summary, cut, limit, trial;
const grid=$('grid'), dialog=$('modal');

function map(points) {
  const max= Math.max(...points.map(p=>p.d));
  const gridLines=[20,40,60,80].map(v=>'<path d="M'+v+' 0v100 M0 '+v+'h100" stroke="#29454c" stroke-width=".32"/>').join('');
  const dots=points.map(p=>{
    const color=p.d>=cut?'#ffc169':'#77e2cf';
    return '<circle cx="'+(2+96*p.x)+'" cy="'+(2+96*p.y)+'" r="'+(.75+1.55*p.d/max)+'" fill="'+color+'" stroke="#0a292d" stroke-width=".3" opacity=".94"><title>'+p.d+' µm</title></circle>';
  }).join('');
  return '<svg viewBox="0 0 100 100" role="img" aria-label="입자 위치와 크기"><rect width="100" height="100" fill="#13363e" />'+gridLines+dots+'</svg>';
}
function loadData(rows) {
  data=rows;
  fields=rows.map(M.inspect);
  current=null;
  $('message').hidden=true;
  render();
}
function select(id) { current=id;render(); }
function render() {
  cut=Number($('cut').value);limit=Number($('limit').value);
  $('cutValue').textContent='≥ '+cut+' µm';
  $('limitValue').textContent=limit+'%p';
  summary=M.audit(fields,cut,limit);
  const {rows,n,flagged,pct}=summary;
  current=current||rows[0].id;
  const g=rows.find(r=>r.id===current);
  $('count').textContent=fields.length+'개 시야 · '+n+'개 입자';
  $('flagged').textContent=flagged+' / '+fields.length+'개 시야';
  grid.innerHTML=fields.map(field=>{
    const r=rows.find(row=>row.id===field.id);
    return '<button class="tile" data-field="'+r.id+'" aria-pressed="'+(r.id===current)+'"><span class="stamp">'+r.id+'</span>'+map(r.points)+
      '<span class="cap">'+(r.reasons.length?'<em>'+r.pattern+'</em>':r.pattern)+'<b>'+fmt(r.local)+'</b></span></button>';
  }).join('');
  $('queue').innerHTML=rows.filter(r=>r.reasons.length).map(r=>
    '<button class="'+(r.id===current?'active':'')+'" data-field="'+r.id+'">'+r.id+' · '+r.reasons[0]+'</button>').join('')||'<span class="clear">현재 기준에서 검토 표시 없음</span>';
  let advice=[];
  if(g.sensitive) advice.push('이 시야를 빼면 비율이 '+Math.abs(g.delta).toFixed(1)+'%p '+(g.delta<0?'낮아집니다.':'높아집니다.')+' 같은 조건의 독립 시야를 더 측정하세요.');
  if(g.unsure) advice.push(g.n<30||g.n>150?'학습 범위(30~150개)를 벗어났습니다. 원본을 확인하세요.':'표가 갈리거나 학습 예와 멉니다. 원본을 확인하세요.');
  else if(g.label===1) advice.push('군집 주변을 확대해 입자 겹침과 중복 검출을 확인하세요.');
  else if(g.label===2) advice.push('가장자리 10% 띠에 '+fmt(100*g.f[2])+'가 있습니다. 테두리 잘림과 중심부를 비교하세요.');
  else if(!g.sensitive) advice.push('현재 기준에서는 두 항목 모두 검토 대상에 들지 않습니다. 다른 시야와 함께 해석하세요.');
  const bars=M.classes.map((name,i)=>'<div class="row">'+name+'<div class="bar"><i style="width:'+g.votes[i]/11*100+'%"></i></div><strong>'+g.votes[i]+' / 11</strong></div>').join('');
  $('detail').innerHTML='<div class="row"><h2>시야 '+g.id+' <small>· '+g.count+' / '+g.n+'개</small></h2><span class="pill">'+g.pattern+'</span></div>'+
    '<div class="numbers"><div><span>전체 대입자</span><b>'+fmt(pct)+'</b></div><div><span>'+g.id+' 제외 시</span><b>'+fmt(g.without)+'</b></div><div><span>변화량</span><b class="'+(g.sensitive?'hot':'')+'">'+diff(g.delta)+'</b></div></div>'+
    '<div class="chart"><b>AI 공간 분류</b>　가까운 학습 사례 11개의 투표'+bars+'</div>'+
    '<div class="note">'+advice.join(' ')+'</div><button id="experiment">크기는 그대로, 위치만 무작위로 바꾸기 ↗</button>';
  $('experiment').onclick=()=>{trial=0;experiment(g)};
  $('table').innerHTML=rows.map(r=>'<tr class="'+(r.id===current?'selected':'')+'"><td>'+r.id+'</td><td>'+r.pattern+'</td><td>'+r.count+' / '+r.n+'</td><td>'+fmt(r.local)+'</td><td>'+fmt(r.without)+'</td><td>'+diff(r.delta)+'</td><td>'+ (r.reasons.join(' · ')||'—')+'</td></tr>').join('');
}
function modal(html) {
  $('content').innerHTML=html;
  if(!dialog.open) dialog.showModal();
}
function experiment(g) {
  const random=M.rng(7000+ ++trial);
  const alt=M.inspect({id:g.id,points:g.points.map(({d})=>({d,x:random(),y:random()}))});
  const figure=(a,title)=>'<div>'+map(a.points)+'<b>'+title+' · '+a.pattern+'</b><p>경계 띠 '+fmt(a.f[2]*100)+'　근접 지수 '+a.f[0].toFixed(2)+'</p></div>';
  modal('<h2>위치만 바꾸면 어떻게 될까요?</h2><p>시야 '+g.id+'　·　입자 '+g.n+'개　·　대입자 비율 '+fmt(g.local)+' 유지</p><div class="comp">'+
    figure(g,'원래 좌표')+figure(alt,'재배치 '+trial)+'</div><p>근접 지수는 평균 최근접 거리에 입자 수의 제곱근을 곱한 값입니다. 작을수록 이웃이 가깝습니다. 재배치는 좌표만 새로 뽑으며 원본과 보고서는 바뀌지 않습니다.</p><button id="again" class="dark">다시 재배치</button>');
  $('again').onclick=()=>experiment(g);
}
$('check').onclick=()=>{
  const {matrix,correct,n}=M.validate();
  modal('<h2>분류 모델 검증</h2><p>합성 학습 시야 540개 · 별도 시드로 생성한 시험 시야 180개</p>'+
    '<h3>최다 득표 일치율　'+correct+' / '+n+'　('+fmt(100*correct/n)+')</h3><p>행은 생성 조건, 열은 모델 예측입니다.</p>'+
    '<div class="scroll"><table><thead><tr><th>생성 ↓　예측 →</th>'+M.classes.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+
    matrix.map((a,i)=>'<tr><td>'+M.classes[i]+'</td>'+a.map((v,j)=>'<td class="'+(i===j?'selected':'')+'">'+v+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div><h3>모델은 무엇을 보나요?</h3><p>최근접 거리의 평균과 표준편차, 경계 띠 비율, 같은 격자에 든 쌍의 비율, 가까운 이웃 수를 학습 데이터 기준으로 표준화합니다. 가장 가까운 11개 사례가 투표합니다.</p>'+
    '<h3>해석 범위</h3><p>위 표는 보류 규칙 적용 전 결과입니다. 실제 시료에 대한 정확도는 검증하지 않았습니다. 앱은 8표 미만, 이웃이 너무 먼 경우, 입자 수가 30~150개 밖인 경우에 판정을 보류합니다.</p>');
};
$('info').onclick=()=>modal('<h2>FieldPick 사용법</h2><h3>1　같은 조건의 정사각형 시야 준비</h3><p>예제를 선택하거나 측정표를 하나의 UTF-8 CSV로 불러오세요. 첫 줄은 <code>field,x,y,diameter_um</code>입니다. x와 y는 왼쪽 위 기준 픽셀 좌표를 각각 폭과 높이로 나눈 값입니다. 지름은 µm 단위입니다.</p>'+
  '<h3>2　크기와 위치를 따로 검토</h3><p>지도 아래 숫자는 해당 시야의 대입자 비율입니다. 지도를 누르면 그 시야를 제외했을 때 전체 비율의 변화를 확인할 수 있습니다. 변화량의 절댓값이 허용폭 이상이면 먼저 표시합니다.</p>'+
  '<h3>3　다음 관찰 계획 세우기</h3><p>공간 패턴과 변화량을 함께 보고 추가로 촬영할 곳을 정하세요. 표시된 시야를 자동 삭제하지 않습니다. 입력 CSV와 결과 CSV를 별도로 저장할 수 있습니다.</p><h3>기록과 보안</h3><p>파일은 브라우저 메모리에서 처리하며 새로고침하면 초기화됩니다. 합성 예제의 패턴은 실제 응집이나 시료 불량을 입증하지 않습니다.</p>');
function download(filename,text) {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));
  a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
$('save').onclick=()=>{
  const lines=['field,n,large_n,cut_um,limit_pp,field_pct,all_pct,without_pct,delta_pp,pattern,random_votes,cluster_votes,edge_votes,review'];
  summary.rows.forEach(r=>lines.push([r.id,r.n,r.count,cut,limit,...[r.local,summary.pct,r.without,r.delta].map(x=>x.toFixed(4)),r.pattern,...r.votes,r.reasons.join(' / ')||'없음'].join(',')));
  download('FieldPick-report.csv',lines.join('\r\n'));
};
$('example').onclick=()=>download('FieldPick-input.csv',M.toCSV(data));
$('open').onclick=()=>$('upload').click();
$('upload').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try {
    if(file.size>2000000) throw Error('2 MB 이하의 CSV를 선택하세요.');
    const rows=M.parse(await file.text());
    loadData(rows);$('source').value='file';
  } catch(error) {
    $('message').textContent=error.message+' 기존 결과를 유지했습니다.';$('message').hidden=false;
  } finally {e.target.value=''}
};
$('source').onchange=e=>loadData(M.demo(e.target.value));
$('reset').onclick=()=>{$('cut').value=10;$('limit').value=5;render()};
$('print').onclick=()=>window.print();
$('cut').oninput=$('limit').oninput=render;
for(const el of [grid,$('queue')]) el.onclick=e=>{
  const button=e.target.closest('[data-field]');
  if(button) {
    select(button.dataset.field);
    el.querySelector('[data-field="'+current+'"]')?.focus({preventScroll:true});
  }
};
loadData(M.demo());
