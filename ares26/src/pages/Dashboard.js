import {absLabel,useState,useEffect,h,num,LOGO,BANK,FEES,ACCTS,Ic,ambFind,DISC,SECT,left,wkDate,ABS_FEE,absRef,absSlug,ABS_OPEN,GUIDE_URL} from '../shared.js';
import {sb,upload,signed,MAX_FILE} from '../supabase.js';
import {AbstractFeeForm} from './AbstractFee.js';
import PosterUpload,{posterEligible} from './PosterUpload.js';

export default function Dashboard(P){
const{session,profile,abs,go,logout,refresh,ct,enr}=P,REG_OPEN=P.regOpen===true;
const[f,setF]=useState({}),[file,setFile]=useState(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false),[cv,setCv]=useState(null),[cbusy,setCbusy]=useState(false),[cpy,setCpy]=useState("");
if(session===undefined||(session&&profile===undefined))return h`<div class="dash"><p class="mut">Loading...</p></div>`;
if(!session)return h`<div class="auth"><h2>Dashboard</h2><p class="sub">Log in to see your registration and abstracts.</p><div class="panel"><button class="btn block" onClick=${()=>go("login")}>Log in</button></div></div>`;
if(!profile)return h`<div class="auth"><h2>Dashboard</h2><p class="sub">We could not load your registration. Try refreshing the page, or log out and back in.</p><div class="panel"><button class="btn o block" onClick=${logout}>Log out</button></div></div>`;
const set=k=>e=>setF({...f,[k]:e.target.value});
const I=(l,k,t="text")=>h`<label>${l}<input type=${t} value=${f[k]||""} onInput=${set(k)}/></label>`;
const ev=(ct.dates||[]).slice(-1)[0]||["Nov 30","ARES’26 main event","2026-11-30"];
const evDate=new Date(ev[2]+"T00:00:00");
const evText=isNaN(evDate)?ev[0]:evDate.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});
const days=isNaN(evDate)?null:Math.ceil((evDate-new Date())/864e5);
const cd=days===null?"":days>1?days+" days to go":days==1?"Tomorrow":days==0?"Today":"Event has passed";
const regLabel=profile.status==="Approved"?"Registered":profile.status==="Rejected"?"Payment rejected":profile.proof_path?"Payment under verification":"Payment required";
// One chip per abstract, so an author with several accepted abstracts sees each of them (with its reference number)
const absChips=abs.map((a,i)=>({a,t:(a.status==="Accepted"?absLabel(a):"Abstract "+a.status.toLowerCase())+(abs.length>1?" · "+(a.ref_no?absRef(a.ref_no):"#"+(i+1)):"")}));
const accN=abs.filter(a=>a.status==="Accepted").length;
const ref=String(profile.id).replace(/-/g,"").slice(0,6).toUpperCase();
const needPay=!profile.proof_path||profile.status==="Rejected";
// Once an abstract is accepted, its fee form(s) take the place of the registration payment form (abstracts can only be submitted by approved delegates)
const accAbs=abs.filter(a=>a.status==="Accepted"),showReg=needPay&&(accAbs.length===0||profile.status==="Rejected");
const feeBox=(a,body)=>h`<div class="item" key=${a.id} style="margin-bottom:16px"><p class="ab-lbl" style="margin:0 0 4px">${absRef(a.ref_no)}</p><b>${a.title}</b><div class="meta">${a.discipline}, ${a.category}</div><div style="margin-top:12px">${body}</div></div>`;
const feeSec=accAbs.length?h`<section class="dsec" id="abstract-fees"><h3>${accAbs.length>1?"Abstract fees: "+accAbs.length+" accepted abstracts":"Abstract fee payment"}</h3>${accAbs.length>1&&h`<p class="mut" style="font-size:.9rem;margin:0 0 10px">Each accepted abstract has its own PKR ${ABS_FEE} fee. Submit the payment details for each one separately.</p>`}${accAbs.map(a=>
 a.fee_status==="Approved"?feeBox(a,h`<div class="ok" role="status">Payment of PKR ${a.fee_amount||ABS_FEE} confirmed. Thank you, this abstract is fully registered.</div>`)
 :a.fee_status==="Pending"?feeBox(a,h`<div><div class="ok" role="status">Payment proof received. The team is verifying it.</div><dl class="kv"><dt>Amount</dt><dd>PKR ${a.fee_amount||ABS_FEE}</dd><dt>Transaction ID</dt><dd>${a.fee_tx_id}</dd><dt>Status</dt><dd><span class="badge Pending">Pending</span></dd></dl></div>`)
 :!a.fee_link_at?feeBox(a,h`<p class="sub" style="margin:0">Your abstract is accepted. Payment is not open yet. The organizing team will open it shortly.</p>`)
 :feeBox(a,h`<${AbstractFeeForm} a=${a} uid=${session.user.id} onDone=${refresh}/>`))}</section>`:null;
const code=(f.amb||"").trim().toUpperCase();
const checkCode=()=>{if(!code)return false;const ok=!!ambFind(code);setCv(ok);return ok};
const copy=async(k,v)=>{try{await navigator.clipboard.writeText(v);setCpy(k);setTimeout(()=>setCpy(""),1800)}catch(e){}};
const pay=async()=>{
 if(!f.txd||!f.acct||!f.amt||!f.tid||!file)return setErr("Fill in every field and choose your payment proof.");
 if(file.size>MAX_FILE)return setErr("File is larger than 5 MB.");
 if(code){const ok=cv===true?true:checkCode();if(!ok)return setErr("This ambassador code was not recognised. Check it or clear the field.")}
 setErr("");setBusy(true);
 try{const path=await upload("payment-proofs",profile.id,file);
  const row={tx_date:new Date(f.txd).toISOString(),account_name:f.acct.trim(),amount:Number(f.amt),tx_id:f.tid.trim(),proof_path:path};if(code)row.ambassador_code=code;
  const{error}=await sb.from("profiles").update(row).eq("id",profile.id);
  if(error)throw error;setF({});setFile(null);setCv(null);await refresh()}
 catch(e){setErr(e.message||"Upload failed. Try again.")}
 setBusy(false)};
return h`<div class="dash">
<div class="dtop"><h2>Dashboard</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn s" href=${GUIDE_URL} target="_blank" rel="noopener noreferrer">Presenter Guidelines</a><button class="btn o s" onClick=${logout}>Log out</button></div></div>
<section class="pass" aria-label="Delegate pass">
<div class="pass-top"><div class="lg"><img src=${LOGO} alt="ARES’26"/></div>
<p class="lbl">Delegate pass</p><h2 class="nm">${profile.first_name} ${profile.last_name}</h2>
<p class="inst">${profile.institution}${profile.programme?" — "+profile.programme:""}</p>
<div class="chips"><span class=${"chip "+profile.status}>${regLabel}</span>${absChips.map(c=>h`<span key=${c.a.id} class=${"chip"+(c.a.status==="Accepted"?" Approved":c.a.status==="Rejected"?" Rejected":"")}>${c.t}</span>`)}</div></div>
<div class="pass-bot"><p class="when">${evText}</p><p class="where">Sargodha Medical College, Sargodha</p>
<p class="ref">Registration ID</p><p class="refn">${ref}</p>
<p class="hint">${profile.status==="Approved"?h`Show this pass at the <b>registration desk</b> when you arrive.`:profile.status==="Rejected"?h`Upload a new payment proof below to get your pass.`:profile.proof_path?h`The team is verifying your payment. Your pass is confirmed once it is approved.`:h`Submit your payment details below to confirm your pass.`}</p>
${cd&&h`<div class="cd"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${cd}</div>`}</div>
</section>
${feeSec}
${showReg&&!REG_OPEN?h`<section class="dsec"><h3>Registration payment</h3><div class="item"><p class="sub" style="margin:0">Registration payments are currently closed. Please contact the organizing team at official.srcsmc@gmail.com if you need help.</p></div></section>`:showReg?h`<section class="dsec"><h3>${profile.status==="Rejected"?"Payment rejected: upload a new proof":"Complete your registration: payment"}</h3>
<div class="pf-sec"><p class="ab-lbl">Registration fee</p><div class="pf-grid">${FEES.map(([l,v,k])=>h`<div class=${"pf-card"+(k==="amb"?" dk":"")+((k==="smc"&&profile.smc)||(k==="non"&&!profile.smc)?" me":"")} key=${k}><span class="ab-ico sm"><${Ic} n=${k==="amb"?"heart":k==="pg"?"user":"users"}/></span><div><p class="ab-lbl">${l}</p><p class="ab-val">PKR ${v.toLocaleString("en-US")}</p>${((k==="smc"&&profile.smc)||(k==="non"&&!profile.smc))&&h`<span class="ab-pill">Your category</span>`}</div></div>`)}</div></div>
<div class="pf-sec"><p class="ab-lbl">Send payment to</p><div class="pf-grid">${ACCTS.map(([b,n,o])=>h`<div class="pf-card acct" key=${n}><span class="ab-ico sm"><${Ic} n="phone"/></span><div class="pf-body"><p class="ab-lbl">${b}</p><p class="ab-val pf-num">${n}</p><p class="ab-txt">${o}</p></div><button type="button" class="btn o s" onClick=${()=>copy(n,n)}>${cpy===n?"Copied ✓":"Copy"}</button></div>`)}</div><p class="mut" style="font-size:.9rem;margin:10px 0 0">Pay the fee, then enter the transfer details below.</p></div>
<div class="panel">${I("Transaction date & time","txd","datetime-local")}${I("Account name","acct")}<label>Amount (PKR)<input type="text" inputMode="decimal" autoComplete="off" value=${f.amt||""} onInput=${e=>{e.target.value=num(e.target.value);set("amt")(e)}}/></label>${I("Transaction ID","tid")}
<label>Ambassador Code (optional)<div class="amb-in"><input value=${f.amb||""} placeholder="Enter code if you have one" autoComplete="off" onInput=${e=>{set("amb")(e);setCv(null)}}/>${code&&h`<button type="button" class="btn o s" disabled=${cbusy} onClick=${checkCode}>${cbusy?"Checking...":"Verify"}</button>`}${cv===true&&h`<span class="amb-ok" role="status" aria-label="Code valid">✓</span>`}</div>${cv===true&&h`<span class="amb-msg ok">Valid code. The ambassador fee of PKR 800 applies.</span>`}${cv===false&&h`<span class="amb-msg bad">Code not recognised.</span>`}</label>
<label>Payment proof (image or PDF, max 5 MB)<input type="file" accept="image/*,.pdf" onChange=${e=>setFile(e.target.files[0]||null)}/></label>
${err&&h`<div class="err" role="alert">${err}</div>`}<button class="btn block" disabled=${busy} onClick=${pay}>${busy?"Uploading...":"Submit payment"}</button></div></section>`
:(needPay?null:h`<section class="dsec"><h3>Payment</h3><div class="item"><dl class="kv"><dt>Amount</dt><dd>PKR ${profile.amount}</dd><dt>Transaction ID</dt><dd>${profile.tx_id}</dd><dt>Status</dt><dd><span class=${"badge "+profile.status}>${profile.status}</span></dd></dl>${profile.status==="Pending"?h`<p class="mut" style="margin:10px 0 0;font-size:.9rem">Proof received. The team is verifying it.</p>`:""}</div></section>`)}
<section class="dsec"><h3>My workshops</h3>${(enr||[]).length?(enr||[]).map(e=>{
 const w=(ct.workshops||[]).find(x=>x.id===e.workshop_id)||{},ok=e.status==="Approved",no=e.status==="Rejected",
 tno=String(e.id).replace(/-/g,"").slice(0,8).toUpperCase(),
 date=wkDate(w.date)||"To be announced",time=w.time||"To be announced",venue=w.venue||"Sargodha Medical College";
 return h`<article class=${"tkt "+e.status} key=${e.id} aria-label=${"Workshop ticket: "+(w.title||e.workshop_title)}>
<div class="tkt-main"><p class="tkt-eye"><span>ARES’26</span><i aria-hidden="true"></i><span>Workshop ticket</span></p>
<h4 class="tkt-title">${w.title||e.workshop_title||"Workshop"}</h4>
<dl class="tkt-meta"><div><dt>Date</dt><dd>${date}</dd></div><div><dt>Time</dt><dd>${time}</dd></div><div class="wide"><dt>Venue</dt><dd>${venue}</dd></div></dl>
<p class="tkt-who"><span>Delegate</span>${profile.first_name} ${profile.last_name}</p></div>
<div class="tkt-stub"><span class=${"tkt-chip "+e.status}>${ok?"Confirmed":no?"Not approved":"Awaiting approval"}</span>
<div><p class="tkt-lbl">Ticket no.</p><p class="tkt-no">${tno}</p></div>
${ok?h`<span class="tkt-bars" aria-hidden="true"></span><p class="tkt-note">Admit one. Show at the workshop desk.</p>`:h`<p class="tkt-note">${no?"Contact the organizing team if you think this is a mistake.":"The team will confirm your seat soon."}</p>`}</div></article>`}):h`<p class="empty">${profile.status==="Approved"?"You have not enrolled in a workshop yet. Pick one to request your ticket.":"Workshop enrolment opens once your registration is approved."}</p>`}
<button class="btn o" onClick=${()=>go("workshops")}>${(enr||[]).length?"Browse workshops":"See workshops"}</button></section>
<section class="dsec"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px"><h3 style="margin:0">Abstract acceptance status</h3><a class="btn o s" href=${GUIDE_URL} target="_blank" rel="noopener noreferrer">Presenter Guidelines</a></div>${accN>1&&h`<p class="mut" style="font-size:.9rem;margin:0 0 10px">You have ${accN} accepted abstracts. Each one has its own reference number, payment link and PKR ${ABS_FEE} printing & setup fee, shown separately below.</p>`}${abs.length?abs.map(a=>{const st=a.status,steps=["Submitted","Under Review",st==="Rejected"?"Rejected":"Accepted"],at=steps.indexOf(st),
 msg=st==="Accepted"?"Congratulations! Your abstract has been accepted for "+(String(a.category).toLowerCase()==="poster"?"poster":"oral")+" presentation. Further instructions will be shared with you.":st==="Rejected"?"Unfortunately your abstract was not accepted this time. Thank you for submitting, and we hope to see you at ARES’26.":st==="Under Review"?"Your abstract is being reviewed by the scientific committee.":"We received your abstract. It will be reviewed soon.";
 return h`<div class=${"item astat "+st.replace(/ /g,"")} key=${a.id}><b>${a.title}</b><div class="meta">${a.discipline}, ${a.category}</div>${st==="Accepted"&&h`<span class="badge Accepted" style="margin-top:6px">${absLabel(a)}</span>`}
<ol class="trk" aria-label="Abstract progress">${steps.map((x,i)=>h`<li key=${x} class=${(i<at||(i==at&&st!=="Submitted"&&st!=="Under Review")?"done ":"")+(i==at?"cur":"")}><i aria-hidden="true">${i<at||(i==at&&(st==="Accepted"||st==="Rejected"))?(st==="Rejected"&&i==at?"✕":"✓"):i+1}</i><span>${x==="Accepted"?absLabel(a):x}</span></li>`)}</ol>
<p class="amsg" role="status">${msg}</p>
${st==="Accepted"&&h`<div style="margin-top:10px"><p class="mut" style="font-size:.9rem;margin:0 0 8px">${absRef(a.ref_no)} · Printing & setup fee: <span class=${"badge "+(a.fee_status==="Approved"?"Accepted":a.fee_status==="Rejected"?"Rejected":a.fee_status==="Pending"?"Pending":"Submitted")}>${a.fee_status==="Unpaid"?(a.fee_link_at?"PKR "+ABS_FEE+" due":"Link coming soon"):a.fee_status}</span></p>${posterEligible(a)?h`<div style="margin-top:12px"><${PosterUpload} a=${a} uid=${session.user.id} onDone=${refresh}/></div>`:String(a.category).toLowerCase()==="poster"&&h`<p class="mut" style="font-size:.88rem;margin:8px 0 0">Poster upload opens here once your printing & setup fee is approved.</p>`}</div>`}</div>`}):h`<p class="empty">You have not submitted an abstract yet. Submit one to see its acceptance status here.</p>`}
${ABS_OPEN&&h`<button class="btn" onClick=${()=>go("abstracts")}>New abstract</button>`}</section></div>`}
