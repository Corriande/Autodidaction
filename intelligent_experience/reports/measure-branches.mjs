import assert from 'node:assert/strict'
import {emptyChats,ChatBookSchema,branchAt,createThread,appendMessage} from '../../src/workspace/chatModel.ts'
const result=[]
for (const [messages,branches] of [[8,0],[8,100],[100,0],[100,100]]) {
 const book=emptyChats()
 const parent=createThread(book)
 for(let i=0;i<messages;i++)appendMessage(book,parent,'user','How do I justify step '+i+'?')
 const start=performance.now()
 for(let i=0;i<branches;i++)branchAt(book,parent.id,parent.turns.at(-1))
 const bytes=Buffer.from(JSON.stringify(ChatBookSchema.parse(book)))
 const next=ChatBookSchema.parse(JSON.parse(bytes.toString()))
 const ms=+(performance.now()-start).toFixed(2)
 const projections=next.threads.reduce((n,t)=>n+t.turns.length,0)
 assert.equal(next.messages.length,messages)
 assert.equal(projections,messages*(branches+1))
 assert.equal(next.threads.length,branches+1)
 result.push({messages,branches,projections,serializedBytes:bytes.length,createValidateRoundtripMs:ms})
}
console.log(JSON.stringify(result,null,2))

