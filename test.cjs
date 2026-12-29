const assert = require("node:assert/strict");
const vm = require("node:vm");
const { readFileSync } = require("node:fs");
const context = vm.createContext({ assert, initialDemo: () => true });
for (const file of ["domain.js", "finance.js", "board.js", "workflow.js"])
  vm.runInContext(readFileSync(file, "utf8"), context);
vm.runInContext(
  `
db=seed(true)
assert.equal(balance(),54510)
assert.equal(held(),2750)
assert.equal(free(),51760)
assert.equal(plan().length,10)
for (let [m,line,expected] of [[0,0,-1],[1,0,-1],[2,0,1],[3,2.25,-.5],[4,2.25,.5],[5,0,0],[6,.25,.5],[5,-.75,-1]]) {
 let r={m,line,x:1,y:1,ref:10000,pct:1,o:1.9}
 assert.equal(outcome(r),expected)
 assert.equal(profit(r),expected*(expected>0?90:100))
}
const tie={m:3,line:2.25,x:1,y:1,ref:101,pct:1,o:2}
assert.equal(profit(tie),-.51)
assert.equal(profit({...tie,st:4}),-.5)
assert.equal(profit({...tie,st:4,audit:[{action:"confirm"}]}),-.51)
assert.equal(profit({...tie,m:4}),.51)
function checkLedger(){
 const e=ledgerEvents().at(-1)
 assert.equal(e.bal,balance())
 assert.equal(e.available,free())
 assert.equal(e.reserved,held())
}
checkLedger()
let r=find(1)
assert.equal(stats(closed())[6],41)
Object.assign(r,{st:4,end:now()})
assert.equal(balance(),55360)
r.y=2
assert.equal(balance(),53510)
assert.equal(held(),1750)
assert.equal(stats(closed())[6],42)
r.lock=r.t
assert.equal(stats(closed())[6],41)
r.lock=null
assert.equal(stats(closed())[6],41)
r.lock=r.t
checkLedger()
const available=free()
Object.assign(find(2),{st:5,end:now()})
assert.equal(free(),available+750)
db.moves.push({t:now(),n:'ฝาก',v:901.45},{t:now(),n:'ถอน',v:-125.25})
checkLedger()
assert.equal(wfCheck(find(4)).errors.length,0)
db.daily=1
assert.ok(wfCheck(find(4)).errors.length>0)
db=seed(false)
assert.equal(free(),db.fund)
assert.equal(stats([])[2],null)
assert.equal(stats([])[5],null)
`,
  context,
);
require("./storage.test.cjs");
console.log("Financial, settlement, reporting and limit tests passed");
