import {ABS_LABELS,absLabel,absFromLabel,AMB,ambFind,waNum,waPretty,useState,useEffect,h,BANK,DISC,SECT,left,newWorkshop,wkDate,ABS_FEE,absRef,absLink,EXTRA_ABS,GUIDE_URL} from '../shared.js';
import {sb,upload,signed,MAX_FILE} from '../supabase.js';
import AdminFees from './AdminFees.js';
import AdminDues from './AdminDues.js';
import AdminGroup from './AdminGroup.js';
import {posterEligible} from './PosterUpload.js';
import {oralEligible} from './OralUpload.js';

const clean=c=>{let v=String(c??"");if(/^[=@\t\r]/.test(v)||/^[+-](?![0-9])/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
const download=(name,rows)=>{const csv="\ufeff"+rows.map(r=>r.map(clean).join(",")).join("\r\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download=name;document.body.appendChild(a);a.click();a.remove()};

export default function Admin(P){
const{session,profile,logout,ct,setC,regOpen,setRegOpen}=P;
const[em,setEm]=useState(""),[pw,setPw]=useState(""),[er,setEr]=useState(""),[tab,setT]=useState("reg"),
[regs,setRegs]=useState([]),[abss,setAbss]=useState([]),[links,setLinks]=useState({}),[draft,setDraft]=useState(ct),[msg,setMsg]=useState(""),[q,setQ]=useState(""),[sf,setSf]=useState("All"),[enrs,setEnrs]=useState([]),[wkf,setWkf]=useState("All"),[pmail,setPmail]=useState(false),[pinc,setPinc]=useState(false),[pdl,setPdl]=useState(""),[omail,setOmail]=useState(false),[oinc,setOinc]=useState(false),[odl,setOdl]=useState("");
const isAdmin=!!(profile&&profile.is_admin);

const load=async()=>{
 const a=await sb.from("profiles").select("*").order("created_at",{ascending:false});if(a.error)setMsg(a.error.message);else setRegs(a.data||[]);
 const b=await sb.from("abstracts").select("*, profiles(first_name,last_name,email,phone)").order("created_at",{ascending:false});if(b.error)setMsg(b.error.message);else setAbss([...(b.data||[]),...EXTRA_ABS]);
 const c=await sb.from("workshop_enrollments").select("*, profiles(first_name,last_name,email,phone,institution,programme,smc,uhs_id,status)").order("created_at",{ascending:false});if(c.error)setMsg(c.error.message);else setEnrs(c.data||[])};
useEffect(()=>{if(isAdmin)load()},[isAdmin]);
useEffect(()=>{setDraft(ct)},[ct]);

if(session===undefined||(session&&profile===undefined))return h`<div class="w sec"><p class="mut">Loading...</p></div>`;
if(!session)return h`<div class="auth"><h2>Admin sign in</h2><div class="panel"><label>Email<input type="email" value=${em} onInput=${e=>setEm(e.target.value)}/></label><label>Password<input type="password" value=${pw} onInput=${e=>setPw(e.target.value)}/></label>${er&&h`<div class="err" role="alert">${er}</div>`}
<button class="btn block" onClick=${async()=>{setEr("");const{error}=await sb.auth.signInWithPassword({email:em.trim(),password:pw});if(error)setEr("Email or password is incorrect.")}}>Sign in</button></div></div>`;
if(!isAdmin)return h`<div class="w sec" style="max-width:480px"><h2>Not authorized</h2><p class="mut">This account does not have admin access. Ask an existing admin to enable it.</p><button class="btn o" onClick=${logout}>Log out</button></div>`;

const flash=t=>{setMsg(t);setTimeout(()=>setMsg(""),4000)};
const setStatus=async(table,id,status)=>{const{error}=await sb.from(table).update({status}).eq("id",id);if(error)return flash(error.message);
 table==="profiles"?setRegs(regs.map(r=>r.id==id?{...r,status}:r)):setAbss(abss.map(r=>r.id==id?{...r,status}:r))};
const setAbs=async(a,label)=>{const patch=absFromLabel(label);const{error}=await sb.from("abstracts").update(patch).eq("id",a.id);if(error)return flash(error.message);
 setAbss(abss.map(r=>r.id==a.id?{...r,...patch}:r))};
const setEnrStatus=async(id,status)=>{const{error}=await sb.from("workshop_enrollments").update({status}).eq("id",id);if(error)return flash(error.message);setEnrs(enrs.map(r=>r.id==id?{...r,status}:r))};
const setAdmin=async(u,on)=>{const nm=(u.first_name||"")+" "+(u.last_name||"");
 if(!window.confirm((on?"Make ":"Remove admin access from ")+nm.trim()+(on?" an admin? They will be able to review payments, abstracts and manage people.":"?")))return;
 const{error}=await sb.rpc("set_admin",{target:u.id,make_admin:on});if(error)return flash(error.message);
 setRegs(regs.map(r=>r.id==u.id?{...r,is_admin:on}:r));flash(on?nm.trim()+" is now an admin.":"Admin access removed.")};
const removePerson=async u=>{const nm=((u.first_name||"")+" "+(u.last_name||"")).trim()||u.email;
 if(!window.confirm("Permanently remove "+nm+" ("+u.email+")?\n\nThis deletes their account, payment details and abstracts. It cannot be undone."))return;
 const files=[[ "payment-proofs",u.proof_path],...abss.filter(a=>a.user_id==u.id).map(a=>["abstract-files",a.file_path]),...enrs.filter(r=>r.user_id==u.id).map(r=>["payment-proofs",r.proof_path]),...abss.filter(a=>a.user_id==u.id).map(a=>["payment-proofs",a.fee_proof_path]),...abss.filter(a=>a.user_id==u.id).map(a=>["poster-files",a.poster_path]),...abss.filter(a=>a.user_id==u.id).map(a=>["oral-files",a.oral_path])].filter(f=>f[1]);
 for(const b of ["payment-proofs","abstract-files","poster-files","oral-files"]){const paths=files.filter(f=>f[0]==b).map(f=>f[1]);if(paths.length)await sb.storage.from(b).remove(paths)}
 const{error}=await sb.rpc("remove_user",{target:u.id});if(error)return flash(error.message);
 setRegs(regs.filter(r=>r.id!=u.id));setAbss(abss.filter(a=>a.user_id!=u.id));setEnrs(enrs.filter(r=>r.user_id!=u.id));flash(nm+" has been removed.")};
const open=async(key,bucket,path)=>{try{const u=await signed(bucket,path);setLinks(l=>({...l,[key]:u}))}catch(e){flash(e.message)}};
const ed=(key,i,j,v)=>setDraft({...draft,[key]:draft[key].map((r,x)=>x==i?r.map((c,y)=>y==j?v:c):r)});
const wks=draft.workshops||[];
const edWk=(i,field,v)=>setDraft({...draft,workshops:wks.map((w,x)=>x==i?{...w,[field]:v}:w)});
const addWk=()=>setDraft({...draft,workshops:[...wks,newWorkshop()]});
const delWk=i=>{const n=enrs.filter(r=>r.workshop_id===wks[i].id).length;if(!window.confirm("Remove this workshop?"+(n?"\n\n"+n+" enrolment request(s) exist for it. They stay in the Workshop approvals tab but the workshop will no longer be listed publicly.":"")))return;setDraft({...draft,workshops:wks.filter((_,x)=>x!=i)})};
const toggleReg=async()=>{const next=regOpen!==true;
 if(!window.confirm(next?"Open registration? New sign-ups and registration fee submissions will be accepted. Abstracts, abstract fees and workshops are not affected.":"Close registration? New sign-ups and registration fee submissions will be blocked. Abstracts, abstract fees and workshops are not affected."))return;
 const{error}=await sb.from("app_settings").upsert({key:"registration_open",value:next,updated_at:new Date().toISOString()});
 if(error)return flash(error.message.includes("app_settings")?"Run supabase/registration_toggle.sql in the Supabase SQL Editor first.":error.message);
 setRegOpen(next);flash(next?"Registration is now OPEN.":"Registration is now CLOSED.")};
const saveContent=async()=>{const{error}=await sb.from("site_content").upsert({id:1,data:draft});if(error)return flash(error.message);setC(draft);flash("Saved. The public site now shows these changes.")};
const Sel=(v,fn,o)=>h`<select value=${v} onChange=${e=>fn(e.target.value)} style="width:auto">${o.map(x=>h`<option key=${x}>${x}</option>`)}</select>`;
const day=d=>d?new Date(d).toLocaleString():"";
const cnt=(arr,s)=>arr.filter(x=>x.status===s).length;
const absShown=abss.filter(a=>sf==="All"||(sf==="Accepted (all)"?a.status==="Accepted":absLabel(a)===sf));
const shown=regs.filter(r=>(sf==="All"||r.status===sf)&&(!q||(r.first_name+" "+r.last_name+" "+r.email+" "+(r.tx_id||"")+" "+(r.uhs_id||"")+" "+(r.phone||"")).toLowerCase().includes(q.toLowerCase())));

const enrShown=enrs.filter(r=>(sf==="All"||r.status===sf)&&(wkf==="All"||r.workshop_id===wkf)&&(!q||(((r.profiles?r.profiles.first_name+" "+r.profiles.last_name+" "+r.profiles.email+" "+(r.profiles.uhs_id||""):"")+" "+r.workshop_title).toLowerCase().includes(q.toLowerCase()))));
const wkTitle=r=>((ct.workshops||[]).find(w=>w.id===r.workshop_id)||{}).title||r.workshop_title||"Workshop";
const exportEnr=()=>download("ares26-workshop-enrolments.csv",[["Requested at","Workshop","First name","Last name","Email","WhatsApp number","Institution","UHS/SMC ID","Transaction date","Account name","Amount (PKR)","Transaction ID","Proof uploaded","Registration status","Enrolment status"],...enrs.map(r=>{const p=r.profiles||{};return[r.created_at,wkTitle(r),p.first_name,p.last_name,p.email,waPretty(p.phone)||p.phone,p.institution,p.uhs_id||"",r.tx_date,r.account_name,r.amount,r.tx_id,r.proof_path?"Yes":"No",p.status,r.status]})]);
const exportRegs=(list,name)=>download(name||"ares26-registrations.csv",[["Registered at","First name","Last name","Email","SMC student","WhatsApp number","Institution","Programme","Degree year","Transaction date","Account name","Amount (PKR)","Transaction ID","UHS/SMC ID","Ambassador code","Code valid","Proof uploaded","Status"],
 ...(list||regs).map(r=>[r.created_at,r.first_name,r.last_name,r.email,r.smc?"Yes":"No",waPretty(r.phone)||r.phone,r.institution,r.programme,r.degree_year,r.tx_date,r.account_name,r.amount,r.tx_id,r.uhs_id||"",r.ambassador_code,r.ambassador_code?(ambFind(r.ambassador_code)?"Yes":"No"):"",r.proof_path?"Yes":"No",r.status,r.dues_email_sent_at||""])]);
const approvedRegs=regs.filter(r=>r.status==="Approved");
const waList=regs.filter(r=>waNum(r.phone));
const exportWa=()=>download("ares26-whatsapp-list.csv",[["Name","WhatsApp number","WhatsApp number (digits only)"],...waList.map(r=>[((r.first_name||"")+" "+(r.last_name||"")).trim(),waPretty(r.phone),waNum(r.phone)])]);
const exportVcf=()=>{const v=waList.map(r=>{const n=((r.first_name||"")+" "+(r.last_name||"")).trim();return"BEGIN:VCARD\r\nVERSION:3.0\r\nFN:ARES26 "+n.replace(/[,;\r\n]/g," ")+"\r\nTEL;TYPE=CELL:+"+waNum(r.phone)+"\r\nEND:VCARD"}).join("\r\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([v],{type:"text/vcard;charset=utf-8"}));a.download="ares26-whatsapp-contacts.vcf";document.body.appendChild(a);a.click();a.remove()};
// Abstract list for cross-checking: the "Acceptance" column says Accepted / Rejected / Pending for every abstract
const acceptance=a=>a.status==="Accepted"?"Accepted":a.status==="Rejected"?"Rejected":"Pending";
const exportAbs=(list,name)=>download(name||"ares26-abstracts.csv",[["Ref no","Title","Acceptance","Category","Status detail","Author","Email","WhatsApp number","Presenting author","All authors","Discipline","Submitted at","File uploaded","Fee link generated","Fee link emailed","Fee status","Fee tx ID","Poster uploaded","Slides uploaded",...SECT],
 ...list.map(a=>{const p=a.profiles||{},au=(a.body&&a.body.authors)||[],pr=au.find(x=>x.presenting),ac=a.status==="Accepted";
  return[a.ref_no?absRef(a.ref_no):"",a.title,acceptance(a),a.category,absLabel(a),((p.first_name||"")+" "+(p.last_name||"")).trim(),p.email||"",waPretty(p.phone)||p.phone||"",pr?pr.name:"",au.map(x=>x.name+(x.presenting?" [PRESENTING]":"")+(x.email?" <"+x.email+">":"")+" ("+x.affiliation+")").join("; "),a.discipline,a.created_at,a.file_path?"Yes":"No",
   ac?(a.fee_link_at?"Yes":"No"):"",ac?(a.fee_email_sent_at||"No"):"",ac?a.fee_status:"",ac?(a.fee_tx_id||""):"",posterEligible(a)?(a.poster_path?"Yes":"No"):"",oralEligible(a)?(a.oral_path?"Yes":"No"):"",...SECT.map(s=>(a.body||{})[s])]})]);
const exportAbsShown=()=>exportAbs(absShown,sf==="All"?"ares26-abstracts.csv":"ares26-abstracts-"+sf.toLowerCase().replace(/[^a-z]+/g,"-").replace(/^-|-$/g,"")+".csv");

// Posters: only Accepted POSTER abstracts whose fee is Approved are listed
const posters=abss.filter(posterEligible),postersIn=posters.filter(a=>a.poster_path),
 posterShown=posters.filter(a=>(sf==="All"||(sf==="Uploaded"?!!a.poster_path:!a.poster_path))&&(!q.trim()||(a.title+" "+absRef(a.ref_no)+" "+(a.profiles?a.profiles.first_name+" "+a.profiles.last_name+" "+a.profiles.email:"")).toLowerCase().includes(q.trim().toLowerCase())));
const exportPosters=list=>download("ares26-posters.csv",[["Ref no","Title","Discipline","Presenting author","All authors","Submitted by","Email","WhatsApp number","Fee status","Poster uploaded","Poster uploaded at"],
 ...list.map(a=>{const p=a.profiles||{},au=(a.body&&a.body.authors)||[],pr=au.find(x=>x.presenting);
  return[a.ref_no?absRef(a.ref_no):"",a.title,a.discipline,pr?pr.name:"",au.map(x=>x.name+(x.presenting?" [PRESENTING]":"")).join("; "),((p.first_name||"")+" "+(p.last_name||"")).trim(),p.email||"",waPretty(p.phone)||p.phone||"",a.fee_status,a.poster_path?"Yes":"No",a.poster_at||""]})]);
const pTodo=posters.filter(a=>!a.poster_path&&a.ref_no&&a.profiles&&a.profiles.email&&(pinc||!a.poster_email_sent_at)),
 pNoMail=posters.filter(a=>!a.poster_path&&!(a.profiles&&a.profiles.email)).length,pSent=posters.filter(a=>!a.poster_path&&a.poster_email_sent_at).length;
const sendPoster=async(opts,okMsg)=>{setPmail(true);
 const{data,error}=await sb.functions.invoke("send-poster-emails",{body:{baseUrl:location.origin+import.meta.env.BASE_URL,guide:GUIDE_URL,deadline:pdl.trim(),...opts}});
 setPmail(false);
 if(error){let m=error.message;try{const j=error.context&&await error.context.json();if(j&&j.error)m=j.error}catch(e){}
  return window.alert("Email not sent.\n\n"+m+(/not found|404|Failed to send a request/i.test(m)?"\n\nHas the send-poster-emails function been deployed? See README.":""))}
 if(data&&data.test)return flash("Test email sent to "+data.to);
 if(data&&data.updated&&data.updated.length){const m={};data.updated.forEach(u=>{m[u.id]=u});setAbss(prev=>prev.map(r=>m[r.id]?{...r,poster_email_sent_at:m[r.id].poster_email_sent_at}:r))}
 const bad=(data&&data.failed)||[],skip=(data&&data.skipped)||[];
 if(bad.length||skip.length)window.alert("Sent "+data.sent+" email"+(data.sent==1?"":"s")+".\n"+(bad.length?"\nFAILED:\n"+bad.map(x=>x.email+": "+x.error).join("\n"):"")+(skip.length?"\nSKIPPED:\n"+skip.map(x=>x.ref+": "+x.reason).join("\n"):""));
 else flash(data&&data.sent?okMsg||("Sent "+data.sent+" email"+(data.sent==1?"":"s")):"Nothing to send.")};
const sendPosterAll=()=>{if(!pTodo.length)return;
 if(!window.confirm("Send "+pTodo.length+" poster upload email"+(pTodo.length==1?"":"s")+"?\n\nOnly poster presenters with an approved fee who have not uploaded yet are included."+(pdl.trim()?"\n\nDeadline shown in the email: "+pdl.trim():"")))return;
 sendPoster({ids:pTodo.map(a=>a.id),resend:pinc})};
const sendPosterOne=a=>{if(a.poster_email_sent_at&&!window.confirm(absRef(a.ref_no)+" was already emailed on "+new Date(a.poster_email_sent_at).toLocaleString("en-GB")+". Send it again?"))return;
 sendPoster({ids:[a.id],resend:true},"Emailed "+a.profiles.email)};
const posterLink=a=>links["s"+a.id]?h`<a class="btn s" href=${links["s"+a.id]} target="_blank" rel="noopener">Open poster</a>`:h`<button class="btn s" onClick=${()=>open("s"+a.id,"poster-files",a.poster_path)}>View poster</button>`;
// Oral slides: only Accepted ORAL abstracts whose fee is Approved are listed
const orals=abss.filter(oralEligible),oralsIn=orals.filter(a=>a.oral_path),
 oralShown=orals.filter(a=>(sf==="All"||(sf==="Uploaded"?!!a.oral_path:!a.oral_path))&&(!q.trim()||(a.title+" "+absRef(a.ref_no)+" "+(a.profiles?a.profiles.first_name+" "+a.profiles.last_name+" "+a.profiles.email:"")).toLowerCase().includes(q.trim().toLowerCase())));
const exportOrals=list=>download("ares26-orals.csv",[["Ref no","Title","Discipline","Presenting author","All authors","Submitted by","Email","WhatsApp number","Fee status","Slides uploaded","Slides uploaded at"],
 ...list.map(a=>{const p=a.profiles||{},au=(a.body&&a.body.authors)||[],pr=au.find(x=>x.presenting);
  return[a.ref_no?absRef(a.ref_no):"",a.title,a.discipline,pr?pr.name:"",au.map(x=>x.name+(x.presenting?" [PRESENTING]":"")).join("; "),((p.first_name||"")+" "+(p.last_name||"")).trim(),p.email||"",waPretty(p.phone)||p.phone||"",a.fee_status,a.oral_path?"Yes":"No",a.oral_at||""]})]);
const oTodo=orals.filter(a=>!a.oral_path&&a.ref_no&&a.profiles&&a.profiles.email&&(oinc||!a.oral_email_sent_at)),
 oNoMail=orals.filter(a=>!a.oral_path&&!(a.profiles&&a.profiles.email)).length,oSent=orals.filter(a=>!a.oral_path&&a.oral_email_sent_at).length;
const sendOral=async(opts,okMsg)=>{setOmail(true);
 const{data,error}=await sb.functions.invoke("send-oral-emails",{body:{baseUrl:location.origin+import.meta.env.BASE_URL,guide:GUIDE_URL,deadline:odl.trim(),...opts}});
 setOmail(false);
 if(error){let m=error.message;try{const j=error.context&&await error.context.json();if(j&&j.error)m=j.error}catch(e){}
  return window.alert("Email not sent.\n\n"+m+(/not found|404|Failed to send a request/i.test(m)?"\n\nHas the send-oral-emails function been deployed? See README.":""))}
 if(data&&data.test)return flash("Test email sent to "+data.to);
 if(data&&data.updated&&data.updated.length){const m={};data.updated.forEach(u=>{m[u.id]=u});setAbss(prev=>prev.map(r=>m[r.id]?{...r,oral_email_sent_at:m[r.id].oral_email_sent_at}:r))}
 const bad=(data&&data.failed)||[],skip=(data&&data.skipped)||[];
 if(bad.length||skip.length)window.alert("Sent "+data.sent+" email"+(data.sent==1?"":"s")+".\n"+(bad.length?"\nFAILED:\n"+bad.map(x=>x.email+": "+x.error).join("\n"):"")+(skip.length?"\nSKIPPED:\n"+skip.map(x=>x.ref+": "+x.reason).join("\n"):""));
 else flash(data&&data.sent?okMsg||("Sent "+data.sent+" email"+(data.sent==1?"":"s")):"Nothing to send.")};
const sendOralAll=()=>{if(!oTodo.length)return;
 if(!window.confirm("Send "+oTodo.length+" slides upload email"+(oTodo.length==1?"":"s")+"?\n\nOnly oral presenters with an approved fee who have not uploaded yet are included."+(odl.trim()?"\n\nDeadline shown in the email: "+odl.trim():"")))return;
 sendOral({ids:oTodo.map(a=>a.id),resend:oinc})};
const sendOralOne=a=>{if(a.oral_email_sent_at&&!window.confirm(absRef(a.ref_no)+" was already emailed on "+new Date(a.oral_email_sent_at).toLocaleString("en-GB")+". Send it again?"))return;
 sendOral({ids:[a.id],resend:true},"Emailed "+a.profiles.email)};
const oralLink=a=>links["o"+a.id]?h`<a class="btn s" href=${links["o"+a.id]} target="_blank" rel="noopener">Open slides</a>`:h`<button class="btn s" onClick=${()=>open("o"+a.id,"oral-files",a.oral_path)}>View slides</button>`;

return h`<div class="w sec"><div style="display:flex;justify-content:space-between"><h2>Admin panel</h2><button class="btn o s" onClick=${logout}>Sign out</button></div>
${msg&&h`<div class="ok">${msg}</div>`}
<div class="card" style="margin-bottom:16px;padding:12px;display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between"><div><b>Registration: <span class=${"badge "+(regOpen===true?"Accepted":"Rejected")}>${regOpen===undefined?"Loading...":regOpen?"OPEN":"CLOSED"}</span></b><div class="mut" style="font-size:.82rem">Controls new sign-ups and registration fee submission only. Abstracts, abstract fees and workshops are separate.</div></div><button class=${"btn s"+(regOpen===true?" o dng":"")} disabled=${regOpen===undefined} onClick=${toggleReg}>${regOpen===true?"Close registration":"Open registration"}</button></div>
<div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap">${[["reg","Registrations"],["abs","Abstracts"],["pst","Posters"+(posters.length?" ("+postersIn.length+"/"+posters.length+")":"")],["ora","Oral slides"+(orals.length?" ("+oralsIn.length+"/"+orals.length+")":"")],["fee","Abstract fees"+(abss.filter(x=>x.status==="Accepted"&&x.fee_status==="Pending").length?" ("+abss.filter(x=>x.status==="Accepted"&&x.fee_status==="Pending").length+")":"")],["wk","Workshop approvals"+(cnt(enrs,"Pending")?" ("+cnt(enrs,"Pending")+")":"")],["grp","WhatsApp group"],["amb","Ambassadors"],["ct","Content"],["csv","Export"]].map(([k,l])=>h`<button key=${k} class=${"btn s"+(tab==k?"":" o")} onClick=${()=>{setT(k);setSf("All");setQ("");setWkf("All")}}>${l}</button>`)}<button class="btn o s" onClick=${load}>Refresh</button></div>
<div class="g c5" style="margin-bottom:16px">${[["Registrations",regs.length],["Pending",cnt(regs,"Pending")],["Approved",cnt(regs,"Approved")],["Abstracts",abss.length],["Awaiting review",cnt(abss,"Submitted")+cnt(abss,"Under Review")],["Accepted - Oral",abss.filter(x=>absLabel(x)==="Accepted - Oral Presentation").length],["Accepted - Poster",abss.filter(x=>absLabel(x)==="Accepted - Poster Presentation").length],["Workshop requests",cnt(enrs,"Pending")+" pending"]].map(([l,n])=>h`<div class="card" key=${l} style="padding:12px"><b style="font-size:1.4rem">${n}</b><div class="mut" style="font-size:.8rem">${l}</div></div>`)}</div>
${(tab=="reg"||tab=="abs"||tab=="wk"||tab=="pst"||tab=="ora")&&h`<label style="max-width:240px">Filter by ${tab=="pst"||tab=="ora"?"upload":"status"}<select value=${sf} onChange=${e=>setSf(e.target.value)}>${["All"].concat((tab=="pst"||tab=="ora")?["Uploaded","Not uploaded"]:tab!="abs"?["Pending","Approved","Rejected"]:["Submitted","Under Review","Accepted (all)","Accepted - Oral Presentation","Accepted - Poster Presentation","Rejected"]).map(x=>h`<option key=${x}>${x}</option>`)}</select></label>`}
${tab=="reg"&&h`<div><${AdminDues} regs=${regs} abss=${abss} setRegs=${setRegs} flash=${flash}/><div style="margin:12px 0"><button class="btn o s" disabled=${!approvedRegs.length} onClick=${()=>exportRegs(approvedRegs,"ares26-registrations-approved.csv")}>Download approved registrations as CSV (${approvedRegs.length})</button></div><input placeholder="Search name, email, UHS/SMC ID or transaction ID" value=${q} onInput=${e=>setQ(e.target.value)} style="margin-bottom:12px"/>
<div class="ov"><table><tr><th>Name</th><th>WhatsApp</th><th>UHS / SMC ID</th><th>Payment</th><th>Status</th><th>Manage</th></tr>${shown.map(u=>h`<tr key=${u.id}><td>${u.first_name} ${u.last_name}<br/><span class="mut">${u.email}</span><br/><span class="mut">${u.institution} · ${u.programme}</span></td>
<td>${u.phone?h`<b>${waPretty(u.phone)||u.phone}</b><br/><a href=${"https://wa.me/"+waNum(u.phone)} target="_blank" rel="noopener noreferrer">Open chat</a>`:h`<span class="mut">Not provided</span>`}</td>
<td>${u.uhs_id?h`<b>${u.uhs_id}</b>`:h`<span class="mut">${u.smc?"Not provided":"Non-SMC"}</span>`}</td>
<td>${u.proof_path?h`<span>PKR ${u.amount}<br/>ID ${u.tx_id}<br/>${u.account_name}<br/><span class="mut">${day(u.tx_date)}</span><br/>${u.ambassador_code&&h`<span>Code: <b>${u.ambassador_code}</b> ${ambFind(u.ambassador_code)?h`<span class="amb-tick" title="Matches an ambassador code">✓</span> <span class="mut">${ambFind(u.ambassador_code)[1]}</span>`:h`<span class="amb-x" title="No matching code">✕</span>`}</span><br/>`}${links["p"+u.id]?h`<a href=${links["p"+u.id]} target="_blank" rel="noopener">Open proof</a>`:h`<a onClick=${()=>open("p"+u.id,"payment-proofs",u.proof_path)}>View proof</a>`}</span>`:h`<span class="mut">No payment yet</span>`}</td>
<td>${Sel(u.status,v=>setStatus("profiles",u.id,v),["Pending","Approved","Rejected"])}</td>
<td>${u.is_admin&&h`<span class="badge Accepted" style="margin-bottom:6px">Admin</span><br/>`}${u.id===session.user.id?h`<span class="mut">You</span>`:h`<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn o s" onClick=${()=>setAdmin(u,!u.is_admin)}>${u.is_admin?"Remove admin":"Make admin"}</button>${!u.is_admin&&h`<button class="btn o s dng" onClick=${()=>removePerson(u)}>Remove</button>`}</div>`}</td></tr>`)}</table>${!shown.length&&h`<p class="mut">No registrations found.</p>`}</div></div>`}
${tab=="abs"&&h`<div><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:12px 0"><button class="btn o s" onClick=${exportAbsShown}>Download this list as CSV (${absShown.length})</button><span class="mut" style="font-size:.85rem">Includes an Acceptance column. It follows the status filter above.</span></div>${absShown.map(a=>h`<div class="card" key=${a.id} style="margin-bottom:10px"><b>${a.title}</b><div class="mut" style="font-size:.85rem">${a.profiles?a.profiles.first_name+" "+a.profiles.last_name+" · "+a.profiles.email:""}<br/>${a.discipline} · ${a.category}</div>${(a.body.authors||[]).length>0&&h`<div style="margin:8px 0;font-size:.9rem"><b>Authors:</b><ol style="margin:4px 0 0;padding-left:20px">${a.body.authors.map((x,i)=>h`<li key=${i}>${x.name}${x.presenting&&h`<b> (presenting)</b>`} · ${x.email?h`<a href=${"mailto:"+x.email}>${x.email}</a>`:h`<span class="mut">no email</span>`} · <span class="mut">${x.affiliation}</span></li>`)}</ol></div>`}${SECT.map(s=>h`<p key=${s} style="margin:6px 0;font-size:.9rem"><b>${s}:</b> ${a.body[s]}</p>`)}
${a.file_path&&(links["a"+a.id]?h`<p><a href=${links["a"+a.id]} target="_blank" rel="noopener">Open attached file</a></p>`:h`<p><a onClick=${()=>open("a"+a.id,"abstract-files",a.file_path)}>View attached file</a></p>`)}
${a.poster_path&&posterEligible(a)&&h`<p style="margin:8px 0 0">${posterLink(a)} <span class="mut" style="font-size:.85rem">Poster file</span></p>`}
${a.oral_path&&oralEligible(a)&&h`<p style="margin:8px 0 0">${oralLink(a)} <span class="mut" style="font-size:.85rem">Slides file</span></p>`}
${a.status==="Accepted"&&h`<p class="mut" style="margin:10px 0 0;font-size:.88rem">${absRef(a.ref_no)} · Fee: <b>${a.fee_link_at?a.fee_status:"link not generated"}</b>. Manage it in the <a onClick=${()=>setT("fee")}>Abstract fees</a> tab.</p>`}
<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px"><span class=${"badge "+a.status.replace(/ /g,"")}>${absLabel(a)}</span>
<button class="btn s" disabled=${absLabel(a)==="Accepted - Oral Presentation"} onClick=${()=>setAbs(a,"Accepted - Oral Presentation")}>Accept - Oral</button>
<button class="btn s" disabled=${absLabel(a)==="Accepted - Poster Presentation"} onClick=${()=>setAbs(a,"Accepted - Poster Presentation")}>Accept - Poster</button>
<button class="btn o s dng" disabled=${a.status==="Rejected"} onClick=${()=>setAbs(a,"Rejected")}>Reject</button>
${Sel(absLabel(a),v=>setAbs(a,v),ABS_LABELS)}</div></div>`)}${!abss.length&&h`<p class="mut">No abstracts yet.</p>`}</div>`}
${tab=="pst"&&h`<div><p class="mut">Only <b>Accepted poster</b> abstracts whose PKR ${ABS_FEE} fee is <b>Approved</b> appear here. Authors upload their poster from the Abstract acceptance section of their dashboard.</p>
<div class="card" style="margin-bottom:14px"><b>Email poster upload reminders</b>
<p class="mut" style="font-size:.88rem;margin:6px 0 10px">Emails each poster presenter whose fee is approved and who has not uploaded yet, with a link to their dashboard and the Presenter Guidelines. One email per abstract. Posters already uploaded are skipped.</p>
<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end"><label style="margin:0;max-width:240px;font-size:.88rem">Upload deadline in the email (optional)<input value=${pdl} placeholder="e.g. 28 Nov 2026" maxLength="60" onInput=${e=>setPdl(e.target.value)}/></label>
<button class="btn" disabled=${!pTodo.length||pmail} onClick=${sendPosterAll}>${pmail?"Sending...":"Send "+pTodo.length+" email"+(pTodo.length==1?"":"s")}</button><button class="btn o s" disabled=${pmail} onClick=${()=>sendPoster({test:true})}>Send test to me</button>
<label style="display:flex;gap:6px;align-items:center;margin:0;cursor:pointer;font-size:.88rem"><input type="checkbox" style="width:auto;margin:0" checked=${pinc} onChange=${e=>setPinc(e.target.checked)}/>Include already emailed</label></div>
<p class="mut" style="font-size:.85rem;margin:10px 0 0">Emailed so far: <b>${pSent}</b> of ${posters.length-postersIn.length} still waiting.${pNoMail?" "+pNoMail+" "+(pNoMail==1?"has":"have")+" no email address.":""}</p></div>
<div class="g c3" style="margin-bottom:14px">${[["Poster presenters (fee approved)",posters.length],["Posters uploaded",postersIn.length],["Not uploaded yet",posters.length-postersIn.length]].map(([l,v])=>h`<div class="card" key=${l} style="padding:12px"><b style="font-size:1.4rem">${v}</b><div class="mut" style="font-size:.8rem">${l}</div></div>`)}</div>
<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px"><input placeholder="Search title, name, email or ARES26-ABS-1001" value=${q} onInput=${e=>setQ(e.target.value)} style="flex:1;min-width:220px"/><button class="btn o s" disabled=${!posterShown.length} onClick=${()=>exportPosters(posterShown)}>Export list as CSV (${posterShown.length})</button></div>
${posterShown.map(a=>{const p=a.profiles||{},au=(a.body&&a.body.authors)||[],pr=au.find(x=>x.presenting);return h`<div class="card" key=${a.id} style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:flex-start"><div><b>${a.title}</b><div class="mut" style="font-size:.85rem">${absRef(a.ref_no)} · ${a.discipline}<br/>${pr?"Presenting: "+pr.name+" · ":""}${p.first_name?p.first_name+" "+p.last_name+" · "+p.email:""}</div></div><span class=${"badge "+(a.poster_path?"Accepted":"Pending")}>${a.poster_path?"Uploaded":"Not uploaded"}</span></div>
<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px">${a.poster_path?h`${posterLink(a)}<span class="mut" style="font-size:.85rem">${a.poster_at?"Uploaded "+day(a.poster_at):""}</span>`:h`<span class="mut" style="font-size:.88rem">Waiting for the author to upload.${a.poster_email_sent_at?" Emailed "+day(a.poster_email_sent_at)+".":""}</span>${a.profiles&&a.profiles.email&&h`<button class="btn s" disabled=${pmail} onClick=${()=>sendPosterOne(a)}>${a.poster_email_sent_at?"Resend email":"Send email"}</button>`}`}</div></div>`})}
${!posterShown.length&&h`<p class="mut">${posters.length?"No posters match this filter.":"No poster presenters with an approved fee yet."}</p>`}</div>`}
${tab=="ora"&&h`<div><p class="mut">Only <b>Accepted oral</b> abstracts whose PKR ${ABS_FEE} fee is <b>Approved</b> appear here. Authors upload their slides from the Abstract acceptance section of their dashboard.</p>
<div class="card" style="margin-bottom:14px"><b>Email slides upload reminders</b>
<p class="mut" style="font-size:.88rem;margin:6px 0 10px">Emails each oral presenter whose fee is approved and who has not uploaded yet, with a link to their dashboard and the Presenter Guidelines. One email per abstract. Authors who have already uploaded are skipped.</p>
<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end"><label style="margin:0;max-width:240px;font-size:.88rem">Upload deadline in the email (optional)<input value=${odl} placeholder="e.g. 28 Nov 2026" maxLength="60" onInput=${e=>setPdl(e.target.value)}/></label>
<button class="btn" disabled=${!oTodo.length||omail} onClick=${sendOralAll}>${omail?"Sending...":"Send "+oTodo.length+" email"+(oTodo.length==1?"":"s")}</button><button class="btn o s" disabled=${omail} onClick=${()=>sendOral({test:true})}>Send test to me</button>
<label style="display:flex;gap:6px;align-items:center;margin:0;cursor:pointer;font-size:.88rem"><input type="checkbox" style="width:auto;margin:0" checked=${oinc} onChange=${e=>setPinc(e.target.checked)}/>Include already emailed</label></div>
<p class="mut" style="font-size:.85rem;margin:10px 0 0">Emailed so far: <b>${oSent}</b> of ${orals.length-oralsIn.length} still waiting.${oNoMail?" "+oNoMail+" "+(oNoMail==1?"has":"have")+" no email address.":""}</p></div>
<div class="g c3" style="margin-bottom:14px">${[["Oral presenters (fee approved)",orals.length],["Slides uploaded",oralsIn.length],["Not uploaded yet",orals.length-oralsIn.length]].map(([l,v])=>h`<div class="card" key=${l} style="padding:12px"><b style="font-size:1.4rem">${v}</b><div class="mut" style="font-size:.8rem">${l}</div></div>`)}</div>
<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px"><input placeholder="Search title, name, email or ARES26-ABS-1001" value=${q} onInput=${e=>setQ(e.target.value)} style="flex:1;min-width:220px"/><button class="btn o s" disabled=${!oralShown.length} onClick=${()=>exportOrals(oralShown)}>Export list as CSV (${oralShown.length})</button></div>
${oralShown.map(a=>{const p=a.profiles||{},au=(a.body&&a.body.authors)||[],pr=au.find(x=>x.presenting);return h`<div class="card" key=${a.id} style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:flex-start"><div><b>${a.title}</b><div class="mut" style="font-size:.85rem">${absRef(a.ref_no)} · ${a.discipline}<br/>${pr?"Presenting: "+pr.name+" · ":""}${p.first_name?p.first_name+" "+p.last_name+" · "+p.email:""}</div></div><span class=${"badge "+(a.oral_path?"Accepted":"Pending")}>${a.oral_path?"Uploaded":"Not uploaded"}</span></div>
<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px">${a.oral_path?h`${oralLink(a)}<span class="mut" style="font-size:.85rem">${a.oral_at?"Uploaded "+day(a.oral_at):""}</span>`:h`<span class="mut" style="font-size:.88rem">Waiting for the author to upload.${a.oral_email_sent_at?" Emailed "+day(a.oral_email_sent_at)+".":""}</span>${a.profiles&&a.profiles.email&&h`<button class="btn s" disabled=${omail} onClick=${()=>sendOralOne(a)}>${a.oral_email_sent_at?"Resend email":"Send email"}</button>`}`}</div></div>`})}
${!oralShown.length&&h`<p class="mut">${orals.length?"No orals match this filter.":"No oral presenters with an approved fee yet."}</p>`}</div>`}
${tab=="grp"&&h`<${AdminGroup} regs=${regs} setRegs=${setRegs} flash=${flash}/>`}
${tab=="fee"&&h`<${AdminFees} abss=${abss} setAbss=${setAbss} flash=${flash} links=${links} open=${open}/>`}
${tab=="wk"&&h`<div><p class="mut">Participants can only request a workshop once their registration is Approved. Approve a request to issue their ticket on the dashboard.</p>
<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px"><label style="max-width:260px">Workshop<select value=${wkf} onChange=${e=>setWkf(e.target.value)}><option value="All">All workshops</option>${(ct.workshops||[]).map(w=>h`<option key=${w.id} value=${w.id}>${w.title||"Untitled"}</option>`)}</select></label>
<input placeholder="Search name, email, ID or workshop" value=${q} onInput=${e=>setQ(e.target.value)} style="flex:1;min-width:200px;align-self:flex-end"/></div>
<div class="g c3" style="margin-bottom:14px">${["Pending","Approved","Rejected"].map(s=>h`<div class="card" key=${s} style="padding:12px"><b style="font-size:1.4rem">${cnt(enrs.filter(r=>wkf==="All"||r.workshop_id===wkf),s)}</b><div class="mut" style="font-size:.8rem">${s}</div></div>`)}</div>
${enrShown.map(r=>{const p=r.profiles||{},regOk=p.status==="Approved";return h`<div class="card" key=${r.id} style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start"><div><b>${wkTitle(r)}</b><div class="mut" style="font-size:.85rem">Requested ${day(r.created_at)}</div></div><span class=${"badge "+r.status}>${r.status}</span></div>
<div style="margin:10px 0;font-size:.9rem"><b>${p.first_name} ${p.last_name}</b><br/><span class="mut">${p.email}<br/>${p.institution}${p.programme?" · "+p.programme:""}${p.uhs_id?" · ID "+p.uhs_id:""}</span><br/>${p.phone&&h`<a href=${"https://wa.me/"+waNum(p.phone)} target="_blank" rel="noopener noreferrer">${waPretty(p.phone)||p.phone} (WhatsApp)</a>`}</div>
<div style="font-size:.85rem;margin-bottom:10px">Registration: <span class=${"badge "+(p.status||"Pending")}>${p.status||"Unknown"}</span>${!regOk&&h` <span class="amb-x">Registration is no longer approved. Review it before approving this workshop.</span>`}</div>
${r.proof_path?h`<div style="font-size:.85rem;margin-bottom:10px">Workshop fee: PKR ${r.amount}<br/>Transaction ID: ${r.tx_id}<br/>Account name: ${r.account_name}<br/><span class="mut">${day(r.tx_date)}</span><br/>${links["w"+r.id]?h`<a href=${links["w"+r.id]} target="_blank" rel="noopener">Open proof</a>`:h`<a onClick=${()=>open("w"+r.id,"payment-proofs",r.proof_path)}>View proof</a>`}</div>`:h`<div style="font-size:.85rem;margin-bottom:10px"><span class="mut">Free workshop or no payment proof submitted.</span></div>`}
<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn s" disabled=${r.status==="Approved"||!regOk} onClick=${()=>setEnrStatus(r.id,"Approved")}>Approve</button><button class="btn o s dng" disabled=${r.status==="Rejected"} onClick=${()=>setEnrStatus(r.id,"Rejected")}>Reject</button>${r.status!=="Pending"&&h`<button class="btn o s" onClick=${()=>setEnrStatus(r.id,"Pending")}>Reset to pending</button>`}</div></div>`})}
${!enrShown.length&&h`<p class="mut">No workshop requests found.</p>`}</div>`}
${tab=="amb"&&h`<div><p class="mut">These ambassador codes are built into the website. A participant who enters one of them gets a ✓ in Registrations. To add or remove codes, edit the AMB list in src/shared.js and redeploy.</p>
<div class="ov"><table><tr><th>Code</th><th>Ambassador</th><th>College</th><th>Registered with this code</th></tr>${AMB.map(([c,n,col])=>h`<tr key=${c}><td><b>${c}</b></td><td>${n}</td><td>${col}</td><td>${(l=>l.length?h`<b>${l.length}</b><br/>${l.map(r=>r.first_name+" "+r.last_name).join(", ")}`:"0")(regs.filter(r=>(r.ambassador_code||"").toUpperCase()===c))}</td></tr>`)}</table></div></div>`}
${tab=="ct"&&h`<div><h3>Key dates</h3>${draft.dates.map((d,i)=>h`<div key=${i} class="g c3" style="margin-bottom:8px"><input value=${d[0]} onInput=${e=>ed("dates",i,0,e.target.value)}/><input value=${d[1]} onInput=${e=>ed("dates",i,1,e.target.value)}/><input type="date" value=${d[2]} onInput=${e=>ed("dates",i,2,e.target.value)}/></div>`)}
<h3>Team</h3>${draft.team.map((d,i)=>h`<div key=${i} class="g c2" style="margin-bottom:8px"><input value=${d[0]} onInput=${e=>ed("team",i,0,e.target.value)}/><input value=${d[1]} onInput=${e=>ed("team",i,1,e.target.value)}/></div>`)}
<h3>FAQs</h3>${draft.faqs.map((d,i)=>h`<div key=${i} class="g c2" style="margin-bottom:8px"><input value=${d[0]} onInput=${e=>ed("faqs",i,0,e.target.value)}/><input value=${d[1]} onInput=${e=>ed("faqs",i,1,e.target.value)}/></div>`)}
<h3>Workshops</h3><p class="mut" style="margin-top:-6px">Shown on the public Workshop page. For the image, paste a direct link to an image hosted online (e.g. an Imgur link ending in .jpg/.png). Enter 0 for a fee that's free.</p>
${wks.map((w,i)=>h`<div key=${i} class="card" style="margin-bottom:12px;padding:16px">
<label>Title<input value=${w.title} placeholder="e.g. Suturing Skills Workshop" onInput=${e=>edWk(i,"title",e.target.value)}/></label>
<label style="margin-top:10px;display:block">Description<textarea value=${w.desc} placeholder="What the workshop covers, who it's for, duration, etc." onInput=${e=>edWk(i,"desc",e.target.value)}/></label>
<label style="margin-top:10px;display:block">Image link (Imgur or any direct image URL)<input type="url" value=${w.image} placeholder="https://i.imgur.com/example.jpg" onInput=${e=>edWk(i,"image",e.target.value)}/></label>
${w.image&&h`<img src=${w.image} alt="Preview" style="max-width:220px;max-height:140px;object-fit:cover;border-radius:8px;margin-top:8px;display:block"/>`}
<div class="g c3" style="margin-top:10px"><label>Date<input type="date" value=${w.date||""} onInput=${e=>edWk(i,"date",e.target.value)}/></label><label>Time<input value=${w.time||""} placeholder="e.g. 9:00 AM – 12:00 PM" onInput=${e=>edWk(i,"time",e.target.value)}/></label><label>Venue<input value=${w.venue||""} placeholder="Sargodha Medical College" onInput=${e=>edWk(i,"venue",e.target.value)}/></label></div>
<div class="g c2" style="margin-top:10px">
<label>Fee for SMCians (PKR)<input type="text" inputMode="decimal" value=${w.feeSmc} placeholder="0 = free" onInput=${e=>edWk(i,"feeSmc",e.target.value.replace(/[^\d.]/g,""))}/></label>
<label>Fee for non-SMCians (PKR)<input type="text" inputMode="decimal" value=${w.feeNon} placeholder="e.g. 500" onInput=${e=>edWk(i,"feeNon",e.target.value.replace(/[^\d.]/g,""))}/></label>
</div>
<div style="margin-top:12px;padding:12px;border:1px solid var(--line,#ddd);border-radius:10px"><label style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" style="width:auto;margin:0" checked=${!!w.full} onChange=${e=>edWk(i,"full",e.target.checked)}/><span><b>Grey out this workshop (full)</b></span></label>${w.full&&h`<label style="margin-top:10px;display:block">Message shown on the workshop<input value=${w.fullNote==null?"":w.fullNote} placeholder="Maximum occupancy achieved" onInput=${e=>edWk(i,"fullNote",e.target.value)}/></label>`}</div>
<button class="btn o s dng" style="margin-top:12px" onClick=${()=>delWk(i)}>Remove workshop</button></div>`)}
<button class="btn o" style="margin-bottom:16px" onClick=${addWk}>+ Add workshop</button><br/>
<button class="btn" onClick=${saveContent}>Save changes</button></div>`}
${tab=="csv"&&h`<div><p class="mut">Downloads open directly in Excel or Google Sheets. The WhatsApp list has each participant’s name and number; the .vcf file imports the same list straight into your phone’s contacts.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" onClick=${()=>exportRegs()}>Download registrations CSV (${regs.length})</button><button class="btn o" disabled=${!approvedRegs.length} onClick=${()=>exportRegs(approvedRegs,"ares26-registrations-approved.csv")}>Download approved registrations CSV (${approvedRegs.length})</button><button class="btn o" onClick=${()=>exportAbs(abss)}>Download abstracts CSV with acceptance (${abss.length})</button><button class="btn" onClick=${exportWa}>Download WhatsApp list (${waList.length})</button><button class="btn o" onClick=${exportVcf}>Download contacts .vcf (${waList.length})</button><button class="btn" onClick=${exportEnr}>Download workshop enrolments CSV (${enrs.length})</button><button class="btn o" onClick=${()=>exportPosters(posters)}>Download posters CSV (${posters.length})</button><button class="btn" onClick=${()=>exportOrals(orals)}>Download oral slides CSV (${orals.length})</button></div></div>`}</div>`}
