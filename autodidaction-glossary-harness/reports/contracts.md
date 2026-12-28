# Subject contract selected at GG-M03

This historical sketch records the design review. For the delivered version 1 fields, use [SubjectSchema](../../src/subjects/model.ts), [archive validation](../../src/subjects/store.ts) and [the Mobile transfer contract](mobile-transfer.md). The final schema includes lexical entries, occurrences, mixed sessions, generation jobs, cards and immutable evidence.

The unit of authority is one selected, versioned subject. All IDs are UUID strings except version digests. Use src/subjects/model.ts for the following TypeScript exports. All internal arrays are required, optional properties carry no implied authority. Activity and language extensions arrive in their respective phases.

- Subject {id,name,rev:number,version:1,sources:Source[],concepts:Concept[],notes:Observation[],goals:Goal[],attempts:Attempt[],reviews:Review[],receipts:string[]}
- Source {id,title,kind:'pdf'|'text',version:string,enabled:boolean,removed?:boolean,pages:number,text?:string,url?:string}. version is SHA256 of PDF or UTF-8 text. Separate immutable assets map source.id to .autodidaction bytes. Removal strips title and text, keeps version and pages.
- Anchor {source:string,version:string,page?:number,start?:number,end?:number,quote?:string,region?:Region}. UTF16 start inclusive, end exclusive. PDF requires page.
- Concept {id,label,aliases:string[],anchors:Anchor[],mergedInto?:string}. Merge as reversible redirect, preserve source IDs. canonical(s:Subject,id:string):string.
- Observation {id,text,concept?:string,anchor?:Anchor,kind:'learner'|'interpretation'|'sentence',corrections:string[],enabled:boolean,attempt?:string,origin?:string}. current(n:Observation):string.
- Goal {id,title,concepts:string[],archived:boolean}
- Attempt {id,concept?:string,skill:string,answer:string,outcome:string,assisted:boolean,at:string,anchor?:Anchor}
- Review {id,concept:string,skill:string,reason:string,priority:number,at:string,due?:string,attempt?:string}
- newSubject(name:string):Subject, SubjectSchema, allowed(s:Subject,anchor?:Anchor):boolean
- SubjectProps {subject:Subject, anchor?:Anchor, passage:string, book?:BundleData, commit:(edit:(draft:Subject)=>void)=>Promise<void>, jump:(anchor:Anchor)=>void, ask:(message:string)=>void, notify:(message:string)=>void}. commit checks captured rev and workspace, validates, rejects on failure with a visible alert. Anchor is the active location. Passage is current text or selected material. Keep tutor activity private to the workspace.
