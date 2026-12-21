import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";

const FIXTURE_PATH=resolve(process.cwd(),"harness/fixtures/basic-book/fixture.pdf");
type Rect={x:number;y:number;width:number;height:number};
function norm(r:Rect,w:number,h:number){return{x:r.x/w,y:(h-(r.y+r.height))/h,width:r.width/w,height:r.height/h};}
function round(v:number){return Math.round(v*1e6)/1e6;}
const regions={
 // Verified against PDF.js text positions: definition baselines are y=686 and y=667.
 textHighlight:{pageNumber:4,pdfRect:{x:58,y:658,width:500,height:44}},
 // The actual box is x=150,y=535,w=312,h=124; two points of padding retain its stroke.
 visualHighlight:{pageNumber:6,pdfRect:{x:148,y:533,width:316,height:128}},
 optionalGeometricHighlight:{pageNumber:8,pdfRect:{x:56,y:165,width:500,height:410}}
};
async function main(){const bytes=await readFile(FIXTURE_PATH);const sha256=createHash("sha256").update(bytes).digest("hex");const pdf=await PDFDocument.load(bytes,{updateMetadata:false});if(pdf.getPageCount()!==10)throw new Error(`Expected 10 pages, got ${pdf.getPageCount()}`);const p=pdf.getPage(0),w=p.getWidth(),h=p.getHeight();for(let i=0;i<10;i++){const q=pdf.getPage(i);if(q.getWidth()!==w||q.getHeight()!==h)throw new Error("Fixture page dimensions differ");}const measured=Object.fromEntries(Object.entries(regions).map(([k,v])=>{const n=norm(v.pdfRect,w,h);return[k,{...v,normalized:Object.fromEntries(Object.entries(n).map(([a,b])=>[a,round(b)]))}];}));console.log(JSON.stringify({fixture:{path:FIXTURE_PATH,byteSize:bytes.length,sha256,pageCount:10,pageWidth:w,pageHeight:h},measuredRegions:measured},null,2));console.log("Visually verify crops before copying values into fixture expectations.");}
main().catch(e=>{console.error(e);process.exitCode=1;});
