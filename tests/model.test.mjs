import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from "node:fs";
import {balance, DAY, duration, estimate, groupCSV, readLink, segments, shareLink, total} from "../web/model.mjs";
const read = path => JSON.parse(readFileSync(new URL("../web/"+path,import.meta.url)));
const config = read("config.json");
const data = read("data/2022.json");

test("presets use only top-level categories and complete days or blank", () => {
  const keys = config.categories.map(([k])=>k);
  assert.deepEqual(keys, Object.keys(data.activities).filter(k=>!data.parent[k]));
  for (const [id,[,values]] of Object.entries(config.presets)) {
    assert.equal(values.length,keys.length);
    assert.ok(values.every(v=>Number.isInteger(v) && v>=0));
    assert.equal(total(values),id==="blank"?0:DAY);
  }
});

test("selected activity can absorb a surplus or gap without changing other times",()=>{
  assert.equal(balance([1200,300],1),240);
  assert.equal(balance([1200,20],1),240);
  assert.equal(balance([1200,400,20],2),null);
  assert.equal(segments([720,0])[0].length,0.5);
  assert.equal(segments([1200,600])[1].start,2/3);
  assert.equal(segments([1200,600])[1].length,1/3);
  assert.equal(duration(234),"3h 54m");
  assert.equal(duration(0),"0m");
});

test("coverage, headline examples, source rows and both denominators",()=>{
  assert.equal(Object.keys(data.groups).length,144);
  for (const group of Object.values(data.groups)) {
    assert.equal(Object.keys(group).length,26);
    for (const series of Object.values(group)) {
      assert.equal(series.length,3);
      for (const entry of series) assert.equal(entry.length,8);
    }
  }
  assert.deepEqual(data.groups["1.1.1"]["5"].map(s=>s[2]),[3.5,7.8,44.3]);
  for(const [age,k,row,value] of [[5,5,1622,300],[5,11,3782,234],[8,5,1757,36],[8,11,3917,210]]){
    const stat=estimate(data.groups["1."+age+".1"][k][0]);
    assert.equal(stat.row,row);
    assert.equal(stat.value,value);
  }
});

test("rounded zero and suppression never become real zeroes",()=>{
  for(const flag of ["0s","F"]){
    const stat=estimate([1,"v1",null,flag,null,flag,null,flag]);
    assert.equal(stat.value,null);
    assert.equal(stat.label,flag);
  }
  assert.equal(estimate([1,"v1",.2,"E",null,"0s",.3,""]).label,"12m E");
});

test("new examples are shareable without personal times, unsafe keys ignored",()=>{
  const next=structuredClone(config);
  next.presets.camp=["Camping",config.presets.off[1]];
  const state=readLink("#age=5&activity=11&preset=camp&mode=participants&region=2",next,data);
  assert.equal(state.preset,"camp");
  assert.deepEqual(readLink(shareLink({...state,minutes:[42]}),next,data),state);
  assert.equal(readLink("#age=constructor&activity=25&preset=__proto__",next,data).preset,"work");
  assert.equal(readLink("#age=constructor",next,data).age,"1");
  assert.equal(readLink("#activity=25",next,data).activity,"5");
  const csv=groupCSV(data,state);
  assert.equal(csv.trim().split("\r\n").length,79);
  assert.ok(csv.includes('"Atlantic"'));
  assert.ok(csv.includes('"Unpaid household work (household or family)","Unpaid work activities"'));
});
