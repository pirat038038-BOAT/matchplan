const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const store = new Map();
let blockedKey;
const localStorage = {
  getItem(k) {
    return store.get(k) ?? null;
  },
  setItem(k, v) {
    if (k === blockedKey) throw new Error("Quota exceeded");
    store.set(k, v);
  },
  removeItem(k) {
    store.delete(k);
  },
};
function tab() {
  const context = vm.createContext({
    localStorage,
    render() {},
    modal() {},
    btn() {},
    setTimeout() {},
  });
  const run = (code) => vm.runInContext(code, context);
  for (const file of ["storage.js", "domain.js"])
    run(readFileSync(file, "utf8"));
  run("load()");
  return run;
}
const a = tab();
const k = a("key()");
const initial = store.get(k);
assert.equal(
  a("readBackup(storageState.original,'mp-demo-1.json').data.rows.length"),
  a("db.rows.length"),
);
assert.throws(() => a("readBackup(storageState.original,'mp-real-1.json')"), {
  name: "Error",
});
for (const invalid of [
  "d.rows[0].id='x'",
  "d.rows.push(d.rows[0])",
  "d.rows[0].audit=[{}]",
  "d.rows[0].lock=null",
  "d.rows[0].line=null",
  "d.rows[0].line=.125",
  "d.moves=[{t:now(),v:-1,n:'ฝาก'}]",
  "d.hour=d.daily+1",
  "d.fund=NaN",
]) {
  assert.throws(() =>
    a("(()=>{const d=seed(true);" + invalid + ";validateWorkspace(d)})()"),
  );
}
a("db.fund=25000");
assert(a("save({restore:true})"));
assert.equal(store.get(k + "-previous"), initial);
a("db=parseStorage(readStorage(snapshotKey()))");
assert(a("save({restore:true})"));
assert.equal(store.get(k), initial);
const prior = store.get(k + "-previous");
blockedKey = k;
assert.equal(a("db.fund=100;save({restore:true})"), false);
assert.equal(store.get(k), initial);
assert.equal(store.get(k + "-previous"), prior);
assert.equal(a("JSON.stringify(db)"), initial);
blockedKey = null;
const b = tab();
assert(a("db.fund=37000;save()"));
assert.equal(b("db.fund=12345;save()"), false);
assert.equal(b("db.fund"), 37000);
store.set(k, "not json");
assert.equal(tab()("save()"), false);
assert.equal(store.get(k), "not json");
console.log("Storage validation, rollback, quota and stale-tab tests passed");
