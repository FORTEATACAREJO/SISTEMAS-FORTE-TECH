// Catálogo declarativo de futuras conexões. Não instala adaptadores, não recebe segredos.
const definitions = [
 {id:"instagram",name:"Instagram Direct",channel:"social",icon:"◎",family:"Meta",features:["Mensagens","Atendimento"],details:"Centralizar mensagens de contas profissionais autorizadas.",needs:["Conta profissional elegível","Aplicativo Meta e permissões aprovadas","Adaptador de mensagens e webhook isolado"]},
 {id:"messenger",name:"Facebook Messenger",channel:"social",icon:"◉",family:"Meta",features:["Mensagens","Atendimento"],details:"Centralizar conversas das páginas autorizadas.",needs:["Página autorizada","Permissões da Meta","Adaptador e webhook isolado"]},
 {id:"telegram",name:"Telegram Bot",channel:"social",icon:"➤",family:"Telegram",features:["Mensagens","Documentos"],details:"Atendimento por um bot autorizado, sem acesso a contas pessoais.",needs:["Bot autorizado","Token no cofre do servidor","Adaptador e webhook isolado"]},
 {id:"google-drive",name:"Google Drive",channel:"documents",icon:"▱",family:"Google",features:["Documentos","Consulta"],details:"Localizar documentos autorizados para atendimento.",needs:["OAuth e escopos mínimos","Seleção de arquivos e permissões","Adaptador de consulta e auditoria"]},
 {id:"onedrive",name:"OneDrive / SharePoint",channel:"documents",icon:"☁",family:"Microsoft",features:["Documentos","Consulta"],details:"Consultar arquivos corporativos autorizados.",needs:["Aplicativo Entra ID","Consentimento e escopos mínimos","Adaptador de consulta e auditoria"]},
 {id:"forte-ia",name:"FORTE IA",channel:"automation",icon:"✦",family:"FORTE TECH",features:["Triagem","Sugestões","Resumo"],details:"Assistência inteligente ao operador, com revisão humana antes de enviar.",needs:["API FORTE IA validada","Permissões e política de dados","Limites de consumo e auditoria"]},
 {id:"forte-op",name:"FORTE OP",channel:"internal",icon:"▦",family:"FORTE TECH",features:["Clientes","Histórico"],details:"Reutilizar os vínculos existentes com o operacional; não cadastrar uma segunda integração.",needs:["Reutilizar sessão e permissões existentes","Validar contrato de consulta e vínculo"]},
 {id:"pedidos-ft",name:"PEDIDOS FT",channel:"internal",icon:"▤",family:"FORTE TECH",features:["OS","Documentos"],details:"Vincular mensagens a ordens e dossiês existentes, sem criar pedidos automaticamente.",needs:["Contrato de vínculo da OS","Permissões e auditoria","Validação contra duplicidade"]},
 {id:"forte-frete",name:"FORTE FRETE",channel:"internal",icon:"▣",family:"FORTE TECH",features:["Motoristas","Entregas"],details:"Consultar registros operacionais autorizados.",needs:["Contrato de consulta existente","Permissões e validação dos vínculos"]},
 {id:"forte-fiscal",name:"FORTE FISCAL",channel:"internal",icon:"▧",family:"FORTE TECH",features:["Documentos","Consulta"],details:"Consultar referências fiscais autorizadas sem interferir na emissão ou no banco fiscal.",needs:["API de consulta aprovada","Isolamento por estabelecimento","Nenhuma emissão ou alteração fiscal automática"]},
 {id:"forte-financeiro",name:"FORTE FINANCEIRO",channel:"internal",icon:"▥",family:"FORTE TECH",features:["Boletos","Comprovantes"],details:"Consultar referências financeiras autorizadas, sem movimentar valores.",needs:["Contrato de consulta aprovado","Permissões financeiras","Nenhuma ação bancária automática"]}
];
export const EXTENSOES=Object.freeze(definitions.map(p=>Object.freeze({...p,features:Object.freeze(p.features),needs:Object.freeze(p.needs),notReady:true,provider:null})));
export function filtrarCatalogo(plugins,{channel="all",query=""}={}){
 const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const term=norm(query).trim();
 return plugins.filter(p=>(channel==="all"||p.channel===channel)&&(!term||norm([p.name,p.family,p.details,...p.features].join(" ")).includes(term)));
}
export function statusConexao(c){
 if(!c)return "Não cadastrada";
 if(c.status==="verified"&&c.receiveEnabled&&c.sendEnabled)return "Envio e recebimento habilitados";
 if(c.status==="verified"&&c.receiveEnabled)return "Recebimento habilitado";
 if(c.status==="verified"&&c.sendEnabled)return "Envio habilitado";
 if(c.status==="verified")return "Verificada · canais desativados";
 if(c.status==="pending")return "Pendente de validação";
 if(c.status==="disabled"||c.status==="revoked")return "Desativada";
 return "Situação não confirmada";
}
