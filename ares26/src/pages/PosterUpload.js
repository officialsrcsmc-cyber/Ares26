import {useState,h,GUIDE_URL} from '../shared.js';
import {sb,upload,signed,MAX_POSTER} from '../supabase.js';

// A poster can be uploaded only for an Accepted POSTER abstract whose PKR fee has been Approved (also enforced in supabase/poster_upload.sql)
export const posterEligible=a=>!!a&&a.status==="Accepted"&&String(a.category).toLowerCase()==="poster"&&a.fee_status==="Approved";
export const POSTER_ACCEPT=".pdf,.png,.jpg,.jpeg,.webp,.pptx";
const OK_EXT=/\.(pdf|png|jpe?g|webp|pptx)$/i;
const mb=n=>(n/1048576).toFixed(1)+" MB";

export default function PosterUpload({a,uid,onDone}){
const[file,setFile]=useState(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false),[ok,setOk]=useState(false),[link,setLink]=useState("");
const has=!!a.poster_path;
const pick=e=>{const x=e.target.files[0];setOk(false);
 if(!x){setFile(null);setErr("");return}
 if(!OK_EXT.test(x.name)){e.target.value="";setFile(null);return setErr("Choose a PDF, PNG, JPG, WebP or PowerPoint (.pptx) file.")}
 if(x.size>MAX_POSTER){e.target.value="";setFile(null);return setErr("That file is "+mb(x.size)+". The limit is 15 MB. Export a smaller version and try again.")}
 setErr("");setFile(x)};
const send=async()=>{
 if(!file||busy)return;
 setErr("");setBusy(true);
 try{const path=await upload("poster-files",uid,file);
  const{error}=await sb.from("abstracts").update({poster_path:path}).eq("id",a.id);
  if(error){try{await sb.storage.from("poster-files").remove([path])}catch(e){}throw error}
  // remove the poster this one replaces, so only the latest file is kept
  if(has){try{await sb.storage.from("poster-files").remove([a.poster_path])}catch(e){}}
  setFile(null);setOk(true);setLink("");if(onDone)await onDone()}
 catch(e){setErr(/row-level security|policy/i.test((e&&e.message)||"")?"Posters can only be uploaded once your abstract fee is approved.":(e&&e.message)||"Upload failed. Check your connection and try again.")}
 setBusy(false)};
const view=async()=>{try{setLink(await signed("poster-files",a.poster_path))}catch(e){setErr(e.message||"Could not open the file.")}};
return h`<div class="pst">
<p class="ab-lbl" style="margin:0 0 6px">Poster submission</p>
${has?h`<div class="ok" role="status">Poster received${a.poster_at?" on "+new Date(a.poster_at).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):""}. You can replace it until the poster deadline.</div>
<p style="margin:8px 0">${link?h`<a href=${link} target="_blank" rel="noopener">Open your uploaded poster</a>`:h`<a onClick=${view} style="cursor:pointer">View your uploaded poster</a>`}</p>`
:h`<p class="mut" style="font-size:.9rem;margin:0 0 8px">Your fee is approved. Upload your final poster here.</p>`}
<label>${has?"Replace poster":"Poster file"} (PDF, PNG, JPG, WebP or PPTX, max 15 MB)<input type="file" accept=${POSTER_ACCEPT} onChange=${pick}/></label>
${file&&h`<p class="mut" style="font-size:.85rem;margin:6px 0 0">${file.name} · ${mb(file.size)}</p>`}
${ok&&!has&&h`<div class="ok" role="status" style="margin-top:8px">Poster uploaded.</div>`}
${err&&h`<div class="err" role="alert" style="margin-top:8px">${err}</div>`}
<button class="btn" style="margin-top:10px" disabled=${!file||busy} aria-busy=${busy} onClick=${send}>${busy?"Uploading...":has?"Replace poster":"Upload poster"}</button>
<button type="button" class="btn o" style="margin-top:10px;display:block" onClick=${()=>window.open(GUIDE_URL,"_blank","noopener,noreferrer")}>Presenter Guidelines</button></div>`}
