import React,{useState,useEffect,useRef} from 'react';
import htm from 'htm';
import LOGO from './assets/logo.webp';
import LOGO_LIGHT from './assets/logo-onwhite.webp';
export{useState,useEffect,useRef,LOGO,LOGO_LIGHT};
const fixProps=p=>{if(!p)return p;p={...p};if(typeof p.style==="string"){p.style=Object.fromEntries(p.style.split(";").filter(x=>x.includes(":")).map(x=>{const i=x.indexOf(":");return[x.slice(0,i).trim().replace(/-([a-z])/g,(m,c)=>c.toUpperCase()),x.slice(i+1).trim()]}))}if(p.class!=null){p.className=p.class;delete p.class}return p};
export const h=htm.bind((t,p,...c)=>React.createElement(t,fixProps(p),...c));
// Registration is now controlled from Admin panel (database setting app_settings.registration_open); see supabase/registration_toggle.sql.
// Master switch for new abstract submissions: set to true to reopen (also run supabase/open_abstracts.sql).
export const ABS_OPEN=false;
export const BANK="Bank, account title and account number will be announced by the organizing committee.";
export const FEES=[["SMC Students",500,"smc"],["Non SMC",1200,"non"],["With Ambassador Code",800,"amb"],["Post Graduate",1000,"pg"]];
export const ABS_FEE=500;
export const GUIDE_URL="https://drive.google.com/file/d/1kQegs2RKC7Y_Dajh6aou8fG7m-vBm8Ja/view?usp=drivesdk";
export const ABS_LABELS=["Submitted","Under Review","Accepted - Oral Presentation","Accepted - Poster Presentation","Rejected"];
export const absLabel=a=>a&&a.status==="Accepted"?"Accepted - "+(String(a.category).toLowerCase()==="poster"?"Poster":"Oral")+" Presentation":(a?a.status:"");
export const absFromLabel=l=>l==="Accepted - Oral Presentation"?{status:"Accepted",category:"Oral"}:l==="Accepted - Poster Presentation"?{status:"Accepted",category:"Poster"}:{status:l};
export const absRef=n=>"ARES26-ABS-"+n;
export const absSlug=n=>"abstract-submission-"+n;
export const absFeeRef=t=>{const m=/^abstract-submission-(\d+)$/.exec(t||"");return m?m[1]:null};
export const absLink=n=>location.origin+import.meta.env.BASE_URL+"#"+absSlug(n);
export const ACCTS=[["JazzCash","03227149136","Muhammad Akram"],["Easypaisa","03471786686","M. Ahsan Zubair"],["Easypaisa","03207064398","Muhammad Sabtain"]];
// Ambassador codes: [code, ambassador, college]. Hard-coded, edit here to add or remove.
export const AMB=[
["ARES-SH-101","Sahrish Hayat","Niazi Medical & Dental College, Sargodha"],
["ARES-MI-102","Misbah Iqbal","Faisalabad Medical University"],
["ARES-HA-103","Hamid Ali Khan","Rawalpindi Medical University"],
["ARES-HA-104","Hadia Asif","Rai Medical College"],
["ARES-MN-106","Muhammad Nuaman Umer Malik","Rai Medical College"],
["ARES-RZ-107","Rania Zafar","Niazi Medical & Dental College, Sargodha"],
["ARES-HM-108","Hafiz Mahboob Ashraf","Sheikh Zayed Medical College, Rahim Yar Khan"],
["ARES-AS-109","Aamina Sohail","Rawalpindi Medical University"],
["ARES-MA-110","Muhammad Awais","Poonch Medical College, Rawalakot"],
["ARES-MF-111","Mirza Faaz Baig","Ameer-ud-Din Medical College, Lahore"],
["ARES-FR-113","Faisal Rasheed","Rawalpindi Medical University"],
["ARES-AA-114","Ayesha Fatima","Gujranwala Medical College, Gujranwala"],
["ARES-MA-115","Muhammad Azlan","CMH Lahore Medical College"],
["ARES-AE-116","Alina Essa","Quaid-e-Azam Medical College, Bahawalpur"],
["ARES-MN-117","Maria Nawaz","Fatima Jinnah Medical University, Lahore"],
["ARES-AA-118","Aleeza","Faisalabad Medical University"],
["ARES-RMH-119","Rana Muhammad Haris","BDS, Niazi Medical College"],
["ARES-MS-120","Missal Sarwar","UMDC"],
["ARES-AT-125","Ifrah Tahir","Rai Medical College"]];
export const ambFind=c=>{const k=String(c||"").trim().toUpperCase();return AMB.find(a=>a[0]===k)||null};
export const DISC=["Medicine & Allied","Surgery & Allied","Pediatrics","Obstetrics & Gynecology","Public Health","Psychiatry & Psychology","Basic Medical Sciences","Medical Education","AI in Healthcare"];
export const SECT=["Introduction","Methodology","Results","Conclusion"];
export const DEF={dates:[["Oct 31","Registration opens","2026-10-31"],["Oct 31","Abstract submission opens","2026-10-31"],["Nov 15","Registration closes","2026-11-15"],["Nov 15","Abstract submission deadline","2026-11-15"],["Nov 19","Notification of acceptance","2026-11-19"],["Nov 19","Final PowerPoint / poster due","2026-11-19"],["Nov 30","ARES’26 main event","2026-11-30"]],
team:Array.from({length:10},(_,i)=>["Team Member "+(i+1),"Role / Title"]),
faqs:[["Who can attend?","Medical and allied health students, faculty and researchers. SMC students and external participants may register."],["Is it in person?","Yes. ARES’26 takes place on campus at Sargodha Medical College."],["How do I pay?","Pay by bank transfer, then upload your proof in step 3 of registration. Your status shows as Pending until the team verifies it."],["What can I submit?","Original research, case reports and reviews, as an oral or poster abstract. Use the structured format on the Abstracts page."],["Will there be workshops?","Yes. Details and enrolment will be posted on the Workshop page."]],
workshops:[]};
// Blank template for a new workshop row in the admin Content editor.
export const BLANK_WORKSHOP={title:"",desc:"",image:"",feeSmc:"",feeNon:"",date:"",time:"",venue:"",full:false,fullNote:"Maximum occupancy achieved"};
// Every workshop needs a stable id so enrolments can point at it. New ones get a random id; older ones saved before ids existed get w1, w2... by position.
export const newWorkshop=()=>({...BLANK_WORKSHOP,id:"w"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)});
export const withWkIds=l=>(Array.isArray(l)?l:[]).map((w,i)=>w&&w.id?w:{...w,id:"w"+(i+1)});
export const wkDate=d=>{if(!d)return"";const x=new Date(d+"T00:00:00");return isNaN(x)?d:x.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})};
// How a workshop fee should be shown on the public Workshop page: 0/blank -> Free.
export const feeLabel=v=>{const n=Number(v);return(v===""||v==null||isNaN(n))?"":n<=0?"Free":"PKR "+n.toLocaleString("en-US")};
export const left=iso=>{const d=Math.ceil((new Date(iso)-new Date())/864e5);return d>1?"IN "+d+" DAYS":d==1?"TOMORROW":d==0?"TODAY":"PASSED"};
export const NAV=[["home","Home"],["register","Registration"],["abstracts","Abstracts"],["workshops","Workshop"],["faqs","FAQs"],["dashboard","Dashboard"]];
export const Faq=({ct})=>h`<div class="ab-accs">${ct.faqs.map(([q,a],i)=>h`<${Acc} key=${q} t=${q} d=${a} i=${"faq"+i}/>`)}</div>`;


export const num=v=>{v=String(v).replace(/[^\d.]/g,"");const i=v.indexOf(".");return i<0?v:v.slice(0,i+1)+v.slice(i+1).replace(/\./g,"")};
// Normalises a phone number to international digits (Pakistan default): 0300... or 300... -> 92300..., +92 / 0092 kept.
export const waNum=raw=>{const r=String(raw||"").trim();let d=r.replace(/\D/g,"");if(!d)return"";if(r.startsWith("+"))return d;if(d.startsWith("00"))return d.slice(2);if(d.startsWith("0"))return"92"+d.slice(1);if(d.startsWith("92")&&d.length>=12)return d;if(d.length===10&&d[0]==="3")return"92"+d;return d};
export const waPretty=raw=>{const d=waNum(raw);if(!d)return"";return d.startsWith("92")&&d.length===12?"+92 "+d.slice(2,5)+" "+d.slice(5):"+"+d};
export const phoneClean=v=>String(v).replace(/[^\d+\-\s()]/g,"");


/* ---------- Shared UI: icons + accordion ---------- */
export const IC={
cal:"M8 2v4|M16 2v4|M3 10h18|M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
pin:"M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z|M12 7a3 3 0 1 0 0 6a3 3 0 0 0 0-6z",
clock:"M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z|M12 7v5l3 2",
words:"M4 7V5h16v2|M9 19h6|M12 5v14",
font:"M4 20l8-16 8 16|M7.5 14h9",
space:"M9 6h11|M9 12h11|M9 18h11|M4 4v16|M2.5 5.5L4 4l1.5 1.5|M2.5 18.5L4 20l1.5-1.5",
globe:"M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z|M3 12h18|M12 3c2.5 2.5 3.8 5.6 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3z",
file:"M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z|M14 3v5h5|M9 13h6|M9 17h6",
present:"M3 4h18|M5 4v11h14V4|M12 15v5|M8 20h8",
trophy:"M8 21h8|M12 17v4|M7 4h10v5a5 5 0 0 1-10 0z|M7 6H4v1a3 3 0 0 0 3 3|M17 6h3v1a3 3 0 0 1-3 3",
award:"M12 3a6 6 0 1 0 0 12a6 6 0 0 0 0-12z|M8.5 14L7 21l5-3 5 3-1.5-7",
grad:"M2 9l10-5 10 5-10 5z|M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5|M22 9v6",
chev:"M6 9l6 6 6-6",
alert:"M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z|M12 9.5v4|M12 17.2v.01",
check:"M5 12.5l4.5 4.5L19 7.5",
down:"M12 5v14|M6 13l6 6 6-6",
user:"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2|M12 3a4 4 0 1 0 0 8a4 4 0 0 0 0-8z",
users:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2|M9 3a4 4 0 1 0 0 8a4 4 0 0 0 0-8z|M22 21v-2a4 4 0 0 0-3-3.9|M16 3.1a4 4 0 0 1 0 7.8",
tool:"M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.6-.6-.6-2.6z",
cpu:"M6 6h12v12H6z|M9 2v4|M15 2v4|M9 18v4|M15 18v4|M2 9h4|M2 15h4|M18 9h4|M18 15h4",
heart:"M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z",
mail:"M3 5h18v14H3z|M3 7l9 6 9-6",
phone:"M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
arrow:"M5 12h14|M13 6l6 6-6 6",
lock:"M5 11h14v10H5z|M8 11V7a4 4 0 0 1 8 0v4"};
export const Ic=({n,size=22})=>h`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">${IC[n].split("|").map((d,i)=>h`<path key=${i} d=${d}/>`)}</svg>`;


export const Acc=({t,d,i})=>{const[o,setO]=useState(false),id="ab-acc-"+i;
return h`<div class=${"ab-acc"+(o?" open":"")}>
<h3 class="ab-acc-h"><button type="button" class="ab-acc-b" id=${id+"-b"} aria-expanded=${o} aria-controls=${id} onClick=${()=>setO(!o)}><span>${t}</span><span class="ab-chev"><${Ic} n="chev" size=${18}/></span></button></h3>
<div class="ab-acc-p" id=${id} role="region" aria-labelledby=${id+"-b"}><div><p>${d}</p></div></div></div>`};

// Abstract added by the organisers after the deadline (shown in Admin > Abstracts).
export const EXTRA_ABS=[{id:"5e0a7c1e-0000-4000-8000-00000000a001",user_id:null,
title:"Adherence to Anti-Tuberculosis Treatment Among Tuberculosis Patients",discipline:"Public Health",category:"Oral",status:"Submitted",created_at:"2026-11-15T12:00:00Z",file_path:null,ref_no:null,
profiles:{first_name:"Sana",last_name:"Akbar",email:"",phone:""},
body:{Introduction:"Tuberculosis (TB) is a major global public health problem, particularly in low- and middle-income countries. Adherence to anti-tuberculosis treatment (ATT) is essential for successful treatment and prevention of drug resistance. This study aimed to assess treatment adherence among TB patients and identify factors contributing to non-adherence in Pakistan.",
Methodology:"A descriptive cross-sectional study was conducted at the TB Care Facility, THQ Hospital Kallurkot, District Bhakkar, Pakistan. The study included 30 newly registered TB patients documented from December 2025 to January 2026. Data were collected through structured questionnaires and personal interviews. Information regarding demographic characteristics, type of TB, treatment initiation, adherence, reasons for non-adherence, counseling, and healthcare follow-up was assessed. Data were analyzed using frequencies and percentages.",
Results:"Among the 30 patients, 66.7% were male and 33.3% were female. Half of the patients were aged 19–39 years. Pulmonary TB was predominant, accounting for 96.7% of cases, while 3.3% had extra-pulmonary TB. All patients were newly registered and had treatment started immediately. Overall, 73.3% of patients showed good adherence, taking ≥90% of prescribed doses. Partial adherence was observed in 20%, while 6.7% had poor adherence. The major factors affecting adherence were lack of family support (26.7%), financial constraints (20%), forgetfulness (16.7%), inadequate counseling (13.3%), and medication side effects (10%).",
Conclusion:"The majority of TB patients demonstrated good adherence to anti-tuberculosis treatment. However, 26.7% had partial or poor adherence, which may increase the risk of treatment failure and drug-resistant TB. The major barriers were social, economic, behavioral, and healthcare-related. Improved patient counseling, family support, community education, and regular follow-up are recommended to improve treatment adherence.",
authors:[{name:"Dr. Sana Akbar",email:"",affiliation:"MBBS, Nishtar Medical University, Multan; Women Medical Officer, THQ Hospital Kallurkot, Bhakkar",presenting:true}]}}];
