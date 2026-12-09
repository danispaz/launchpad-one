/* =========================================================
   Inteligência de portfólio: sugestões automáticas na matriz
   (o motor de regras e o banco ficam na página que hospeda as telas)
   ========================================================= */
const INTEL={loaded:false,loading:false,auto:false,busy:false,recs:[],queue:[],runs:[],error:''};
const REC_OPEN=['nova','em_avaliacao','aguardando_informacoes','aprovada_investigacao'];
const REC_REASONS=['Públicos incompatíveis','Ausência de complementaridade','Inviabilidade operacional','Inviabilidade comercial','Baixo alinhamento estratégico','Sobreposição incorretamente identificada','Oportunidade já explorada','Informações insuficientes','Produto descontinuado','Recomendação duplicada','Outro motivo'];
const NATURE={fato:'Fato cadastrado',validado:'Validado por especialista',hipotese:'Hipótese',inferencia:'Inferência por regra'};
const RUNST={na_fila:'na fila',em_analise:'em análise',concluida:'concluída',concluida_com_ressalvas:'concluída com ressalvas',falha:'falhou',aguardando_informacoes:'aguardando informações'};
const idt=s=>s?new Date(s).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'—';
const confLabel=c=>c>=70?'alta':c>=40?'média':'baixa';
const docState=()=>{const {ui,...rest}=S;return rest};
const intelCall=async req=>JSON.parse(await bridge().intel(JSON.stringify(req)));
const icalc=(op,input)=>{try{return JSON.parse(bridge().calc(op,JSON.stringify(input)))}catch(e){console.error(e);return null}};
let PROFC={k:'',v:[]};
function profiles(){const k=S.products.map(p=>p.id+p.updatedAt).join('|')+'#'+S.docs.length;if(PROFC.k!==k)PROFC={k,v:icalc('profiles',{products:S.products,docs:S.docs})||[]};return PROFC.v}
function recRows(){return INTEL.recs.filter(r=>REC_OPEN.includes(r.status)&&prod(r.product_id)&&(!r.related_product_id||prod(r.related_product_id))).map(r=>({rec:1,id:r.id,from:r.product_id,to:r.related_product_id,kind:r.oppKind,opp:r.title,why:r.payload.summary,trigger:r.payload.trigger,potential:null,owner:'',status:'Hipótese',r}))}
const recOf=id=>INTEL.recs.find(r=>r.id===id);
const linkLabel=l=>`${prod(l.from)?.short||pname(l.from)} → ${prod(l.to)?.short||pname(l.to)} (${l.type})`;
function intelLine(){
  if(!INTEL.loaded)return ' Carregando sugestões automáticas…';
  if(INTEL.error)return ` <span style="color:var(--er)">${esc(INTEL.error)}</span>`;
  const last=INTEL.runs[0];const q=INTEL.queue.filter(x=>prod(x.product_id)).length;
  return ` Análise automática por regras: ${INTEL.busy?'em análise…':last?`${RUNST[last.status]||last.status} em ${idt(last.created_at)}`:'ainda não executada'} · ${recRows().length} sugestão(ões) na matriz${q?` · ${q} produto(s) na fila: recarregue a página para reanalisar com os dados mais recentes`:''}.`;
}
async function intelLoad(){
  if(INTEL.loading)return;INTEL.loading=true;
  try{const r=await intelCall({op:'overview'});if(r.error){INTEL.error='Não foi possível carregar as sugestões automáticas.'}else{INTEL.recs=r.recs;INTEL.queue=r.queue;INTEL.runs=r.runs;INTEL.error=''}}catch(e){console.error(e);INTEL.error='Não foi possível carregar as sugestões automáticas.'}
  INTEL.loaded=true;INTEL.loading=false;
  if(S.ui.page==='connections'){render();intelAuto()}
}
function intelAuto(){
  if(INTEL.auto||INTEL.busy||INTEL.error||HALT||(S.intel&&(S.intel.auto===false||S.intel.enabled===false)))return;INTEL.auto=true;
  if(!S.products.some(p=>PERM.editable[p.id]))return;
  const queued=INTEL.queue.map(q=>q.product_id).filter(id=>PERM.editable[id]&&prod(id));
  if(queued.length||INTEL.queue.some(q=>!prod(q.product_id)))intelRun(queued,'automatico');
  else if(!INTEL.runs.length&&!INTEL.recs.length)intelRun(null,'automatico');
}
async function intelRun(ids,trigger){
  if(INTEL.busy||HALT)return;INTEL.busy=true;INTEL.auto=true;if(S.ui.page==='connections')render();
  save();
  let r;try{r=await intelCall({op:'analyze',state:docState(),editable:PERM.editable,productIds:ids,trigger})}catch(e){console.error(e);r={status:'falha',error:'erro inesperado'}}
  INTEL.busy=false;INTEL.loaded=false;await intelLoad();
  if(trigger!=='manual'&&r.status!=='falha')return;
  if(r.status==='falha')toast('A análise falhou. As conexões e oportunidades manuais continuam funcionando.','triangle-alert');
  else if(r.status==='desativada')toast('A análise automática está desativada.','circle-slash');
  else if(r.status==='aguardando_informacoes')toast('Análise sem sugestões: faltam informações nos produtos.','circle-dashed');
  else toast(`Análise ${RUNST[r.status]||''}: ${r.inserted} nova(s), ${r.updated} atualizada(s), ${r.unchanged} sem mudança.`);
}
A.intelRunBtn=()=>{if(!S.products.some(p=>PERM.editable[p.id])){toast('Seu acesso é somente de leitura.','lock');return}intelRun(null,'manual')};
async function recDecide(id,status,reason,note,converted){
  let r;try{r=await intelCall({op:'decide',id,status,reason:reason||'',note:note||'',converted:converted||null})}catch(e){r={ok:false}}
  if(!r.ok){toast(r.message||'Não foi possível gravar a decisão.','triangle-alert');return false}
  INTEL.loaded=false;INTEL.auto=false;await intelLoad();return true;
}
A.recView=el=>{const r=recOf(el.dataset.id);if(!r)return;const p=r.payload;const can=!!PERM.editable[r.product_id];
  const crit=(p.criteria||[]);const ev=(p.evidence||[]);const miss=(p.missing||[]);
  const btn=(a,l,i,k)=>`<button type="button" class="btn sm" data-a="${a}" data-id="${r.id}" ${k?`data-k="${k}"`:''}>${ic(i,'sm')}${l}</button>`;
  modal({title:'Por que estou vendo esta recomendação?',wide:true,body:`
  <div class="name" style="font-size:14px">${esc(r.title)}</div>
  <div class="sm mu" style="margin:2px 0 10px">${esc(r.kindLabel)} · ${esc(pname(r.product_id))}${r.related_product_id?` ${p.direction==='bidirecional'?'↔':'→'} ${esc(pname(r.related_product_id))}`:''} · ${esc(r.statusLabel)} · identificada em ${idt(r.created_at)} · fonte: motor de regras interno</div>
  <div class="callout in"><div class="m">${esc(p.summary)}<div class="sm" style="margin-top:4px">É uma hipótese gerada por regras a partir do que está cadastrado. Não é decisão comercial nem oportunidade validada.</div></div></div>
  <div class="metric-row" style="margin-bottom:12px"><div class="kv"><div class="k">Opportunity Score</div><div class="v">${r.score==null?'<small>Não se aplica</small>':`${r.score}<small>/100</small>`}</div><div class="f">Alinhamento estratégico; não é probabilidade de venda</div></div>
  <div class="kv"><div class="k">Confiança da análise</div><div class="v">${r.confidence}%<small>${confLabel(r.confidence)}</small></div><div class="f">Depende da quantidade e qualidade das informações</div></div>
  <div class="kv"><div class="k">Cobertura</div><div class="v">${r.coverage}%</div><div class="f">${crit.length?'Peso dos critérios com dados':'Informações cadastradas nos produtos'}</div></div>
  <div class="kv"><div class="k">Potencial financeiro</div><div class="v"><small>A estimar</small></div><div class="f">Nenhum valor é inventado pela análise</div></div></div>
  ${crit.length?`<div class="mdiv" style="margin-top:0">Como a pontuação foi formada</div>${table([{h:'Critério',r:c=>esc(c.label)},{h:'Peso',cls:'r',r:c=>c.weight+'%'},{h:'Avaliação',cls:'r',r:c=>c.value==null?'<span class="su">Dados insuficientes</span>':c.value+'/100'},{h:'Contribuição',cls:'r',r:c=>c.contribution==null?'<span class="su">—</span>':'+'+String(c.contribution).replace('.',',')},{h:'Justificativa',r:c=>`<span class="sm mu">${esc(c.note)}</span>`}],crit)}`:''}
  <div class="mdiv">Evidências utilizadas</div>${table([{h:'Natureza',r:e=>`<span class="pill ${e.nature==='inferencia'?'t-wa':e.nature==='validado'?'t-ok':e.nature==='hipotese'?'t-vi':''}">${esc(NATURE[e.nature]||e.nature)}</span>`},{h:'Produto',r:e=>esc(prod(e.productId)?.short||e.productName)},{h:'Onde está registrado',r:e=>`<button type="button" class="btn ghost sm" data-a="intelGo" data-k="${esc(e.page)}" data-id="${esc(e.productId)}">${esc(e.module)} · ${esc(e.field)}</button>`},{h:'Informação',r:e=>`<span class="sm">${esc(e.text)}</span>`}],ev)}
  <div class="mdiv">Regras acionadas e premissas</div><div class="sm">${(p.rules||[]).map(x=>`<span class="pill">${esc(x)}</span>`).join(' ')||'—'}</div>${(p.assumptions||[]).length?`<ul class="sm mu" style="margin:8px 0 0;padding-left:18px">${p.assumptions.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>`:''}
  <div class="mdiv">Informações ausentes (${miss.length})</div>${miss.length?`<div class="sm">${miss.slice(0,24).map(m=>`<button type="button" class="btn ghost sm" data-a="intelGo" data-k="${esc(m.page)}" data-id="${esc(m.productId)}">${esc(m.product)}: ${esc(m.label)}</button>`).join('')}${miss.length>24?` <span class="su">e mais ${miss.length-24}</span>`:''}</div>`:'<div class="sm mu">Nenhuma.</div>'}
  <div class="mdiv">Encaminhamento</div><div class="fgrid sm"><div><b>Próxima ação sugerida</b><div class="mu">${esc(p.nextAction||'—')}</div></div><div><b>Gatilho comercial</b><div class="mu">${esc(p.trigger||'A definir')}</div></div><div><b>Benefício para o cliente</b><div class="mu">${esc(p.benefit||'Dados insuficientes: benefícios não cadastrados.')}</div></div><div><b>Riscos</b><div class="mu">${esc(p.risks||'—')}</div></div><div><b>Complexidade estimada</b><div class="mu">${esc(p.complexity||'A avaliar')}</div></div>${p.existingLinkId&&S.links.some(l=>l.id===p.existingLinkId)?`<div><b>Conexão já registrada</b><div class="mu">${esc(linkLabel(S.links.find(l=>l.id===p.existingLinkId)))}</div></div>`:''}</div>
  ${can?`<div class="mdiv">Ações</div><div style="display:flex;gap:6px;flex-wrap:wrap">${r.status==='nova'?btn('recStatus','Avaliar','eye','em_avaliacao'):''}${r.status!=='aprovada_investigacao'?btn('recStatus','Aprovar para investigação','check','aprovada_investigacao'):''}${btn('recStatus','Solicitar mais informações','help-circle','aguardando_informacoes')}${btn('recConvert','Converter em oportunidade','arrow-right-circle')}${r.linkType&&r.related_product_id?btn('recLink','Converter em conexão','link'):''}${btn('recAct','Criar atividade de validação','list-checks')}${btn('recStatus','Adiar','clock','adiada')}${btn('recDiscard','Descartar','x')}</div>`:'<div class="note" style="margin-top:12px">Somente quem edita o produto de origem pode decidir sobre esta recomendação.</div>'}
  <div class="mdiv">Histórico</div><div class="sm mu">${(r.history||[]).map(h=>`${idt(h.at)} · ${esc(h.by)} · ${esc(h.text)}`).join('<br>')||'—'}</div>`});
};
A.intelGo=el=>{if(!el.dataset.k||!PAGES[el.dataset.k])return;closeModal();go(el.dataset.k,PAGES[el.dataset.k].prod?el.dataset.id:'')};
A.recStatus=el=>{const id=el.dataset.id,st=el.dataset.k;
  if(st==='em_avaliacao'||st==='aprovada_investigacao'){closeModal();recDecide(id,st).then(ok=>ok&&toast(st==='em_avaliacao'?'Recomendação em avaliação':'Aprovada para investigação'));return}
  modal({title:st==='adiada'?'Adiar recomendação':'Solicitar mais informações',body:fields([{k:'note',label:st==='adiada'?'Motivo do adiamento':'Quais informações faltam?',type:'textarea',req:1,span:1}],{}),
  save:d=>{if(!d.note){toast('Descreva o motivo','triangle-alert');return false}recDecide(id,st,'',d.note).then(ok=>ok&&toast(st==='adiada'?'Recomendação adiada':'Aguardando informações'))}})};
A.recDiscard=el=>{const id=el.dataset.id;modal({title:'Descartar recomendação',body:fields([{k:'reason',label:'Motivo do descarte',type:'select',opts:REC_REASONS,span:1},{k:'note',label:'Observação',type:'textarea',span:1}],{})+'<p class="note">Uma recomendação descartada só volta a aparecer se as informações dos produtos mudarem.</p>',saveLabel:'Descartar',danger:true,
  save:d=>{recDecide(id,'descartada',d.reason,d.note).then(ok=>ok&&toast('Recomendação descartada'))}})};
A.recConvert=el=>{const r=recOf(el.dataset.id);if(!r)return;closeModal();const oppId=uid();
  const lk=r.payload.existingLinkId&&S.links.some(l=>l.id===r.payload.existingLinkId)?[r.payload.existingLinkId]:(r.payload.converted&&r.payload.converted.linkId?[r.payload.converted.linkId]:[]);
  S.opps.push({id:oppId,opp:r.title,from:r.product_id,to:r.related_product_id||null,kind:r.oppKind,status:'Hipótese',why:r.payload.summary,trigger:r.payload.trigger||'',potential:null,owner:S.settings.user,origin:'Automática',recId:r.id,score:r.score,confidence:r.confidence,linkIds:lk});
  commit(`Oportunidade "${r.title}" registrada a partir de sugestão automática (hipótese).`,r.product_id,'Oportunidade');
  recDecide(r.id,'convertida','','',{oppId}).then(ok=>ok&&toast('Oportunidade criada como hipótese'))};
A.recLink=el=>{const r=recOf(el.dataset.id);if(!r||!r.linkType||!r.related_product_id)return;closeModal();
  const bi=r.payload.direction==='bidirecional';const ex=S.links.find(l=>l.type===r.linkType&&((l.from===r.product_id&&l.to===r.related_product_id)||(bi&&l.from===r.related_product_id&&l.to===r.product_id)));
  if(ex){recDecide(r.id,'aprovada_investigacao','','Vinculada à conexão já registrada.',{linkId:ex.id}).then(ok=>ok&&toast('Já existe conexão desse tipo; a recomendação foi vinculada a ela','link'));return}
  const linkId=uid();S.links.push({id:linkId,from:r.product_id,to:r.related_product_id,type:r.linkType,note:'Sugerida pela análise automática: '+r.title,recId:r.id});
  commit(`Conexão ${pname(r.product_id)} → ${pname(r.related_product_id)} (${r.linkType}) registrada a partir de sugestão automática.`,r.product_id,'Conexão');
  recDecide(r.id,'aprovada_investigacao','','Conexão registrada no mapa.',{linkId}).then(ok=>ok&&toast('Conexão registrada'))};
A.recAct=el=>{const r=recOf(el.dataset.id);if(!r)return;closeModal();const actId=uid();
  S.acts.push({id:actId,created:today(),pid:r.product_id,name:'Validar sugestão: '+r.title,desc:(r.payload.nextAction||'')+'\n\n'+(r.payload.summary||''),front:'Produto',owner:S.settings.user,status:'Não iniciado',priority:'Média',start:'',due:'',subtasks:[],comments:[],evidence:''});
  commit(`Atividade criada: Validar sugestão: ${r.title}.`,r.product_id,'Atividade');
  recDecide(r.id,r.status==='nova'?'em_avaliacao':r.status,'','Atividade de validação criada.',{actId}).then(ok=>ok&&toast('Atividade de validação criada'))};
A.intelReady=()=>{const pf=profiles();
  modal({title:'Informações para a análise do portfólio',wide:true,body:`<p class="sm mu" style="margin-top:0">Mostra se há informações suficientes para analisar cada produto. Não mede a maturidade nem a qualidade comercial do produto. Campos ausentes reduzem a confiança das sugestões e nunca são preenchidos pela análise.</p>
  ${table([{h:'Produto',r:x=>`<span class="name">${esc(x.short)}</span>`},{h:'Completude',cls:'r',r:x=>`<b>${x.readiness.percent}%</b>`},{h:'Informações ausentes',r:x=>x.readiness.items.filter(i=>!i.ok).map(i=>`<button type="button" class="btn ghost sm" data-a="intelGo" data-k="${i.page}" data-id="${x.id}">${esc(i.label)}</button>`).join('')||'<span class="su">Nenhuma</span>'},{h:'Atenção',r:x=>`<span class="sm mu">${[...x.readiness.conflicts.map(esc),...(x.readiness.stale.length?['Sem revisão há mais de 180 dias: '+x.readiness.stale.map(esc).join(', ')]:[])].join('<br>')||'—'}</span>`},{h:'',w:'40px',r:x=>PERM.editable[x.id]&&x.readiness.percent<100?`<button type="button" class="ib sm" data-a="readyAct" data-id="${x.id}" title="Criar atividade para completar">${ic('list-plus','sm')}</button>`:''}],pf)}`})};
A.readyAct=el=>{const x=profiles().find(q=>q.id===el.dataset.id);if(!x)return;const miss=x.readiness.items.filter(i=>!i.ok).map(i=>i.label);
  S.acts.push({id:uid(),created:today(),pid:x.id,name:'Completar informações para a análise do portfólio',desc:'Preencher: '+miss.join('; ')+'.',front:'Produto',owner:S.settings.user,status:'Não iniciado',priority:'Média',start:'',due:'',subtasks:miss.map(t=>({t,done:false})),comments:[],evidence:''});
  closeModal();commit('Atividade criada: Completar informações para a análise do portfólio.',x.id,'Atividade');toast('Atividade criada')};
window.addEventListener('hashchange',()=>{INTEL.loaded=false;INTEL.auto=false});
setInterval(async()=>{if(!S||S.ui.page!=='connections'||!INTEL.loaded||INTEL.busy||INTEL.loading||HALT||$('#modal-root .ovl'))return;
  try{const r=await intelCall({op:'overview'});if(r.error)return;const before=INTEL.queue.length+'|'+INTEL.recs.length;INTEL.recs=r.recs;INTEL.queue=r.queue;INTEL.runs=r.runs;
    if(before!==r.queue.length+'|'+r.recs.length&&S.ui.page==='connections'&&!$('#modal-root .ovl'))render()}catch(e){}},60000);
