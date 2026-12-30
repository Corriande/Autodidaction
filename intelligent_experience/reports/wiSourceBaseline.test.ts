import { test, expect } from 'vitest'
import {readFile} from 'node:fs/promises'
import {strFromU8, unzipSync} from 'fflate'
import { importBundle, exportBundle } from '../src/bundle/bundle'
import {newSubject} from '../src/subjects/model'
import {captureText} from '../src/subjects/article'
import {exportSubject, saveSubject} from '../src/subjects/store'
import { WorkingRepository } from '../src/persistence/WorkingRepository'
test('pre-migration inventories',async()=>{
 const bytes=await readFile('phase2_harness/harness/fixtures/legacy.autodidaction')
 const b=await importBundle(bytes)
 const r=new WorkingRepository('synthetic-original-legacy')
 await r.save(b)
 const reloaded=await r.load()
 expect(reloaded?.state).toEqual(b.state)
 const s=newSubject('Offline algebra')
 s.sources.push(await captureText('Marker','EXAMPLE_PASTED_ARTICLE'))
 const saved=await saveSubject(s,0)
 const a=unzipSync(await exportSubject(saved))
 const baseline=await exportBundle(b)
 const data=unzipSync(baseline)
 expect(strFromU8(a['subject.json'])).toContain('EXAMPLE_PASTED_ARTICLE')
 expect(data['source/textbook.pdf']).toEqual(b.pdf)
 console.log(JSON.stringify({bytes:bytes.length,book:b.pdf.length,chat:b.state.chat.length,crops:b.state.highlights.length,reviews:b.state.reviews.length,reader:b.state.reader.pageNumber,zoom:b.state.reader.zoom}))
})
