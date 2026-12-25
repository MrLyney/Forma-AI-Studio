import assert from 'node:assert/strict';
import {searchSignals,collectEvidence,composeSections} from '../services/evidence.js';
import {analyzeSearchNeed} from '../web-search.js';
const h=[{role:"user",text:"Посоветуй билд на гуля в дбд"},{role:"assistant",text:"Такого персонажа нет. Это The Unknown"}];
for(const q of ["GHOUL БЛЯТЬ","Ты перепутал","А аддоны"]){
 const s=searchSignals(q,h);assert(s.force&&s.prior.includes(h[0].text)&&!s.prior.join().includes("Unknown"));
}
for(const q of ["посоветуй объектив","latest Rust release","порадь книгу","как работает фотосинтез"])assert((await analyzeSearchNeed(q)).shouldSearch);
assert(!(await analyzeSearchNeed("привет")).shouldSearch);
const sources=collectEvidence({candidates:[{groundingMetadata:{groundingChunks:["https://youtube.com/v","https://doc.rust-lang.org/","https://127.0.0.1/"].map(uri=>({web:{uri}})),groundingSupports:[{groundingChunkIndices:[0,1,2,14],segment:{text:"Rust Book"}}]}}]},"Rust");
assert.equal(sources.length,1);
assert(!composeSections([{text:"Не существует",ids:[1]},{text:"Подделка",ids:[0,7]}],sources));
assert.equal(composeSections([{text:"Rust",ids:[1,1]}],sources).reply,"Rust [1]");
console.log("PASS");
const {extractNarrowName}=await import('../services/evidence.js');
assert.equal(extractNarrowName("Посоветуй билд на гуля в дбд на антигенраш"),"гуля");
assert.equal(extractNarrowName("guide for XZ in Project"),"XZ");
assert(!composeSections([{text:"Такой персонаж отсутствует в официальных материалах",ids:[1]}],sources));
