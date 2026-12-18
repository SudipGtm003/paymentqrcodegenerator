(function(){
"use strict";
const $=id=>document.getElementById(id),STORE="payProfile.manual.v1";
let type="business",selectedNetwork="Fonepay",view="settings",editing=null,generated=null,importedPayload="",importBlocked=false,cameraStream=null,scanSession=0,state={profiles:[],history:[],active:""};
const clean=(s)=>String(s??"").trim();
function match(s,re,msg){const v=clean(s);if(!re.test(v))throw new Error(msg);return v;}
function validateProfile(p){
 if(p.type==="business"){
  const network=p.network||"Fonepay";
  if(!["Fonepay","NepalPay"].includes(network))throw new Error("Unsupported payment network.");
  const np=network==="NepalPay";
  if(np&&!p.source)throw new Error("NepalPay requires the original static QR; do not invent a merchant ID.");
  return {...p,network,
   name:match(p.name,/^[\x20-\x7E]{1,25}$/,"Enter the exact registered business name (1â€“25 ASCII characters)."),
   merchantId:match(p.merchantId,np?/^NCHL[A-Za-z0-9]{1,36}$/i:/^\d{16}$/,"Enter the verified merchant payment identifier."),
   terminalId:match(p.terminalId,np?/^[\x20-\x7E]{1,25}$/ : /^\d{6,7}$/,"Enter the verified terminal ID or label."),
   mcc:match(p.mcc,/^\d{4}$/,"Enter the verified four-digit MCC."),
   city:match(p.city,/^[\x20-\x7E]{1,15}$/,"Enter the registered location (1â€“15 ASCII characters).")
  };
 }
 if(p.type==="personal"){
  if(!["global","sanima"].includes(p.bankName))throw new Error("Select a supported bank.");
  const name=match(p.name,/^[\x20-\x7E]{1,70}$/,"Enter the exact account holder name (1â€“70 ASCII characters).");
  const accountNumber=match(p.accountNumber,p.bankName==="global"?/^\d{14}$/:/^\d{6,30}$/,"Enter the exact bank account number in the supported format.");
  const bankCode=p.bankName==="global"?"GLBBNPKA":"SNMANPKA";
  if(p.bankCode!==bankCode)throw new Error("Bank code does not match the selected bank.");
  return {...p,name,accountNumber,bankCode,accountType:p.bankName==="global"?"":match(p.accountType,/^[\x20-\x7E]{1,70}$/,"Enter exact bank account product name.")};
 }
 throw new Error("Select account type.");
}
function tlv(tag,value){if(!/^\d{2}$/.test(tag)||value.length<1||value.length>99)throw new Error("Invalid EMV field length.");return tag+String(value.length).padStart(2,"0")+value;}
function crc16(text){let crc=0xffff;for(let i=0;i<text.length;i++){crc^=text.charCodeAt(i)<<8;for(let b=0;b<8;b++)crc=((crc&0x8000)?(crc<<1)^0x1021:crc<<1)&0xffff;}return crc.toString(16).toUpperCase().padStart(4,"0");}
function parseTLV(raw){
 if(!/^[\x20-\x7E]+$/.test(raw))throw new Error("QR must contain ASCII EMV fields.");
 const fields=[],seen=new Set();for(let i=0;i<raw.length;){
 const tag=raw.slice(i,i+2),size=raw.slice(i+2,i+4);
 if(!/^\d{2}$/.test(tag)||!/^\d{2}$/.test(size))throw new Error("Invalid QR tag or length.");
 const n=Number(size);if(!n||i+4+n>raw.length||seen.has(tag))throw new Error("Malformed or duplicate QR field.");
 fields.push({tag,value:raw.slice(i+4,i+4+n)});seen.add(tag);i+=4+n;}
 return fields;
}
const field=(fields,tag)=>fields.find(f=>f.tag===tag)?.value;
function inspectBusiness(raw){
 raw=clean(raw);const fields=parseTLV(raw),last=fields.at(-1);
 if(fields[0]?.tag!=="00"||field(fields,"00")!=="01"||!["11","12"].includes(field(fields,"01"))||last?.tag!=="63"||last.value.length!==4||crc16(raw.slice(0,-4))!==last.value.toUpperCase())throw new Error("Invalid EMV QR or checksum.");
 if(field(fields,"53")!=="524"||field(fields,"58")!=="NP")throw new Error("Only Nepalese NPR QR is supported.");
 const candidates=[];
 for(const f of fields.filter(f=>Number(f.tag)>=26&&Number(f.tag)<=51)){
  try{const account=parseTLV(f.value),gui=field(account,"00")||"";
   if(gui.toLowerCase()==="fonepay.com")candidates.push({network:"Fonepay",merchantId:field(account,"07")});
   else if(/^NCHL[A-Za-z0-9]+$/i.test(gui))candidates.push({network:"NepalPay",merchantId:gui});
  }catch(_){}
 }
 if(candidates.length!==1)throw new Error("Expected exactly one supported Fonepay or NepalPay account block.");
 const extra=parseTLV(field(fields,"62")||"");
 const profile=validateProfile({type:"business",...candidates[0],source:raw,name:field(fields,"59"),terminalId:field(extra,"07"),mcc:field(fields,"52"),city:field(fields,"60")});
 return {raw,fields,extra,profile,kind:field(fields,"01")};
}
function decodeBusiness(raw){
 const d=inspectBusiness(raw);
 if(d.kind!=="11"||field(d.fields,"54")||field(d.extra,"51"))throw new Error("Use an original static QR with no transaction amount or provider reference.");
 return d;
}
function resetImport(){
 importedPayload="";importBlocked=false;$("network").value=selectedNetwork==="Personal"?"Fonepay":selectedNetwork;$("readDetails").hidden=true;$("readDetails").textContent="";
}
function blockImport(){
 importBlocked=true;importedPayload="";$("permission").checked=false;
 for(const k of ["name","merchantId","terminalId","mcc","city"])$(k).value="";
 $("network").value="";$("readDetails").hidden=true;$("readDetails").textContent="";
}
function fillScanned(raw){
 blockImport();
 const d=inspectBusiness(raw);if(selectedNetwork!==d.profile.network){selectedNetwork=d.profile.network;editing=null;updateNetworkUI();render();} $("qrRaw").value=d.raw;
 const categoryNames={"5311":"Department store","5411":"Grocery","5499":"Food store","5651":"Clothing","5661":"Shoes","5732":"Electronics","5812":"Restaurant","5814":"Fast food","5912":"Pharmacy","5948":"Bags, luggage and leather goods","5999":"Other retail","7011":"Hotel"};
 let reference=field(d.extra,"51");try{if(reference)reference=field(parseTLV(reference),"00")||reference;}catch(_){}
 const lines=[["Network",d.profile.network],["MCC",d.profile.mcc+(categoryNames[d.profile.mcc]?" ("+categoryNames[d.profile.mcc]+")":"")],["QR type",d.kind==="11"?"Static":"Dynamic"],["Amount",field(d.fields,"54")],["Store",field(d.extra,"03")],["Purpose",field(d.extra,"08")],["Bill number",field(d.extra,"01")],["Reference",reference],["Currency","NPR (524)"],["Checksum","Valid"]];
 $("readDetails").textContent=lines.filter(x=>x[1]).map(x=>x.join(": ")).join("\n");$("readDetails").hidden=false;
 for(const k of ["network","name","merchantId","terminalId","mcc","city"])$(k).value=d.profile[k];
 if(d.kind!=="11"||field(d.fields,"54")||field(d.extra,"51")){message("scanStatus","QR read successfully. Existing transaction QR is read-only; scan a static QR to save a profile.","error");return;}
 importedPayload=d.raw;importBlocked=false;
 message("scanStatus","QR decoded. Check all details and confirm the recipient before saving.","ok");
}
function ensureMatchingSource(profile){
 if(!profile.source){if(profile.network==="NepalPay")throw new Error("Original NepalPay QR required.");return null;}
 const d=decodeBusiness(profile.source);
 for(const k of ["network","name","merchantId","terminalId","mcc","city"])if((profile[k]||(k==="network"?"Fonepay":""))!==d.profile[k])throw new Error("Scanned QR details were changed. Use the original values or choose manual entry.");
 return d;
}
function setField(fields,tag,value){const i=fields.findIndex(f=>f.tag===tag);if(i<0)fields.push({tag,value});else fields[i]={tag,value};}
function amountValue(v){const s=match(v,/^\d{1,10}(?:\.\d{1,2})?$/,"Enter a positive amount with up to two decimals.");const [a,b=""]=s.split(".");const n=a.replace(/^0+(?=\d)/,"")+"."+b.padEnd(2,"0");if(n==="0.00")throw new Error("Amount must be greater than zero.");return n;}
function remarksValue(v){return match(v,/^[a-zA-Z0-9 -]{1,25}$/,"Enter 1â€“25 English letters, numbers, spaces or hyphens.");}
function randomHex(n){const a=new Uint8Array(n);crypto.getRandomValues(a);return Array.from(a,x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();}
function buildPayload(p,amountInput,remarksInput,bill){
 p=validateProfile(p);const amount=amountValue(amountInput),remarks=remarksValue(remarksInput);
 if(p.type==="personal"){
  if(p.bankName==="global"){
   // Exactly the five keys, order and string types in the genuine Global IME Dynamic QR samples.
   // The observed whole-number amount is represented as "10", not "10.00".
   const qrAmount=amount.replace(/\.00$/,"").replace(/(\.\d)0$/,"$1");
   return {amount,remarks,bill,payload:JSON.stringify({bankCode:p.bankCode,accountName:p.name,accountNumber:p.accountNumber,amount:qrAmount,remarks})};
  }
  // Sanima account-sharing QR: original four-key JSON, with no invented dynamic fields.
  // The requested amount and remarks appear on the local screen only.
  return {amount,remarks,bill,payload:JSON.stringify({accountNumber:p.accountNumber,accountName:p.name,bankCode:p.bankCode,accountType:p.accountType})};
 }
 // Prefer the verified source payload: preserve fields like 02 and Fonepay-specific subfields.
 const source=ensureMatchingSource(p);
 if(source){
  const fields=source.fields.filter(f=>!["54","63"].includes(f.tag)).map(f=>f.tag==="01"?{tag:"01",value:"12"}:f);
  const encodedAmount=p.network==="NepalPay"?amount.replace(/\.00$/,"").replace(/(\.\d)0$/,"$1"):amount;
  fields.splice(fields.findIndex(f=>f.tag==="53")+1,0,{tag:"54",value:encodedAmount});
  const extra=parseTLV(field(fields,"62"));setField(extra,"01",bill);setField(extra,"08",remarks);extra.sort((a,b)=>Number(a.tag)-Number(b.tag));
  setField(fields,"62",extra.map(f=>tlv(f.tag,f.value)).join(""));
  const body=fields.map(f=>tlv(f.tag,f.value)).join("")+"6304";
  return {amount,remarks,bill,payload:body+crc16(body)};
 }
 // EMV template reconstructed from the verified Fonepay merchant QR structure.
 // The supplied identifiers must be verified before use. No Fonepay-issued reference is fabricated.
 const account=tlv("00","fonepay.com")+tlv("07",p.merchantId);
 const additional=tlv("01",bill)+tlv("07",p.terminalId)+tlv("08",remarks);
 const body=tlv("00","01")+tlv("01","12")+tlv("26",account)+tlv("52",p.mcc)+tlv("53","524")+tlv("54",amount)+tlv("58","NP")+tlv("59",p.name)+tlv("60",p.city)+tlv("62",additional)+"6304";
 return {amount,remarks,bill,payload:body+crc16(body)};
}
function drawQR(text){const q=new QRCode(-1,0);q.addData(text);q.make();const n=q.getModuleCount(),scale=8,quiet=4,canvas=$("qrCanvas");canvas.width=canvas.height=(n+quiet*2)*scale;const c=canvas.getContext("2d");if(!c)throw new Error("Canvas unavailable.");c.fillStyle="#fff";c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle="#000";for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))c.fillRect((k+quiet)*scale,(r+quiet)*scale,scale,scale);}
function message(id,text,style=""){const e=$(id);e.className="status "+style;e.textContent=text;}
try{const raw=localStorage.getItem(STORE);if(raw){const s=JSON.parse(raw);if(Array.isArray(s.profiles)&&Array.isArray(s.history))state=s;}}catch(_){}
function save(){try{localStorage.setItem(STORE,JSON.stringify(state));message("storageStatus","Saved on this browser.","ok");}catch(_){message("storageStatus","Browser storage unavailable. Data will be lost when the page closes.","error");}}
function networkOf(p){return p.type==="personal"?"Personal":p.network||"Fonepay";}
function matchingProfiles(){return state.profiles.filter(p=>networkOf(p)===selectedNetwork);}
function current(){return matchingProfiles().find(p=>p.id===state.active);}
function showView(next){if(next!=="settings")stopScanner();if(next!=="reader"&&typeof stopReaderCam==="function")stopReaderCam();view=next;for(const [key,id,nav,webNav] of [["home","homePanel","navHome","webNavHome"],["settings","settingsPanel","navSettings","webNavSettings"],["generate","generatePanel","navGenerate","webNavGenerate"],["reader","readerPanel","navReader","webNavReader"],["history","historyPanel","navHistory","webNavHistory"]]){const panel=$(id),btn=$(nav),web=$(webNav); if(panel) panel.hidden=next!==key; for(const b of [btn,web]){if(!b)continue;if(next===key)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}}}
function updateNetworkUI(){
 const sel=$("networkSelect"); if(sel) sel.value=selectedNetwork;
 const b=$("business"),n=$("nepalpay"),p=$("personal");
 if(b&&n&&p){b.setAttribute("aria-pressed",String(selectedNetwork==="Fonepay"));n.setAttribute("aria-pressed",String(selectedNetwork==="NepalPay"));p.setAttribute("aria-pressed",String(selectedNetwork==="Personal"));}
 $("settingsTitle").textContent=selectedNetwork+" account settings";
 $("scanHeading").textContent="Scan original "+selectedNetwork+" QR";
 $("clearSource").hidden=selectedNetwork==="NepalPay";
}
function selectNetwork(network){
 if(!["Fonepay","NepalPay","Personal"].includes(network))return;
 stopScanner();editing=null;selectedNetwork=network;changeType(network==="Personal"?"personal":"business");blockImport();resetImport();$("qrRaw").value="";$("qrPhoto").value="";
 for(const k of ["accountNumber","accountType"])$(k).value="";
 $("permission").checked=false;updateNetworkUI();message("scanStatus",network==="NepalPay"?"Upload an original NepalPay static QR.":"Upload an original Fonepay QR or enter verified identifiers.");
 state.active=matchingProfiles()[0]?.id||"";save();render();showView(current()?"generate":"settings");
}
function updateBank(){
 const global=$("bankName").value==="global";
 $("bankCode").value=global?"GLBBNPKA":"SNMANPKA";
 $("accountTypeFields").hidden=global;
 $("accountNumber").placeholder=global?"14-digit account number":"Exact bank account number";
 $("setupNotice").textContent=global?"Global IME QR structure matches genuine samples and same-bank auto-fill worked in user testing. Other apps may ignore amount or remarks.":"Sanima's original personal QR works as an account-sharing QR. It does not support the requested amount or remarks in the tested apps.";
 $("permission").checked=false;
}
function changeType(t){stopScanner();if(type!==t){resetImport();$("qrRaw").value="";$("qrPhoto").value="";for(const k of ["name","merchantId","terminalId","mcc","city"])$(k).value="";}type=t;$("businessFields").hidden=t!=="business";$("personalFields").hidden=t!=="personal";$("nameLabel").textContent=t==="business"?"Registered business name":"Account holder name";$("permission").checked=false;if(t==="personal")updateBank();else $("setupNotice").textContent="Fonepay: verified manual identifiers or original QR. NepalPay: original static QR required. QR data is not proof of registration.";updateNetworkUI();}
function clearQR(){generated=null;$("qrCanvas").hidden=true;$("download").disabled=true;$("billPreview").textContent="";const p=current();$("qrRecipient").textContent=p?p.name:"No account selected";try{$("amountPreview").textContent=(p?.type==="personal"&&p.bankName==="sanima"?"Requested NPR ":"NPR ")+amountValue($("amount").value);}catch(_){$("amountPreview").textContent="NPR â€”";}$("remarksPreview").textContent=$("remarks").value?"Remarks: "+$("remarks").value:"";message("paymentStatus",p?"Enter details and click Generate QR.":"Save an account to begin.");}
function renderHistory(){const c=$("history");c.replaceChildren();const h=state.history.filter(x=>x.profile===state.active).slice(0,12);if(!h.length){const e=document.createElement("p");e.className="empty";e.textContent="No QR generated for this account.";c.append(e);return;}for(const x of h){const d=document.createElement("div");d.className="history-item";const a=document.createElement("span");a.textContent=x.remarks+" â€¢ "+x.bill;const b=document.createElement("b");b.textContent="NPR "+x.amount;d.append(a,b);c.append(d);}}
function render(){const select=$("profiles");select.replaceChildren();const placeholder=document.createElement("option");placeholder.value="";placeholder.textContent="Choose saved account";select.append(placeholder);for(const p of matchingProfiles()){const n=document.createElement("option");n.value=p.id;n.textContent=(p.type==="business"?"Business: ":"Personal: ")+p.name;select.append(n);}if(!current())state.active=matchingProfiles()[0]?.id||"";select.value=state.active;const p=current();$("generate").disabled=$("edit").disabled=$("remove").disabled=!p;$("activeRecipient").textContent=p?"Active: "+p.name:"Choose a saved account.";$("compatibility").textContent=p?.type==="personal"?(p.bankName==="global"?"Global IME: same-bank auto-fill worked in user testing. Cross-bank auto-fill and universal locking are not supported or verified.":"Sanima: account-sharing QR only. Requested amount and remarks appear on this page but must be entered manually in the payment app.") : p?.network==="NepalPay"?"NepalPay format from the supplied test and original static QR. Live payment compatibility is unverified; no provider-issued reference or payment confirmation.":"Fonepay business format worked in user testing. Always verify the recipient. No provider-issued reference, expiry or automatic payment confirmation.";$("amountLabel").textContent=p?.type==="personal"&&p.bankName==="sanima"?"Requested amount (display only)":"Amount (NPR)";$("remarksLabel").textContent=p?.type==="personal"&&p.bankName==="sanima"?"Requested remarks (display only)":"Remarks";$("generate").textContent=p?.type==="personal"&&p.bankName==="sanima"?"Generate account QR":"Generate QR";clearQR();renderHistory();}
const networkSel=$("networkSelect");
if(networkSel){networkSel.addEventListener("change",()=>selectNetwork(networkSel.value));}
const bBtn=$("business"),nBtn=$("nepalpay"),pBtn=$("personal");
if(bBtn&&nBtn&&pBtn){bBtn.addEventListener("click",()=>selectNetwork("Fonepay"));nBtn.addEventListener("click",()=>selectNetwork("NepalPay"));pBtn.addEventListener("click",()=>selectNetwork("Personal"));}
const nhome=$("navHome"),ng=$("navGenerate"),ns=$("navSettings"),nr=$("navReader"),nh=$("navHistory");
if(nhome) nhome.addEventListener("click",()=>showView("home"));
if(ng) ng.addEventListener("click",()=>showView("generate"));
if(ns) ns.addEventListener("click",()=>showView("settings"));
if(nr) nr.addEventListener("click",()=>showView("reader"));
if(nh) nh.addEventListener("click",()=>showView("history"));
const homeCreate=$("homeCreate"),homeScan=$("homeScan");
if(homeCreate) homeCreate.addEventListener("click",()=>showView("generate"));
if(homeScan) homeScan.addEventListener("click",()=>showView("reader"));
$("bankName").addEventListener("change",updateBank);
for(const id of ["name","merchantId","terminalId","mcc","city","accountNumber","bankCode","accountType"])$(id).addEventListener("input",()=>{$("permission").checked=false;});
function stopScanner(){
 scanSession++;if(cameraStream)cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null;
 $("cameraPreview").srcObject=null;$("cameraPreview").hidden=true;$("stopCamera").disabled=true;$("startCamera").disabled=false;
}
async function scanImage(image,sizes){
 // The provided reader uses jsQR and retries several image sizes. Bundle it locally.
 const w=image.videoWidth||image.naturalWidth||image.width,h=image.videoHeight||image.naturalHeight||image.height;
 if(!w||!h)return [];
 if(typeof jsQR==="function"){
  const c=document.createElement("canvas"),g=c.getContext("2d",{willReadFrequently:true});
  if(g)for(const max of sizes){
   const k=Math.min(1,max/Math.max(w,h));c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
   g.drawImage(image,0,0,c.width,c.height);
   const hit=jsQR(g.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:"attemptBoth"});
   if(hit?.data)return [{rawValue:hit.data}];
  }
 }
 if(typeof BarcodeDetector!=="undefined"){try{return await new BarcodeDetector({formats:["qr_code"]}).detect(image);}catch(_){}}
 return [];
}
$("parseQR").addEventListener("click",()=>{stopScanner();blockImport();try{fillScanned($("qrRaw").value);}catch(e){message("scanStatus",e.message,"error");}});
$("clearSource").addEventListener("click",()=>{stopScanner();blockImport();resetImport();$("qrRaw").value="";$("qrPhoto").value="";message("scanStatus","Manual Fonepay entry. Verify all registered identifiers.");});
$("qrRaw").addEventListener("input",()=>{stopScanner();blockImport();});
$("qrPhoto").addEventListener("change",async()=>{
 const file=$("qrPhoto").files?.[0];if(!file)return;stopScanner();const session=scanSession;blockImport();$("qrRaw").value="";message("scanStatus","Reading QR imageâ€¦");
 try{
  const bitmap=await createImageBitmap(file);try{
   const hits=await scanImage(bitmap,[1600,1000,700,2400,3200]);if(session!==scanSession)return;
   if(hits.length!==1)throw new Error("No unique readable QR code. Crop closer or paste decoded text.");
   fillScanned(hits[0].rawValue);
  }finally{bitmap.close();}
 }catch(e){if(session===scanSession)message("scanStatus",e.message,"error");}finally{$("qrPhoto").value="";}
});
$("startCamera").addEventListener("click",async()=>{stopScanner();let session=scanSession;blockImport();$("qrRaw").value="";try{
 if(!navigator.mediaDevices?.getUserMedia)throw new Error("Camera unavailable. Use HTTPS or upload a QR image.");
 $("startCamera").disabled=true;const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
 if(session!==scanSession){stream.getTracks().forEach(t=>t.stop());return;}cameraStream=stream;
 const video=$("cameraPreview");video.srcObject=stream;video.hidden=false;$("stopCamera").disabled=false;await video.play();
 message("scanStatus","Point your camera at an original merchant QR.");
 const tick=async()=>{if(session!==scanSession)return;try{
 if(video.readyState>=2){const hits=await scanImage(video,[1000,700]);if(session!==scanSession)return;if(hits.length===1){fillScanned(hits[0].rawValue);stopScanner();return;}}
 }catch(e){stopScanner();message("scanStatus",e.message,"error");return;}
 setTimeout(tick,250);};tick();
 }catch(e){stopScanner();message("scanStatus",e.message,"error");}});
$("stopCamera").addEventListener("click",stopScanner);
if(typeof window!=="undefined")window.addEventListener("pagehide",stopScanner);
document.addEventListener("visibilitychange",()=>{if(document.hidden){stopScanner();if(typeof stopReaderCam==="function")stopReaderCam();}});
$("profileForm").addEventListener("submit",e=>{e.preventDefault();try{
 if(type==="business"&&selectedNetwork!==$("network").value)throw new Error("Scan the selected payment network QR.");
 if(type==="business"&&importBlocked)throw new Error("Import a valid static QR or choose manual entry first.");
 if(!$("permission").checked)throw new Error("Confirm the verified account details.");
 const base={id:editing||randomHex(12),type,name:$("name").value};
 const p=validateProfile(type==="business"?{...base,network:$("network").value,merchantId:$("merchantId").value,terminalId:$("terminalId").value,mcc:$("mcc").value,city:$("city").value,source:importedPayload}:{...base,accountNumber:$("accountNumber").value,bankName:$("bankName").value,bankCode:$("bankCode").value,accountType:$("accountType").value});
 if(p.type==="business")ensureMatchingSource(p);
 if(p.type==="personal"&&p.bankName==="sanima"&&p.bankCode!=="SNMANPKA")throw new Error("Sanima bank code does not match the verified sample.");
 const i=state.profiles.findIndex(x=>x.id===p.id);if(i<0)state.profiles.push(p);else state.profiles[i]=p;state.active=p.id;editing=null;save();render();message("setupStatus","Account saved.","ok");showView("generate");
 }catch(err){message("setupStatus",err.message,"error");}});
$("profiles").addEventListener("change",()=>{state.active=$("profiles").value;save();render();});
$("edit").addEventListener("click",()=>{const p=current();if(!p)return;editing=p.id;selectedNetwork=networkOf(p);changeType(p.type);resetImport();showView("settings");importedPayload=p.type==="business"?(p.source||""):"";$("network").value=p.network||"Fonepay";$("qrRaw").value=importedPayload;$("name").value=p.name;if(p.type==="business")for(const id of ["merchantId","terminalId","mcc","city"])$(id).value=p[id];else {for(const id of ["accountNumber","bankName","bankCode","accountType"])$(id).value=p[id]||"";updateBank();}$("name").focus();message("setupStatus","Edit account, confirm details, and save.");});
$("remove").addEventListener("click",()=>{const p=current();if(!p||!confirm("Delete this account and local generation history?"))return;state.profiles=state.profiles.filter(x=>x.id!==p.id);state.history=state.history.filter(x=>x.profile!==p.id);state.active=matchingProfiles()[0]?.id||"";editing=null;save();render();});
$("amount").addEventListener("input",clearQR);$("remarks").addEventListener("input",clearQR);
$("paymentForm").addEventListener("submit",e=>{e.preventDefault();try{const p=current();if(!p)throw new Error("Choose a saved account.");const bill="BILL"+randomHex(8),q=buildPayload(p,$("amount").value,$("remarks").value,bill);drawQR(q.payload);generated=q;$("qrCanvas").hidden=false;$("download").disabled=false;$("qrRecipient").textContent=p.name;$("amountPreview").textContent=(p.type==="personal"&&p.bankName==="sanima"?"Requested NPR ":"NPR ")+q.amount;$("remarksPreview").textContent=(p.type==="personal"&&p.bankName==="sanima"?"Requested remarks (display only): ":"Remarks: ")+q.remarks;$("billPreview").textContent=(p.type==="personal"?"Local history reference (not encoded): ":"Local bill: ")+q.bill;state.history.unshift({profile:p.id,amount:q.amount,remarks:q.remarks,bill:q.bill});state.history=state.history.slice(0,100);save();renderHistory();message("paymentStatus",p.type==="personal"?(p.bankName==="global"?"Global IME QR generated. Same-bank auto-fill supported in the user's test; verify before paying.":"Sanima account QR generated. Amount and remarks are display only; enter them manually."):"QR generated locally. Payment not verified.","ok");}catch(err){clearQR();message("paymentStatus",err.message,"error");}});
$("download").addEventListener("click",()=>{if(!generated)return;const a=document.createElement("a");a.href=$("qrCanvas").toDataURL("image/png");a.download=generated.bill+".png";a.click();});
const previous=state.profiles.find(p=>p.id===state.active);selectedNetwork=previous?networkOf(previous):"Fonepay";changeType(selectedNetwork==="Personal"?"personal":"business");resetImport();save();render();/* QR Reader panel */
function readerParse(s){const d={};let i=0;while(i<s.length){const h=s.slice(i,i+4);if(!/^\d{4}$/.test(h))throw Error("format");const n=+h.slice(2),v=s.substr(i+4,n);if(v.length!==n)throw Error("format");d[h.slice(0,2)]=v;i+=4+n;}return d;}
function readerCrc(s){let c=0xFFFF;for(const b of new TextEncoder().encode(s)){c^=b<<8;for(let k=0;k<8;k++)c=(c&0x8000?(c<<1)^0x1021:c<<1)&0xFFFF;}return c.toString(16).toUpperCase().padStart(4,"0");}
const READER_MCC={"5311":"Department store","5411":"Grocery","5499":"Food store","5651":"Clothing","5661":"Shoes","5732":"Electronics","5812":"Restaurant","5814":"Fast food","5912":"Pharmacy","5948":"Bags, luggage and leather goods","5999":"Other retail","7011":"Hotel"};
function readerShow(text){
  $("readerOut").textContent="";$("readerMsg").textContent="";$("readerMsg").className="status";
  text=(text||"").trim();
  let d,m={},a={};
  try{
    d=readerParse(text);
    if(d["00"]!=="01")throw Error("format");
    for(let t=26;t<=51;t++){if(!d[t])continue;try{const x=readerParse(d[t]);if(/fonepay|^NCHL/i.test(x["00"]||"")){m=x;break;}}catch(e){}}
    if(d["62"])a=readerParse(d["62"]);
  }catch(e){
    $("readerMsg").textContent="This is not a merchant payment QR. Try a Fonepay QR, or paste text starting with 000201.";
    $("readerMsg").className="status error";return;
  }
  const valid=readerCrc(text.slice(0,-4))===text.slice(-4).toUpperCase();
  const code=d["52"];const np=/^NCHL/i.test(m["00"]||"");
  let ref=a["51"];try{ref=ref&&readerParse(ref)["00"]||ref}catch(e){}
  const rows=[
    ["Network",np?"NepalPay":m["00"]?"Fonepay":""],
    ["QR type",d["01"]==="11"?"Static":d["01"]==="12"?"Dynamic":d["01"]],
    ["Amount",d["54"]&&"Rs "+d["54"]],
    ["Store",a["03"]],
    ["Purpose",a["08"]],
    ["Bill number",a["01"]],
    ["Reference",ref],
    ["Business name",d["59"]],
    ["Merchant identifier",np?m["00"]:m["07"]||m["01"]],
    ["Terminal ID (terminal label)",a["07"]],
    ["Merchant category code",code&&code+(READER_MCC[code]?" ("+READER_MCC[code]+")":"")],
    ["City or location",[d["60"],d["58"]].filter(Boolean).join(", ")],
    ["Currency",d["53"]==="524"?"524 (NPR)":d["53"]],
    ["Checksum",valid?"Matches":"Does not match: the data may be damaged or edited"]
  ];
  const dl=document.createElement("dl");
  for(const [k,v] of rows){const r=document.createElement("div"),t=document.createElement("dt"),x=document.createElement("dd");t.textContent=k;x.textContent=v||"Not in this QR";r.append(t,x);dl.append(r);}
  $("readerOut").append(dl);
  if(!m["00"]){$("readerMsg").textContent="No Fonepay or NepalPay account block was found in this QR.";$("readerMsg").className="status error";}
}
$("readerGo").addEventListener("click",()=>{stopReaderCam();readerShow($("readerRaw").value);});
let readerStream=null,readerBusy=false;
function stopReaderCam(){if(readerStream){readerStream.getTracks().forEach(t=>t.stop());}readerStream=null;const v=$("readerVid");v.srcObject=null;v.hidden=true;$("readerCam").hidden=false;$("readerCamStop").hidden=true;}
function readerScan(s){if(readerStream!==s)return;const v=$("readerVid");if(v.videoWidth&&window.jsQR){const c=document.createElement("canvas"),g=c.getContext("2d",{willReadFrequently:true});const k=Math.min(1,1000/Math.max(v.videoWidth,v.videoHeight));c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);g.drawImage(v,0,0,c.width,c.height);const q=jsQR(g.getImageData(0,0,c.width,c.height).data,c.width,c.height);if(q&&q.data){stopReaderCam();$("readerRaw").value=q.data;readerShow(q.data);return;}}setTimeout(()=>readerScan(s),200);}
$("readerCam").addEventListener("click",async()=>{if(readerBusy)return;readerBusy=true;$("readerOut").textContent="";$("readerMsg").textContent="Opening cameraâ€¦";$("readerMsg").className="status";try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});readerStream=s;const v=$("readerVid");v.srcObject=s;v.hidden=false;await v.play();$("readerCam").hidden=true;$("readerCamStop").hidden=false;$("readerMsg").textContent="Point the camera at the QR.";readerScan(s);}catch(e){stopReaderCam();$("readerMsg").textContent="The camera could not be opened here. Allow camera access, or take a photo with the file button above.";$("readerMsg").className="status error";}finally{readerBusy=false;}});
$("readerCamStop").addEventListener("click",()=>{stopReaderCam();$("readerMsg").textContent="";$("readerMsg").className="status";});
$("readerFile").addEventListener("change",e=>{const f=e.target.files[0];if(!f)return;stopReaderCam();$("readerOut").textContent="";$("readerMsg").textContent="Readingâ€¦";$("readerMsg").className="status";const img=new Image(),url=URL.createObjectURL(f);img.onerror=()=>{$("readerMsg").textContent="That file could not be opened. Choose a JPG or PNG.";$("readerMsg").className="status error";};img.onload=()=>{URL.revokeObjectURL(url);const c=document.createElement("canvas"),g=c.getContext("2d",{willReadFrequently:true});for(const max of [1600,1000,700,2400]){const k=Math.min(1,max/Math.max(img.width,img.height));c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);g.drawImage(img,0,0,c.width,c.height);const q=window.jsQR&&jsQR(g.getImageData(0,0,c.width,c.height).data,c.width,c.height);if(q){$("readerRaw").value=q.data;readerShow(q.data);return;}}$("readerMsg").textContent="No QR code could be read. Crop closer to the QR and try again.";$("readerMsg").className="status error";};img.src=url;e.target.value="";});

const viewMap={home:"home",reader:"reader",generate:"generate",history:"history",settings:"settings"};
const isMobileUi=()=>window.matchMedia("(max-width: 900px)").matches;
const defaultView=()=>isMobileUi()?"home":(current()?"generate":"settings");
const startView=viewMap[location.hash.replace("#","")]||defaultView();
showView(startView);
window.addEventListener("hashchange",()=>{const v=viewMap[location.hash.replace("#","")]; if(v) showView(v);});
const webNavHome=$("webNavHome"),webNavGenerate=$("webNavGenerate"),webNavReader=$("webNavReader"),webNavHistory=$("webNavHistory"),webNavSettings=$("webNavSettings");
if(webNavHome) webNavHome.addEventListener("click",()=>showView("home"));
if(webNavGenerate) webNavGenerate.addEventListener("click",()=>showView("generate"));
if(webNavReader) webNavReader.addEventListener("click",()=>showView("reader"));
if(webNavHistory) webNavHistory.addEventListener("click",()=>showView("history"));
if(webNavSettings) webNavSettings.addEventListener("click",()=>showView("settings"));
let wasMobile=isMobileUi();
window.addEventListener("resize",()=>{const now=isMobileUi();if(now!==wasMobile){wasMobile=now;if(!location.hash)showView(defaultView());}});
})();
