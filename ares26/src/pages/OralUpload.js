import {useState,h,GUIDE_URL} from '../shared.js';
import {sb,upload,signed,MAX_ORAL} from '../supabase.js';

// Slides can be uploaded only for an Accepted ORAL abstract whose PKR fee has been Approved (also enforced in supabase/oral_upload.sql)
export const oralEligible=a=>!!a&&a.status==="Accepted"&&String(a.category).toLowerCase()==="oral"&&a.fee_status==="Approved";
export const ORAL_ACCEPT=".pptx,.ppt,.pdf";
const OK_EXT=/\.(pptx|ppt|pdf)$/i;
const mb=n=>(n/1048576).toFixed(1)+" MB";

export default function OralUpload({a,uid,onDone}){
const[file,setFile]=useState(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false),[ok,setOk]=useState(false),[link,setLink]=useState("");
const has=!!a.oral_path;
const pick=e=>{const x=e.target.files[0];setOk(false);
 if(!x){setFile(null);setErr("");return}
 if(!OK_EXT.test(x.name)){e.target.value="";setFile(null);return setErr("Choose a PowerPoint (.pptx or .ppt) or PDF file.")}
 if(x.size>MAX_ORAL){e.target.value="";setFile(null);return setErr("That file is "+mb(x.size)+". The limit is 25 MB. Compress the images in your slides or export a smaller version and try again.")}
 setErr("");setFile(x)};
const send=async()=>{
 if(!file||busy)return;
 setErr("");setBusy(true);
 try{const path=await upload("oral-files",uid,file);
  const{error}=await sb.from("abstracts").update({oral_path:path}).eq("id",a.id);
  if(error){try{await sb.storage.from("oral-files").remove([path])}catch(e){}throw error}
  // remove the slides this one replaces, so only the latest file is kept
  if(has){try{await sb.storage.from("oral-files").remove([a.oral_path])}catch(e){}}
  setFile(null);setOk(true);setLink("");if(onDone)await onDone()}
 catch(e){setErr(/row-level security|policy/i.test((e&&e.message)||"")?"Slides can only be uploaded once your abstract fee is approved.":(e&&e.message)||"Upload failed. Check your connection and try again.")}
 setBusy(false)};
const view=async()=>{try{setLink(await signed("oral-files",a.oral_path))}catch(e){setErr(e.message||"Could not open the file.")}};
return h`<div class="pst">
<p class="ab-lbl" style="margin:0 0 6px">Oral presentation slides</p>
${has?h`<div class="ok" role="status">Slides received${a.oral_at?" on "+new Date(a.oral_at).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):""}. You can replace them until the slides deadline.</div>
<p style="margin:8px 0">${link?h`<a href=${link} target="_blank" rel="noopener">Open your uploaded slides</a>`:h`<a onClick=${view} style="cursor:pointer">View your uploaded slides</a>`}</p>`
:h`<p class="mut" style="font-size:.9rem;margin:0 0 8px">Your fee is approved. Upload your final presentation slides here.</p>`}
<label>${has?"Replace slides":"Slides file"} (PPTX, PPT or PDF, max 25 MB)<input type="file" accept=${ORAL_ACCEPT} onChange=${pick}/></label>
${file&&h`<p class="mut" style="font-size:.85rem;margin:6px 0 0">${file.name} · ${mb(file.size)}</p>`}
${ok&&!has&&h`<div class="ok" role="status" style="margin-top:8px">Slides uploaded.</div>`}
${err&&h`<div class="err" role="alert" style="margin-top:8px">${err}</div>`}
<button class="btn" style="margin-top:10px" disabled=${!file||busy} aria-busy=${busy} onClick=${send}>${busy?"Uploading...":has?"Replace slides":"Upload slides"}</button>
<button type="button" class="btn o" style="margin-top:10px;display:block" onClick=${()=>window.open(GUIDE_URL,"_blank","noopener,noreferrer")}>Presenter Guidelines</button></div>`}
