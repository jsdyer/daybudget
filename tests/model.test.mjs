import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from "node:fs";
import {balance, biggestGap, byAge, chartActivity, trade, DAY, duration, estimate, groupCSV, readLink, segments, shareLink, total} from "../web/model.mjs";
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

test("swaps conserve minutes on full, incomplete and overfilled days",()=>{
  for (const day of [[90,30,1320],[90,30,0],[90,30,1440]]) {
    const original=[...day];
    const next=trade(day,0,1,17,6);
    assert.deepEqual(next.plan,[73,47,day[2]]);
    assert.equal(total(next.plan),total(day));
    assert.equal(next.weekly,102);
    assert.deepEqual(trade(next.plan,1,0,17,1).plan,day);
    assert.deepEqual(day,original);
  }
  for(const args of [[0,0,1,1],[1,0,5,1],[0,1,0,1],[0,1,2.5,1],[0,1,1,8],[0,1,1,NaN],[-1,1,1,1]]){
    assert.ok(trade([5,0],...args).error);
  }
  assert.ok(trade([30,1439],0,1,2,1).error);
  assert.equal(trade([1440,0],0,1,1440,7).weekly,10080);
});

test("gap uses a complete plan and valid estimates, including caution flags",()=>{
  const series=[{value:null,flag:"F"},{value:90,flag:"E"},{value:12,flag:""}];
  assert.deepEqual(biggestGap([1320,10,110],series),{index:2,gap:98,flag:""});
  assert.deepEqual(biggestGap([1420,10,10],series),{index:1,gap:-80,flag:"E"});
  assert.equal(biggestGap([1320,10,100],series),null);
});

test("age chart matches the TV series, all 26 activities, denominators and flags",()=>{
  const state=readLink("",config,data);
  assert.equal(chartActivity("#chart=13",config,data),"13");
  assert.equal(chartActivity("#chart=constructor",config,data),"24");
  assert.deepEqual(byAge(config,data,state,"24").map(r=>r.value),[72,72,60,78,126,180]);
  for (const key of Object.keys(data.activities)) {
    for (const participants of [true,false]) {
      for (const row of byAge(config,data,{...state,participants,region:"6",gender:"3"},key)) {
        const source = data.groups["6."+row.age+".3"][key][Number(participants)];
        assert.equal(row.row,source[0]);
        assert.equal(row.flag,source[3]);
        if (["0s","F"].includes(row.flag)) assert.equal(row.value,null);
      }
    }
  }
});
