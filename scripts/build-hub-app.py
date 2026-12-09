import re, sys
SRC = sys.argv[1]; OUT = sys.argv[2]
s = open(SRC, encoding="utf-8").read()

def sub1(old, new, count=1):
    global s
    assert s.count(old) >= 1, f"missing: {old[:80]!r}"
    assert count == 0 or s.count(old) == count, f"count {s.count(old)} != {count}: {old[:80]!r}"
    s = s.replace(old, new)

def rx1(pattern, new, flags=re.S):
    global s
    s, n = re.subn(pattern, lambda m: new, s, count=1, flags=flags)
    assert n == 1, f"regex missed: {pattern[:80]!r}"

# 1. icons served with the app instead of a third-party CDN
sub1('<script src="https://unpkg.com/lucide@0.468.0/dist/umd/lucide.min.js"></script>', '<script src="lucide.min.js"></script>')
sub1('<title>Product Launch Hub</title>', '<title>Product Launch Hub</title>\n<meta name="robots" content="noindex, nofollow">')

# 2. state comes from and goes to the host page (database), only screen preferences stay in the browser
rx1(r"function load\(\)\{.*?\n\}\nfunction migrate\(\)\{", r"""const UIKEY='plh_ui_v1';
let HALT=false;
let PERM={editable:{},canCreate:false,isSuperadmin:false,roleLabel:''};
const bridge=()=>{try{return window.parent!==window?(window.parent.__plhBridge||null):null}catch(e){return null}};
async function waitBridge(){for(let i=0;i<120;i++){const b=bridge();if(b)return b;await new Promise(r=>setTimeout(r,50))}return null}
async function load(){
  const r=JSON.parse(await bridge().load());
  S=r.state;PERM=r.perms;
  try{const u=JSON.parse(localStorage.getItem(UIKEY)||'null');if(u&&typeof u==='object')S.ui=u}catch(e){}
  migrate();
  {const {ui,...rest}=S;bridge().baseline(JSON.stringify(rest))}
}
function blankBody(){return {color:'#52525b',bu:'',type:'servico',revenue:'',entry:false,audience:[],sheets:{},fronts:mkFronts(),readiness:buildReady({},0,9).map(dm=>(dm.items.forEach(i=>i.status='Pendente'),dm)),gonogo:{decision:'Aguardando decisão',notes:'',by:'',date:'',history:[]},pricing:{inputs:{preco:0,precoMin:0,precoMerc:0,desconto:0,comissao:0,impostos:14.25,custoEntrega:0,horas:0,custoHora:0,fixos:0,iniciais:0,novos:0,churn:0,margemAlvo:30,valorPerc:0,economia:0},status:{},scen:'base'},kpis:[],market:{unit:'R$/ano'},competitors:[],swot:{S:[],W:[],O:[],T:[]},insights:[],plans:[],report:{summary:'',evolution:'',support:'',forecast:''}}}
function migrate(){S.products.forEach(p=>{const b=blankBody();Object.keys(b).forEach(k=>{if(p[k]==null)p[k]=b[k]})});""")
sub1("function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){console.warn('localStorage indisponível',e)}}",
     "function save(){try{localStorage.setItem(UIKEY,JSON.stringify(S.ui))}catch(e){}const b=bridge();if(!b||HALT)return;const {ui,...rest}=S;b.save(JSON.stringify(rest))}")

# 3. no bundled example data
a = s.index("/* =========================================================\n   Dados iniciais")
b = s.index("/* =========================================================\n   Componentes de interface")
assert "function seed(){" in s[a:b]
s = s[:a] + s[b:]
rx1(r"\nA\.resetDemo=.*?\n", "\n", flags=0)
rx1(r"\nA\.clearAll=.*?\n", "\n", flags=0)
rx1(r"\nC\.importJSON=.*?\n", "\n", flags=0)
assert "seed(" not in s, "seed still referenced"

# 4. texts about where the data lives
sub1("Os dados ficam salvos apenas neste navegador (localStorage). Exporte em <b>Configurações</b> para guardar ou compartilhar.",
     "Os dados ficam salvos no banco de dados da Central. Cada pessoa vê apenas os produtos liberados para o seu nível de acesso.")
sub1("Preferências, exportação, importação e dados demonstrativos.", "Preferências e exportação.")
sub1("fields([{k:'user',label:'Seu nome (aparece no histórico e nos comentários)'},{k:'company',label:'Empresa'}],S.settings)", "fields([{k:'company',label:'Empresa'}],S.settings)")
rx1(r"""<div class="sec">\$\{secH\('Importar'\)\}.*?</div></div>\n\s*""", "")
rx1(r"""<div class="sm">Dados salvos neste navegador.*?data-a="clearAll">.*?</button></div>""",
    """<div class="sm">Os dados ficam salvos no banco de dados da Central, com acesso controlado por produto e por nível de classificação. Use a exportação para gerar cópias.</div>""")
sub1("aplicação local em HTML, CSS e JavaScript, sem instalação.", "Central de Produtos.")

# 5. products: database ids, creation only for roles that may create, access management
sub1("A.newProduct=()=>{closePop();modal(", "A.newProduct=()=>{closePop();if(!PERM.canCreate){toast('Seu papel não permite criar produtos.','lock');return}modal(")
sub1("const p=Object.assign({id:uid(),demo:false,updatedAt:new Date().toISOString(),", "const p=Object.assign({id:crypto.randomUUID(),demo:false,updatedAt:new Date().toISOString(),")
sub1("S.products.push(p);S.ui.pid=p.id;", "S.products.push(p);PERM.editable[p.id]=true;S.ui.pid=p.id;")
sub1("""{h:'',w:'110px',r:p=>`<div class="act" style="opacity:1"><button class="ib sm" data-a="openProduct" data-id="${p.id}" title="Abrir">${ic('arrow-up-right','sm')}</button>""",
     """{h:'',w:'140px',r:p=>`<div class="act" style="opacity:1"><button class="ib sm" data-a="openProduct" data-id="${p.id}" title="Abrir">${ic('arrow-up-right','sm')}</button><button class="ib sm" data-a="openAccess" data-id="${p.id}" title="Pessoas com acesso">${ic('users','sm')}</button>""")

# 6. sidebar: account links and the signed-in person
sub1("""}).join('')}`).join('')}</nav>
  <div class="sb-foot">${avatar(S.settings.user,0)}<div class="who" style="min-width:0"><div class="b trunc">${esc(S.settings.user)}</div><div class="xs mu">${esc(S.settings.company||'')}</div></div></div>`;""",
     """}).join('')}`).join('')}${PERM.isSuperadmin?`<a href="#" class="sb-i" data-a="openAdmin" title="Usuários e acessos">${ic('user-cog')}<span class="lbl">Usuários e acessos</span></a>`:''}<a href="#" class="sb-i" data-a="openSecurity" title="Segurança da conta">${ic('key-round')}<span class="lbl">Segurança da conta</span></a></nav>
  <div class="sb-foot">${avatar(S.settings.user,0)}<div class="who" style="min-width:0;flex:1"><div class="b trunc">${esc(S.settings.user)}</div><div class="xs mu trunc">${esc(PERM.roleLabel||S.settings.company||'')}</div></div><button class="ib sm who" data-a="signOut" title="Sair">${ic('log-out','sm')}</button></div>`;""")

# 7. top bar: read-only notice for products the person cannot change
sub1("""<span>Dados demonstrativos</span></button>
  <button class="btn pri" data-a="newActivity">""",
     """<span>Dados demonstrativos</span></button>${pg.prod&&cur()&&!PERM.editable[cur().id]?`<span class="demo-chip" title="Você pode consultar este produto, mas não alterar">${ic('lock','sm')}<span>Somente leitura</span></span>`:''}
  <button class="btn pri" data-a="newActivity">""")

# 7b. a deleted product leaves no trace readable by people who could not see it
sub1("commit(`Produto excluído: ${p.name}.`,null,'Produto')", "commit('Um produto foi excluído.',null,'Produto')")

# 8. start-up through the host page
sub1("""window.addEventListener('hashchange',render);
load();
if(!location.hash)location.hash='#/'+(S.ui.page||'overview');
render();
""", """A.openAdmin=()=>bridge().open('admin','');
A.openSecurity=()=>bridge().open('security','');
A.openAccess=el=>bridge().open('access',el.dataset.id);
A.signOut=()=>bridge().signOut();
async function onBridgeStatus(json){const st=JSON.parse(json);if(st.kind!=='error')return;HALT=true;clearTimeout(saveT);closeModal();toast(st.message,'alert-triangle');
  try{await load();HALT=false;render()}catch(e){console.error(e);$('#main').innerHTML='<div class="page"><div class="callout er"><div class="m"><b>Não foi possível recarregar os dados.</b><div class="sm">Recarregue a página para continuar. Nada mais será salvo até lá.</div></div></div></div>'}}
window.addEventListener('hashchange',()=>{if(!S)return;render();const b=bridge();if(b)b.route(location.hash)});
(async()=>{
  const b=await waitBridge();
  if(!b){location.replace('/');return}
  $('#main').innerHTML='<div class="page"><div class="empty"><b>Carregando…</b></div></div>';
  try{await load()}catch(err){console.error(err);$('#main').innerHTML=`<div class="page"><div class="callout er"><div class="m"><b>Não foi possível carregar os dados.</b><div class="sm">${esc(err&&err.message||'')}</div></div></div></div>`;return}
  b.subscribe(onBridgeStatus);
  if(!location.hash)location.hash='#/'+(S.ui.page||'overview');
  render();
})();
""")

# 9. every product in the database is demonstration data: no claim about a real source
rx1(r"""\n  <p><b>Plataforma de Inteligência[^\n]*</p>\n  <p style="margin-bottom:0"><b>Demais produtos</b> \(marcados como DEMO\) — dados fictícios para demonstrar o funcionamento do portfólio\.</p>""",
    """\n  <p style="margin-bottom:0">Produtos marcados como <b>DEMO</b> usam dados fictícios para demonstrar o funcionamento do portfólio. Datas de lançamento, valores do simulador de preços e metas são <b>estimativas demonstrativas</b>.</p>""")
rx1(r"""usam dados fictícios\. A <b>Plataforma de Inteligência[^\n]*?sem fonte são estimativas\. <button""",
    """usam dados fictícios; datas, valores financeiros e metas são estimativas demonstrativas. <button""")

# 10. portfolio intelligence: automatic suggestions feed the existing opportunity matrix (same layout, columns and filters)
import os
INTEL_JS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hub-intel.js"), encoding="utf-8").read()
sub1("function drawNet(el,c,W,H){", INTEL_JS + "function drawNet(el,c,W,H){")
# a model of revenue nobody chose is not a registered fact
sub1("opts:['Recorrente','Projeto','Êxito','Transacional']", "opts:[['','A definir'],'Recorrente','Projeto','Êxito','Transacional']")
sub1("const of=S.opps.filter(o=>(!f.kind||o.kind===f.kind)", "if(!INTEL.loaded&&!INTEL.loading)intelLoad();\n  const of=[...S.opps,...recRows()].filter(o=>(!f.kind||o.kind===f.kind)")
sub1("""    ['Gatilhos comerciais','zap',S.opps.filter(o=>o.trigger).map(o=>`${o.trigger} → ${o.opp}`)]
  ];""", """    ['Gatilhos comerciais','zap',S.opps.filter(o=>o.trigger).map(o=>`${o.trigger} → ${o.opp}`)],
    ['Informações insuficientes para a análise','circle-help',profiles().filter(x=>x.readiness.percent<40).map(x=>`${x.short} (${x.readiness.percent}%)`),'intelReady']
  ];""")
# potential: never one sum of hypotheses, validated and discarded together
sub1("const potential=of.reduce((s,o)=>s+(+o.potential||0),0);", "const pot=icalc('potential',of.filter(o=>!o.rec))||{identified:0,validating:0,validated:0,projected:0,realized:0,noEstimate:0,discarded:0};const potential=pot.identified+pot.validating+pot.validated;")
sub1("""Relações entre produtos, serviços e unidades de negócio de uma empresa Full Service.</div></div><span class="sp"></span><button class="btn" data-a="editLink">""",
     """Relações entre produtos, serviços e unidades de negócio de uma empresa Full Service.${intelLine()}</div></div><span class="sp"></span><button class="btn" data-a="intelRunBtn" ${INTEL.busy?'disabled':''} title="Reavaliar todos os produtos que você pode ver com o motor de regras interno">${ic('scan-search')}${INTEL.busy?'Analisando…':'Analisar portfólio'}</button><button class="btn" data-a="editLink">""")
sub1("""<div class="li"><span class="su">${ic(i)}</span><div class="m"><div class="t">${esc(t)}</div><div class="s">${l.length?l.map(esc).join(' · '):'—'}</div></div></div>`).join('')}""",
     """<div class="li ${a?'click':''}" ${a?`data-a="${a}"`:''}><span class="su">${ic(i)}</span><div class="m"><div class="t">${esc(t)}</div><div class="s">${l.length?l.map(esc).join(' · '):'—'}</div></div></div>`).join('')}""")
sub1("derived.map(([t,i,l])=>", "derived.map(([t,i,l,a])=>")
sub1("""`<span class="hint">Potencial somado: <b>${brl(potential)}</b>/ano</span>`)}""",
     """`<span class="hint">Potencial ativo: <b>${brl(potential)}</b>/ano</span>`)}
  <div class="note" style="margin:-2px 0 8px">Em hipótese ${brl(pot.identified)} · em validação ${brl(pot.validating)} · validado ${brl(pot.validated)} · receita projetada ${brl(pot.projected)} · receita realizada ${brl(pot.realized)} · ${pot.noEstimate} sem estimativa${pot.discarded?` · ${pot.discarded} descartada(s) fora da soma`:''}. Sugestões automáticas não entram nos valores.</div>""")
sub1("""<span class="name">${esc(o.opp)}</span>${o.trigger?`<small class="xs mu" style="display:block">Gatilho: ${esc(o.trigger)}</small>`:''}</div>`}""",
     """<span class="name">${esc(o.opp)}</span>${o.rec?`<small class="xs mu" style="display:block">Sugestão automática · ${o.r.score==null?'sem pontuação':'score '+o.r.score+'/100 com '+o.r.coverage+'% dos critérios avaliados'} · confiança ${confLabel(o.r.confidence)} · ${esc(o.r.statusLabel)}</small>`:o.trigger?`<small class="xs mu" style="display:block">Gatilho: ${esc(o.trigger)}</small>`:''}${!o.rec&&(o.linkIds||[]).some(id=>S.links.some(l=>l.id===id))?`<small class="xs mu" style="display:block">Conexões: ${o.linkIds.map(id=>S.links.find(l=>l.id===id)).filter(Boolean).map(l=>esc(linkLabel(l))).join(' · ')}</small>`:''}</div>`}""")
sub1("""r:o=>`<div class="act"><button class="ib sm" data-a="editOpp" data-id="${o.id}">${ic('pencil','sm')}</button><button class="ib sm" data-a="delOpp" data-id="${o.id}">${ic('trash-2','sm')}</button></div>`}""",
     """r:o=>o.rec?`<div class="act" style="opacity:1"><button class="ib sm" data-a="recView" data-id="${o.id}" title="Por que estou vendo esta recomendação?">${ic('info','sm')}</button>${PERM.editable[o.from]?`<button class="ib sm" data-a="recDiscard" data-id="${o.id}" title="Descartar">${ic('x','sm')}</button>`:''}</div>`:`<div class="act"><button class="ib sm" data-a="editOpp" data-id="${o.id}">${ic('pencil','sm')}</button><button class="ib sm" data-a="delOpp" data-id="${o.id}">${ic('trash-2','sm')}</button></div>`}""")
# connections and opportunities know each other
sub1("""{h:'Observação',r:l=>`<span class="sm mu">${esc(l.note)}</span>`}""",
     """{h:'Observação',r:l=>{const n=S.opps.filter(o=>(o.linkIds||[]).includes(l.id)).length;return `<span class="sm mu">${esc(l.note)}${n?`${l.note?' · ':''}${n} oportunidade(s) vinculada(s)`:''}</span>`}}""")
sub1("{k:'potential',label:'Potencial de receita (R$/ano)',type:'number'},{k:'owner',label:'Responsável',type:'select',opts:pplOpts()}],o),",
     """{k:'potential',label:'Potencial de receita (R$/ano)',type:'number',hint:'Vazio = "a estimar". Se as três premissas abaixo forem preenchidas, o valor é calculado.'},{k:'owner',label:'Responsável',type:'select',opts:pplOpts()},
    {k:'linkIds',label:'Conexões vinculadas (Ctrl para escolher várias)',type:'multi',opts:S.links.map(l=>[l.id,linkLabel(l)]),span:1},
    {type:'div',label:'Estimativa do potencial: clientes elegíveis × taxa de adesão × receita anual por cliente'},
    {k:'finClients',label:'Clientes elegíveis',type:'number'},{k:'finAdoption',label:'Taxa de adesão estimada (%)',type:'number',step:'0.1'},{k:'finAnnual',label:'Receita anual por cliente (R$)',type:'number'},{k:'finSource',label:'Fonte e premissas'},
    {k:'projected',label:'Receita projetada (R$/ano)',type:'number'},{k:'realized',label:'Receita realizada (R$)',type:'number'}],o),""")
sub1("save:d=>{d.from=d.from||null;d.to=d.to||null;if(o.id)Object.assign(o,d);",
     """save:d=>{d.from=d.from||null;d.to=d.to||null;
    const est=icalc('estimate',{clients:d.finClients,adoptionPct:d.finAdoption,annualPerClient:d.finAnnual});
    if(est!=null&&(d.potential==null||d.potential===o.finEstimate)){if(!d.finSource){toast('Informe a fonte e as premissas da estimativa','triangle-alert');return false}d.potential=est;d.finEstimate=est;d.finBy=S.settings.user;d.finAt=today()}
    else if(o.finEstimate!=null&&d.potential===o.finEstimate){d.potential=null;d.finEstimate=null;d.finBy='';d.finAt='';toast('Premissa removida: o potencial voltou para "a estimar"','circle-dashed')}
    else if(o.finEstimate!=null){d.finEstimate=null;d.finBy='';d.finAt=''}
    if(o.id)Object.assign(o,d);""")
sub1("A.delLink=el=>confirmDlg('Excluir esta conexão?',()=>{S.links=S.links.filter(x=>x.id!==el.dataset.id);",
     "A.delLink=el=>confirmDlg('Excluir esta conexão?',()=>{S.links=S.links.filter(x=>x.id!==el.dataset.id);S.opps.forEach(o=>{if(o.linkIds)o.linkIds=o.linkIds.filter(id=>id!==el.dataset.id)});")
# map: suggested relations as dashed lines
sub1(".net .edge{fill:none;stroke-width:1.6;opacity:.55}", ".net .edge{fill:none;stroke-width:1.6;opacity:.55}\n.net .edge.sug{stroke-dasharray:5 4}")
sub1("  nodes.forEach(p=>{const [x,y]=pos[p.id];const deg=",
     """  recRows().filter(o=>o.to&&pos[o.from]&&pos[o.to]&&o.r.linkType&&c.types.includes(o.r.linkType)&&!(o.r.payload.existingLinkId&&S.links.some(l=>l.id===o.r.payload.existingLinkId))&&!(o.r.payload.converted&&S.links.some(l=>l.id===o.r.payload.converted.linkId))).forEach(o=>{const [x1,y1]=pos[o.from],[x2,y2]=pos[o.to];const mx=(x1+x2)/2-(cy-(y1+y2)/2)*.1,my=(y1+y2)/2-((x1+x2)/2-cx)*.1;const on=c.focus&&(o.from===c.focus||o.to===c.focus);
    s+=`<path class="edge sug ${on?'hl':''}" d="M${x1},${y1}Q${mx},${my} ${x2},${y2}" stroke="${col(o.r.linkType)}"><title>Sugerida pela análise automática: ${esc(o.opp)}</title></path>`});
  nodes.forEach(p=>{const [x,y]=pos[p.id];const deg=""")
sub1("""<i class="dotc" style="background:${c}"></i>${t}</label>`).join('')}</div></div>""",
     """<i class="dotc" style="background:${c}"></i>${t}</label>`).join('')}<span><svg width="26" height="6"><line x1="0" y1="3" x2="26" y2="3" stroke="#8a8b91" stroke-width="1.6" stroke-dasharray="5 4"/></svg>Sugerida pela análise (ainda não confirmada)</span></div></div>""")
open(OUT, "w", encoding="utf-8").write(s)
print("written", len(s))
