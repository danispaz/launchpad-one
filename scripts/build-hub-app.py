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
function blankBody(){return {color:'#52525b',bu:'',type:'servico',revenue:'Recorrente',entry:false,audience:[],sheets:{},fronts:mkFronts(),readiness:buildReady({},0,9).map(dm=>(dm.items.forEach(i=>i.status='Pendente'),dm)),gonogo:{decision:'Aguardando decisão',notes:'',by:'',date:'',history:[]},pricing:{inputs:{preco:0,precoMin:0,precoMerc:0,desconto:0,comissao:0,impostos:14.25,custoEntrega:0,horas:0,custoHora:0,fixos:0,iniciais:0,novos:0,churn:0,margemAlvo:30,valorPerc:0,economia:0},status:{},scen:'base'},kpis:[],market:{unit:'R$/ano'},competitors:[],swot:{S:[],W:[],O:[],T:[]},insights:[],plans:[],report:{summary:'',evolution:'',support:'',forecast:''}}}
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
open(OUT, "w", encoding="utf-8").write(s)
print("written", len(s))
