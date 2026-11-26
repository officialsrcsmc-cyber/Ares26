import {useState,h,waNum,waPretty} from '../shared.js';
import {sb} from '../supabase.js';

// Admin > WhatsApp group: send the group link to participants. ONLY registrations with status "Approved" are ever listed or messaged
// (the two edge functions re-check this on the server). Four ways: broadcast list, one-click chats, email, WhatsApp Business API.
const DEFAULT_LINK="https://chat.whatsapp.com/IeooQ8jPauvJx1482F46EP";
const DEFAULT_MSG="Hello {name},\n\nYour ARES'26 registration is approved. Please join the official participants' WhatsApp group for announcements and updates:\n\n{link}\n\nRegards,\nARES'26 Organizing Committee\nSargodha Medical College";
const ls={get:(k,d)=>{try{return localStorage.getItem(k)||d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const clean=c=>{let v=String(c??"");if(/^[=@\t\r]/.test(v)||/^[+-](?![0-9])/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
const save=(name,type,data)=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove()};
const fullName=r=>((r.first_name||"")+" "+(r.last_name||"")).trim();
const when=d=>new Date(d).toLocaleString("en-GB");
const validLink=l=>/^https:\/\/chat\.whatsapp\.com\/\S+$/i.test(l);

export default function AdminGroup({regs,setRegs,flash}){
const[link,setLink]=useState(ls.get("ares26_grp_link",DEFAULT_LINK)),[msg,setMsg]=useState(ls.get("ares26_grp_msg",DEFAULT_MSG)),
[busy,setBusy]=useState(""),[incE,setIncE]=useState(false),[incW,setIncW]=useState(false),[hideDone,setHideDone]=useState(false),[q,setQ]=useState("");
const approved=regs.filter(r=>r.status==="Approved");
const withWa=approved.filter(r=>waNum(r.phone));
const withMail=approved.filter(r=>r.email);
const ok=validLink(link.trim()),msgOk=msg.includes("{link}");
const fill=r=>msg.replaceAll("{name}",(r&&r.first_name)||"there").replaceAll("{link}",link.trim());
const setL=v=>{setLink(v);ls.set("ares26_grp_link",v)},setM=v=>{setMsg(v);ls.set("ares26_grp_msg",v)};
const guard=()=>{if(!ok){window.alert("Paste the WhatsApp group invite link first (it starts with https://chat.whatsapp.com/).");return false}
 if(!msgOk){window.alert("The message must contain {link} so the group link is included.");return false}return true};

// 1. Broadcast list
const copyMsg=async()=>{if(!guard())return;try{await navigator.clipboard.writeText(fill({first_name:"there"}));flash("Message copied")}catch(e){window.prompt("Copy this message:",fill({first_name:"there"}))}};
const csv=()=>save("ares26-approved-whatsapp-list.csv","text/csv;charset=utf-8","\ufeff"+[["Name","WhatsApp number","WhatsApp number (digits only)"],...withWa.map(r=>[fullName(r),waPretty(r.phone),waNum(r.phone)])].map(r=>r.map(clean).join(",")).join("\r\n"));
const vcf=()=>save("ares26-approved-contacts.vcf","text/vcard;charset=utf-8",withWa.map(r=>"BEGIN:VCARD\r\nVERSION:3.0\r\nFN:ARES26 "+fullName(r).replace(/[,;\r\n]/g," ")+"\r\nTEL;TYPE=CELL:+"+waNum(r.phone)+"\r\nEND:VCARD").join("\r\n"));

// 2. One-click chats
const markManual=async r=>{const t=new Date().toISOString();const{error}=await sb.from("profiles").update({group_wa_manual_at:t}).eq("id",r.id);
 if(error)return flash("Could not save: "+error.message+" (has group_link.sql been run?)");setRegs(p=>p.map(x=>x.id===r.id?{...x,group_wa_manual_at:t}:x))};
const openChat=r=>{if(!guard())return;window.open("https://wa.me/"+waNum(r.phone)+"?text="+encodeURIComponent(fill(r)),"_blank","noopener");markManual(r)};

// 3 + 4. Server sends (email / WhatsApp API)
const call=async(fn,opts,what)=>{setBusy(fn);
 const{data,error}=await sb.functions.invoke(fn,{body:{link:link.trim(),message:msg,...opts}});setBusy("");
 if(error){let m=error.message;try{const j=error.context&&await error.context.json();if(j&&j.error)m=j.error}catch(e){}
  return window.alert(what+" not sent.\n\n"+m+(/not found|404|Failed to send a request/i.test(m)?"\n\nHas the "+fn+" function been deployed? See README.":""))}
 if(data&&data.test)return flash("Test sent to "+data.to);
 if(data&&data.updated&&data.updated.length){const key=fn==="send-group-emails"?"group_email_sent_at":"group_wa_sent_at",m={};data.updated.forEach(u=>{m[u.id]=u[key]});setRegs(p=>p.map(r=>m[r.id]?{...r,[key]:m[r.id]}:r))}
 const bad=(data&&data.failed)||[],skip=(data&&data.skipped)||[];
 if(bad.length||skip.length)window.alert("Sent "+data.sent+".\n"+(bad.length?"\nFAILED:\n"+bad.map(x=>(x.email||x.name)+": "+x.error).join("\n"):"")+(skip.length?"\nSKIPPED:\n"+skip.map(x=>(x.email||x.name)+": "+x.reason).join("\n"):""));
 else flash(data&&data.sent?"Sent "+data.sent+" "+what:"Nothing to send.")};
const mailTodo=withMail.filter(r=>incE||!r.group_email_sent_at),waTodo=withWa.filter(r=>incW||!r.group_wa_sent_at);
const sendMail=()=>{if(!guard()||!mailTodo.length)return;if(window.confirm("Email the group link to "+mailTodo.length+" approved registration"+(mailTodo.length==1?"":"s")+"?"))call("send-group-emails",{ids:mailTodo.map(r=>r.id),resend:incE},"emails")};
const sendWa=()=>{if(!guard()||!waTodo.length)return;if(window.confirm("Send the group link on WhatsApp to "+waTodo.length+" approved registration"+(waTodo.length==1?"":"s")+"? Each message is billed by WhatsApp."))call("send-group-whatsapp",{ids:waTodo.map(r=>r.id),resend:incW},"WhatsApp messages")};

const shown=withWa.filter(r=>(!hideDone||!r.group_wa_manual_at)&&(!q||(fullName(r)+" "+r.email+" "+r.phone).toLowerCase().includes(q.toLowerCase())));
const box=(t,d,body)=>h`<div class="card" style="margin-bottom:14px"><b>${t}</b><p class="mut" style="font-size:.88rem;margin:6px 0 10px">${d}</p>${body}</div>`;
const row="display:flex;gap:8px;flex-wrap:wrap;align-items:center";
const chk=(v,f,l)=>h`<label style="display:flex;gap:6px;align-items:center;margin:0;cursor:pointer;font-size:.88rem"><input type="checkbox" style="width:auto;margin:0" checked=${v} onChange=${e=>f(e.target.checked)}/>${l}</label>`;

return h`<div>
<p class="mut">Only registrations with status <b>Approved</b> are listed or messaged here (<b>${approved.length}</b> right now; ${withWa.length} with a WhatsApp number, ${withMail.length} with an email). Pending and rejected registrations never receive anything, and the server re-checks this on every send.</p>
${box("Group link and message","Paste your WhatsApp group invite link. {name} becomes each person's first name and {link} the group link. All four options below use this text.",h`
<label>WhatsApp group invite link<input placeholder="https://chat.whatsapp.com/..." value=${link} onInput=${e=>setL(e.target.value)}/></label>
${link&&!ok&&h`<div class="err">The link must start with https://chat.whatsapp.com/</div>`}
<label>Message<textarea rows="8" value=${msg} onInput=${e=>setM(e.target.value)}></textarea></label>
${!msgOk&&h`<div class="err">The message must contain {link}.</div>`}
<div style=${row}><button class="btn o s" onClick=${()=>setM(DEFAULT_MSG)}>Reset message</button></div>
<p class="mut" style="font-size:.85rem;margin:10px 0 0">Preview: <i>${fill({first_name:"Ayesha"}).slice(0,160)}...</i></p>`)}
${box("1. Broadcast list (WhatsApp Business app, free)","Download the approved participants as contacts, import them into your phone, then create a Broadcast list in WhatsApp Business (max 256 per list) and paste the copied message. Recipients must have saved your number to receive it.",h`
<div style=${row}><button class="btn" disabled=${!withWa.length} onClick=${vcf}>Download contacts .vcf (${withWa.length})</button><button class="btn o" disabled=${!withWa.length} onClick=${csv}>Download list CSV (${withWa.length})</button><button class="btn o" onClick=${copyMsg}>Copy message</button></div>`)}
${box("2. One-click WhatsApp chats","Opens a chat with the message already typed; you only press Send. Nothing is sent automatically, so there is no ban risk. Each person is marked once you open their chat.",h`
<div style=${row}><input placeholder="Search name, email or number" value=${q} onInput=${e=>setQ(e.target.value)} style="flex:1;min-width:200px;margin:0"/>${chk(hideDone,setHideDone,"Hide already opened")}</div>
<p class="mut" style="font-size:.85rem;margin:8px 0">Opened so far: <b>${withWa.filter(r=>r.group_wa_manual_at).length}</b> of ${withWa.length}.</p>
${shown.map(r=>h`<div key=${r.id} style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;padding:8px 0;border-top:1px solid #0001;font-size:.88rem"><div><b>${fullName(r)}</b> <span class="mut">${waPretty(r.phone)}</span>${r.group_wa_manual_at&&h`<br/><span class="mut">opened ${when(r.group_wa_manual_at)}</span>`}</div><button class=${"btn s"+(r.group_wa_manual_at?" o":"")} onClick=${()=>openChat(r)}>${r.group_wa_manual_at?"Open again":"Send on WhatsApp"}</button></div>`)}
${!shown.length&&h`<p class="mut">Nobody to show.</p>`}`)}
${box("3. Email the group link","Emails every approved registration once (needs the send-group-emails function and Resend, see README). Use the test first.",h`
<div style=${row}><button class="btn" disabled=${!mailTodo.length||!!busy} onClick=${sendMail}>${busy==="send-group-emails"?"Sending...":"Email "+mailTodo.length+" approved"}</button><button class="btn o s" disabled=${!!busy} onClick=${()=>guard()&&call("send-group-emails",{test:true},"email")}>Send test to me</button>${chk(incE,setIncE,"Include already emailed")}</div>
<p class="mut" style="font-size:.85rem;margin:8px 0 0">Already emailed: <b>${withMail.filter(r=>r.group_email_sent_at).length}</b> of ${withMail.length}.</p>`)}
${box("4. WhatsApp Business API (automatic, paid)","Sends the link as a WhatsApp message to every approved registration automatically through Meta's official API (needs the send-group-whatsapp function, an approved message template and a billing-enabled WhatsApp Business account, see README). Uses the template's two variables: first name and link, so the message text above is not used by this option.",h`
<div style=${row}><button class="btn" disabled=${!waTodo.length||!!busy} onClick=${sendWa}>${busy==="send-group-whatsapp"?"Sending...":"Send to "+waTodo.length+" approved"}</button><button class="btn o s" disabled=${!!busy} onClick=${()=>guard()&&call("send-group-whatsapp",{test:true},"message")}>Send test to my number</button>${chk(incW,setIncW,"Include already sent")}</div>
<p class="mut" style="font-size:.85rem;margin:8px 0 0">Already sent: <b>${withWa.filter(r=>r.group_wa_sent_at).length}</b> of ${withWa.length}.</p>`)}
</div>`}
