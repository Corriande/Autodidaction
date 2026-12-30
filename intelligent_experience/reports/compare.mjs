import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const path='intelligent_experience/reports/before/'
const browser=await chromium.launch({channel:'chrome'})
try{
const p=await browser.newPage({baseURL:'http://127.0.0.1:5190',viewport:{width:1440,height:900}})
p.setDefaultTimeout(7000)
let posts=0
p.on('request',r=>{if(r.method()==='POST') posts++})
const click=name=>p.getByRole('button',{name,exact:true}).first().click()
const shot=name=>p.screenshot({path:path+name+'.png'})
const pdf=async()=>{const t=Date.now();await p.getByTestId('pdf-input').setInputFiles('phase2_harness/harness/fixtures/basic-book/fixture.pdf');await p.getByLabel('Page number').waitFor();return Date.now()-t}
await p.goto('/');await p.getByText('Subjects',{exact:true}).first().waitFor()
await shot('home')
console.log('textboxes',await p.getByRole('textbox').count(),'file ms',await pdf(),posts)
await p.locator('.textLayer').first().waitFor();await shot('reader')
await click('Subjects');await p.getByLabel('New subject name').fill('Spanish');await click('Create subject')
await p.getByText('Add article',{exact:true}).click()
await p.getByLabel('Article text').fill('Ayer tuve tiempo para leer. Hablamos por teléfono. Ayer hablamos por teléfono.')
await click('Save article');await click('Prepare');await click('Analyze passage')
await p.getByText(/segments verified/).waitFor();await shot('prepare')
await click('Notes');await p.getByLabel('Observation',{exact:true}).fill("I recognize tener")
await click('Preview note');await click('Approve note');await p.getByText('I recognize tener',{exact:true}).first().waitFor()
await shot('memory');await click('Review');await shot('review')
await click('Cards')
for (const [name,val] of [['Front','tuve'],['Back','I had']]) await p.getByRole('textbox',{name,exact:true}).fill(val)
await click('Save card');await click('Open practice');await click('Begin practice');await shot('game')
await click('Stop practice');await p.reload();await click('Notes')
await p.getByText('I recognize tener',{exact:true}).first().waitFor();await shot('return')
console.log('after reload',posts)
await p.goto('/interactive_repo_graph/#view=near&focus=garden&gg=true');await p.waitForTimeout(850);await shot('graph')
const runs=[]
for(const layout of ['A','B']) for(const width of [1024,1440])for(const fixture of ['EMPTY','RETURN','DENSE','MISSING','PARTIAL']){
const q=await browser.newPage({viewport:{width,height:width===1440?900:768}})
let posts=0;q.on('request',r=>{if(r.method()==='POST') posts++})
const empty=fixture==='EMPTY'
const invitation='<section><h1>What are you studying today?</h1><input aria-label="Question"><button>Ask</button><button>Open PDF</button></section>'
const resume=empty?'':'<section><h2>Continue studying</h2><button>Resume independence proof</button><button>Prepare Spanish</button><button>Due today</button></section>'
await q.setContent('<style>body{font:17px system-ui;background:#f7f7f2;color:#204634;max-width:900px;margin:6vh auto}section{background:white;padding:26px;margin:20px 0;border:1px solid #ddd}button,input{background:white;border:1px solid #aba;padding:14px;margin-right:6px;font:inherit;color:inherit}button:first-of-type{background:#204634;color:white}</style>AutoDidaction · Offline · '+fixture+' · Simulation<main>'+(layout==='A'?invitation+resume:resume+invitation)+(fixture==='PARTIAL'?'Refresh interrupted · Retry':fixture==='MISSING'?'Original disconnected · Choose file':'')+Array.from({length:fixture==='DENSE'?30:empty?0:2},(_,i)=>'<p>Subject '+(i+1)+'</p>').join('')+'</main><aside hidden><h2></h2><textarea></textarea><button>Inspect evidence</button><button>Return</button></aside><dialog>Example evidence <button>Back</button></dialog>')
await q.evaluate(()=>{let owner;const main=document.querySelector('main'),screen=document.querySelector('aside'),dialog=document.querySelector('dialog')
document.onclick=e=>{if(e.target.tagName!=='BUTTON')return;const id=e.target.textContent
if(id==='Return'){main.hidden=false;screen.hidden=true;owner.focus()}else if(id==='Inspect evidence')dialog.showModal();else if(id==='Back')dialog.close()
else{owner=e.target;screen.querySelector('h2').textContent=id;main.hidden=true;screen.hidden=false;screen.querySelector('textarea').focus()}}})
if(width===1024&&['RETURN','EMPTY','DENSE'].includes(fixture))await q.screenshot({path:path+layout+fixture+'.png'})
for(const id of empty?['Ask']:['Ask','Resume independence proof','Prepare Spanish']){
const t=Date.now(),btn=q.getByRole('button',{name:id,exact:true});if(id==='Ask')await q.getByLabel('Question').fill('What is a basis?')
const visible=(await btn.boundingBox()).y<768;await btn.click();await q.locator('textarea').fill('work')
await q.getByText('Inspect evidence').click();await q.getByText('Back',{exact:true}).click()
assert.equal(await q.locator('textarea').inputValue(),'work');await q.getByText('Return').click()
assert(await btn.evaluate(el=>el===document.activeElement));runs.push({layout,width,fixture,id,visible,ms:Date.now()-t,posts})
}
await q.getByText('Open PDF').click();await q.goto('http://127.0.0.1:5190/#reader')
await q.getByTestId('pdf-input').setInputFiles('phase2_harness/harness/fixtures/basic-book/fixture.pdf')
await q.getByLabel('Page number').waitFor();assert.equal(posts,0);await q.close()
}
writeFileSync(path+'measurements.json',JSON.stringify(runs,null,2))
console.log(runs.length,'simulations, 20 PDF opens')
}finally{await browser.close()}
