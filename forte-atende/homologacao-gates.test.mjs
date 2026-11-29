import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";

const root=dirname(fileURLToPath(import.meta.url));
const config=JSON.parse(readFileSync(join(root,"config/canais-homologacao.json"),"utf8"));

test("canais homologados nao permitem disparo real antes da aprovacao",()=>{
 assert.equal(config.safeguards.send_real_message,false);
 assert.equal(config.whatsapp.outbound_messages_enabled,false);
 assert.equal(config.whatsapp.promotional_campaigns_enabled,false);
 assert.equal(config.email.promotions_outbound_enabled,false);
 assert.equal(config.whatsapp.do_not_override_shared_webhook,true);
});
test("tres caixas corporativas distintas encaminham ao arquivo central",()=>{
 assert.equal(config.email.central_inbox,"entradasforteatacarejo@gmail.com");
 assert.deepEqual(config.email.mailboxes.map(x=>x.address).sort(),[
 "contato@forteatacarejo.com.br","gerencia@forteatacarejo.com.br",
 "orcamentos@forteatacarejo.com.br"].sort());
 for(const box of config.email.mailboxes){
  assert.equal(box.forward_to,config.email.central_inbox);
  assert.equal(typeof box.send_as_verified,"boolean");
 }
});
test("WhatsApp comercial correto sem assumir conexao operacional",()=>{
 assert.equal(config.whatsapp.phone_e164,"+5564999172700");
 assert.equal(config.whatsapp.connection_status,"pendente_validacao_em_tempo_real");
});
test("PWA somente pode ser liberado com manifesto e icones fisicos",()=>{
 const manifestPath=join(root,"manifest.webmanifest");
 if(!existsSync(manifestPath)){
  assert.fail("BLOQUEIO DE LIBERACAO: manifest.webmanifest ausente; nao anunciar instalacao");
 }
 const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
 assert.equal(manifest.display,"standalone");
 assert.equal(manifest.id,"/painel.html");
 assert.equal(manifest.start_url,"./caixa-real.html");
 for(const size of ["192x192","512x512"]){
  const icon=manifest.icons?.find(x=>x.sizes?.split(" ").includes(size));
  assert.ok(icon,"icone PWA ausente: "+size);
  assert.ok(existsSync(join(root,icon.src)),"arquivo de icone nao existe: "+icon.src);
 }
});

test("caixa real vincula manifesto e registra service worker apenas em HTTPS",()=>{
 const html=readFileSync(join(root,"caixa-real.html"),"utf8");
 assert.match(html,/<link rel="manifest" href="\.\/manifest\.webmanifest">/);
 assert.match(html,/navigator\.serviceWorker\.register\('\.\/service-worker\.js'\)/);
 assert.match(html,/location\.protocol === 'https:'/);
});
test("atalhos antigos e raiz levam à caixa real",()=>{
 for (const path of ["index.html", "painel.html"]) {
  const html=readFileSync(join(root,path),"utf8");
  assert.ok(html.includes('http-equiv="refresh" content="0;url=./caixa-real.html"'));
  assert.ok(html.includes('href="./caixa-real.html"'));
  assert.doesNotMatch(html,/VISUAL PROGRAMADO|Cliente Exemplo/i);
 }
});
test("service worker nao armazena chamadas autenticadas nem API",()=>{
 const sw=readFileSync(join(root,"service-worker.js"),"utf8");
 assert.match(sw,/req\.headers\.has\("authorization"\)/);
 assert.match(sw,/url\.pathname\.includes\("\/api\/"\)/);
 assert.doesNotMatch(sw,/cache\.put\(|caches\.match\(/);
 assert.match(sw,/caches\.delete\(key\)/);
});

test("icones declarados sao arquivos validos, nao apenas caminhos",()=>{
 const manifest=JSON.parse(readFileSync(join(root,"manifest.webmanifest"),"utf8"));
 for(const icon of manifest.icons){
  const file=join(root,icon.src);
  assert.ok(existsSync(file),"icone inexistente: "+icon.src);
  const bytes=readFileSync(file);
  if(icon.type==="image/png"){
   assert.ok(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),"assinatura PNG invalida");
   const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
   const [expectedWidth,expectedHeight]=icon.sizes.split("x").map(Number);
   assert.equal(width,expectedWidth,"largura PNG divergente");
   assert.equal(height,expectedHeight,"altura PNG divergente");
  }else if(icon.type==="image/svg+xml"){
   const svg=bytes.toString("utf8");
   assert.ok(svg.startsWith("<svg "), "Elemento SVG ausente");
   const [w,h]=icon.sizes.split("x").map(Number);
   assert.ok(svg.includes('width="'+w+'"'),"Largura SVG divergente");
   assert.ok(svg.includes('height="'+h+'"'),"Altura SVG divergente");
  }else assert.fail("Tipo de icone nao suportado: "+icon.type);
 }
});

test("caixa real expõe paginação antiga usando a mesma API persistida no Operacional",()=>{
 const html=readFileSync(join(root,"caixa-real.html"),"utf8");
 assert.match(html,/id="historicoAntigo"/);
 assert.match(html,/Carregar mensagens antigas/);
 assert.match(html,/beforeMessageId:oldest\.id/);
 assert.match(html,/loadedMessages\.set\(message\.id, message\)/);
 assert.match(html,/olderHasMore = Boolean\(page\.hasMore\)/);
 assert.doesNotMatch(html,/localStorage\.setItem\([^)]*mensag/i);
});


test("interface usa a API de anexos existente e libera URLs temporarias",()=>{
 const html=readFileSync(join(root,"caixa-real.html"),"utf8");
 assert.ok(html.includes('callInbox("INBOX_MEDIA",{threadId,messageId})'));
 assert.ok(html.includes("URL.revokeObjectURL(attachmentUrl)"));
 assert.ok(html.includes('if(epoch!==attachmentEpoch||selected!==threadId||!$("anexoDialog").open)return;'));
 assert.ok(html.includes('image?mime:"application/octet-stream"'));
 assert.ok(html.includes('if(message.mediaId)'));
});

test("visualizacao de anexos valida tipo, tamanho e nome sem chamadas externas",()=>{
 const html=readFileSync(join(root,"caixa-real.html"),"utf8");
 const start=html.indexOf("function prepareReceivedAttachment(file)");
 const end=html.indexOf("async function openReceivedAttachment",start);
 assert.ok(start>=0&&end>start);
 const prepare=Function("atob","Blob",html.slice(start,end)+";return prepareReceivedAttachment;")(atob,Blob);
 for(const [mime,preview] of [["image/png",true],["image/jpeg",true],["image/svg+xml",false],["text/html",false],["application/pdf",false]]){
  const result=prepare({base64:"AQID",mime,filename:"pasta/teste.png"});
  assert.equal(result.image,preview);
  assert.equal(result.filename,"pasta_teste.png");
  assert.equal(result.blob.size,3);
  assert.equal(result.blob.type,preview?mime:"application/octet-stream");
 }
 for(const invalid of ["","%%%","A".repeat(11184816)]){
  assert.throws(()=>prepare({base64:invalid}));
 }
});

test("filtros da fila combinam busca, situacao e setor",()=>{
 const html=readFileSync(join(root,"caixa-real.html"),"utf8");
 const start=html.indexOf("function filterList()");
 const end=html.indexOf('$("filtroConversas").addEventListener',start);
 assert.ok(start>=0&&end>start);
 const rows=[
  {dataset:{search:"cliente joao",unread:"true",state:"PENDENTE",sector:"VENDAS"}},
  {dataset:{search:"fornecedor ciplan",unread:"false",state:"RESOLVIDA",sector:"PEDIDOS"}},
  {dataset:{search:"motorista",unread:"true",state:"EM_ATENDIMENTO",sector:""}}
 ];
 const elements={buscar:{value:""},conversas:{children:rows},filtroConversas:{value:""},filtroSetor:{value:""},semResultados:{hidden:true}};
 const normalize=value=>value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 const filter=Function("$","normalize","document",html.slice(start,end)+";return filterList;")(id=>elements[id],normalize,{querySelectorAll:()=>[]});
 for(const [query,state,sector,expected] of [["","","",3],["","unread","",2],["","PENDENTE","",1],["","","PEDIDOS",1],["","","unassigned",1],["João","","",1],["ciplan","unread","PEDIDOS",0]]){
  elements.buscar.value=query;elements.filtroConversas.value=state;elements.filtroSetor.value=sector;
  filter();
  assert.equal(rows.filter(row=>!row.hidden).length,expected);
 }
 assert.equal(elements.semResultados.hidden,false);
});
