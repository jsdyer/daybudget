import {DAY, balance, byAge, chartActivity, biggestGap, trade, clamp, duration, estimate, groupCSV, readLink, segments, shareLink, total} from "./model.mjs";

const $ = id => document.getElementById(id);
const el = (tag, text="", className="") => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
};
const svg = (parent, tag, attrs, text="") => {
  const item = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k,v] of Object.entries(attrs)) item.setAttribute(k, v);
  item.textContent = text;
  parent.append(item);
  return item;
};
const selected = (button, on) => button.setAttribute("aria-pressed", String(on));
const width = (node, value, max) => {
  node.style.width = (value == null ? 0 : value / max * 100) + "%";
};
const request = async path => {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error("Dataset failed to load");
  return response.json();
};

function mount(config, data) {
  const {categories, presets, edition} = config;
  if (data.year !== edition.year || data.captured !== edition.captured) throw new Error("Edition mismatch");
  $("capture").textContent = "Source checked " + edition.captured + ".";
  let state = readLink(location.hash, config, data);
  let day = [...presets[state.preset][1]];
  const getIndex = () => categories.findIndex(([key]) => key === state.activity);
  const cohort = () => [state.region,state.age,state.gender].join(".");
  let chart = chartActivity(location.hash,config,data);
  const setLink = (showChart=false) => history.replaceState(null, "",
    shareLink(state) + (showChart ? "&chart="+chart : ""));
  const group = () => data.groups[cohort()];
  const average = k => estimate(group()[k][Number(state.participants)]);
  // Store only plan edits in memory. A continuous pointer gesture is one undo.
  const edits = [];
  let completed = null;
  let grouping = false, saved = false;
  function remember() {
    if (grouping && saved) return;
    saved = true;
    completed = null;
    edits.push({day:[...day], preset:state.preset, activity:state.activity});
    $("feedback").textContent = "";
  }
  function startGesture() { grouping = true; saved = false; }
  function endGesture() { grouping = false; }
  $("undo").onclick = () => {
    if (!edits.length) return;
    const previous = edits.pop();
    completed = null;
    day = previous.day;
    update({activity:previous.activity, preset:previous.preset});
    $("feedback").textContent = "Previous day restored.";
  };

  for (const key of ["from","to"]) {
    for (const [id,name] of categories) $(key).add(new Option(name,id));
  }
  function setDefaults() {
    const {from,to,minutes,days} = config.trade;
    $("from").value = from;
    $("to").value = to;
    $("amount").value = minutes;
    $("days").value = days;
  }
  setDefaults();
  function selection() {
    const from = $("from").selectedIndex, to = $("to").selectedIndex;
    const amount = $("amount").valueAsNumber, days = $("days").valueAsNumber;
    return {from,to,amount,days,...trade(day,from,to,amount,days)};
  }
  function renderTrade() {
    const {from,to,amount,days,plan,weekly,error} = selection();
    const before = completed ?? day;
    const afterPlan = completed ? day : plan;
    const empty = total(day) === 0;
    $("idea").textContent = empty ? "Add time on the clock below" : completed ? "✓ Moved " + duration(amount) : $("from").value === "23" && $("to").value === "19"
      ? "Trade TV time for a walk?" : "Swap time";
    $("week").textContent = empty ? "After that you can move minutes between activities." : !completed && error ? error :
      duration(completed ? amount*days : weekly) + " a week · " + days + (days===1 ? " day" : " days") + " × " + duration(amount);
    $("move").disabled = !!error;
    $("move").textContent = completed ? "Move again" : error ? "Move time" : "Move " + duration(amount);
    $("preview").replaceChildren();
    if (empty) return;
    const scale = day[from]+day[to] || 1;
    for (const i of [from,to]) {
      const [,name,colour] = categories[i];
      const line = el("div","","swapRow");
      line.style.setProperty("--swatch",colour);
      const bar = el("span","","bar");
      bar.setAttribute("aria-hidden","true");
      const steady = el("i"), moving = el("i");
      width(steady, afterPlan ? Math.min(before[i],afterPlan[i]) : before[i], scale);
      width(moving, afterPlan ? amount : 0, scale);
      bar.append(steady,moving);
      const after = afterPlan ? " → " + duration(afterPlan[i]) : "";
      line.append(el("span",name),bar,el("b",duration(before[i]) + after));
      $("preview").append(line);
    }
  }
  function changeTrade() {
    completed = null;
    $("feedback").textContent = "";
    renderTrade();
  }
  $("settings").oninput = changeTrade;
  $("customize").onclick = () => {
    const open = $("settings").hidden;
    $("settings").hidden = !open;
    $("customize").setAttribute("aria-expanded",String(open));
    $("customize").textContent = open ? "Done" : "Change";
  };
  $("defaultTrade").onclick = () => { setDefaults(); changeTrade(); };
  $("reverse").onclick = () => {
    [$("from").value,$("to").value] = [$("to").value,$("from").value];
    changeTrade();
  };
  $("move").onclick = () => {
    const {plan,to} = selection();
    if (!plan) return;
    remember();
    completed = day;
    day = plan;
    update({activity:categories[to][0]});
    $("feedback").textContent = categories[to][1] + " now totals " + duration(day[to]) + "." +
      (selection().error ? " Change the swap to move more time." : "");
  };

  function renderGap() {
    const gap = biggestGap(day,items.map(({id})=>average(id)));
    $("gap").hidden = !gap;
    if (!gap) return;
    const {name,id} = items[gap.index];
    const label = name + " · " + duration(Math.abs(gap.gap)) +
      (gap.gap < 0 ? " below" : " above") + " average" + (gap.flag==="E" ? " (use caution)" : "");
    $("gap").replaceChildren(el("span","Biggest gap","kicker"),el("strong",label),el("b","→"));
    $("gap").onclick = () => {
      update({activity:id});
      goTo("focus");
    };
  }


  const modified = () => presets[state.preset][1].some((n,i) => n !== day[i]);

  for (const [id, labels] of Object.entries({age:data.ages,region:data.regions,gender:data.genders})) {
    for (const [key, label] of Object.entries(labels)) {
      $(id).add(new Option(label.replace("Total, 15 years and over","15+").replace("Total, all persons","All")
        .replace(" years and over","+").replace(" years","").replace(" to ","–"), key));
    }
    $(id).onchange = () => update({[id]:$(id).value});
  }
  $("everyone").onclick = () => update({participants:false});
  $("participants").onclick = () => update({participants:true});
  for (const [id, [name, minutes]] of Object.entries(presets)) {
    const button = el("button", name);
    button.dataset.preset = id;
    button.onclick = () => {
      if (modified() || state.preset !== id) remember();
      day = [...minutes];
      update({preset:id});
    };
    $("presets").append(button);
  }

  // Draw a ring of duration marks. There is no claim about time of day.
  for (let i=0; i<24; i++) {
    svg($("ticks"), "line", {x1:0, x2:0, y1:-148, y2:i%6 ? -152 : -157,
      stroke:"#bcb6eb", "stroke-width":i%6 ? 1 : 2, transform:"rotate("+ i*15 +")"});
  }
  const items = categories.map(([id, name, colour], index) => {
    $("activity").add(new Option(name, id));
    const arc = svg($("slices"), "circle", {r:124, pathLength:1, stroke:colour, fill:"none"});
    svg(arc,"title",{});
    arc.onclick = () => update({activity:id});
    const row = el("button","","row");
    row.style.setProperty("--ink", colour);
    const label = el("span",name);
    const tracks = el("span","","tracks");
    const mine = el("i"), theirs = el("i"), myValue = el("span"), surveyValue = el("span");
    tracks.append(mine, theirs);
    row.append(label, tracks, myValue, surveyValue);
    row.onclick = () => {
      update({activity:id});
      if (matchMedia("(max-width: 840px)").matches) {
        $("focus").scrollIntoView({block:"start"});
        $("subject").focus({preventScroll:true});
      }
    };
    $("rows").append(row);
    return {index,id,name,arc,row,mine,theirs,myValue,surveyValue};
  });

  // Keep the survey filter fragment intact when moving within the page.
  function goTo(id) {
    const target = $(id);
    target.tabIndex = -1;
    target.scrollIntoView({block:"start"});
    target.focus({preventScroll:true});
  }
  for (const a of document.querySelectorAll('a[href^="#"]')) {
    if (!$(a.hash.slice(1))) continue;
    a.addEventListener("click",event=>{
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      goTo(a.hash.slice(1));
    });
  }
  function renderPlan() {
    const sum = total(day);
    const left = DAY - sum, index = getIndex(), value = day[index];
    const [,name,colour,hint] = categories[index];
    const custom = modified();
    for (const button of $("presets").children) selected(button,!custom && state.preset === button.dataset.preset);
    $("dayLabel").textContent = custom ? "My day" : sum ? presets[state.preset][0] + " example" : "My day";
    $("balance").textContent = !left ? "✓ All 24 hours fit" : duration(Math.abs(left)) + (left < 0 ? " over" : " left");
    $("balance").className = left < 0 ? "over" : left > 0 ? "left" : "";
    $("total").textContent = duration(sum);
    $("chosen").textContent = name;
    $("duration").textContent = duration(value);
    $("undo").disabled = !edits.length;
    renderTrade();
    renderGap();
    $("overflow").hidden = left >= 0;
    $("build").style.setProperty("--ink",colour);
    $("hours").value = Math.floor(value/60);
    $("mins").value = value%60;
    $("slider").value = value;
    $("slider").setAttribute("aria-valuetext", duration(value));
    $("slider").setAttribute("aria-label",name + " minutes");
    $("minus").disabled = !value;
    $("plus").disabled = value === DAY;
    $("explain").textContent = hint;
    $("finish").hidden = !left || balance(day,index) === null;
    $("finish").textContent = (left > 0 ? "Add " : "Cut ") + duration(Math.abs(left)) + (left > 0 ? " to fill the day" : " to fit the day");
    const arcs = segments(day);
    const end = (arcs[index].start + arcs[index].length) * 360;
    $("knob").style.display = sum <= DAY && (value || sum < DAY) ? "" : "none";
    $("knob").setAttribute("transform", "rotate("+end+") translate(0 -124)");
    const scale = Math.max(...day, ...items.map(({id}) => average(id).value ?? 0), 60);
    for (const {index:i, id, arc, name, row, mine, theirs, myValue, surveyValue} of items) {
      const {start,length} = arcs[i], chosen = i === index;
      const gap = Math.min(length * .1, .003);
      arc.style.display = length ? "" : "none";
      arc.setAttribute("stroke-width", chosen ? 49 : 39);
      arc.setAttribute("stroke-dasharray", [length-gap,1].join(" "));
      arc.setAttribute("stroke-dashoffset", -(start+gap/2));
      arc.firstChild.textContent = name + " · " + duration(day[i]);
      selected(row, chosen);
      const result = average(id);
      width(mine,day[i],scale);
      width(theirs,result.value,scale);
      myValue.textContent = duration(day[i]);
      surveyValue.textContent = result.label;
      row.setAttribute("aria-label",name + ", my day " + myValue.textContent + ", survey " + result.label);
    }
    renderDifference();
  }
  function renderDifference() {
    const {value,label,flag} = average(state.activity), minutes = day[getIndex()];
    $("difference").textContent = value === null
      ? (flag === "F" ? "This estimate was withheld." : "This estimate rounded to zero.") + " No difference calculated."
      : "Your " + duration(minutes) + (minutes === value ? " matches the rounded average." :
        " is " + duration(Math.abs(minutes-value)) + (minutes < value ? " below" : " above") +
        " the " + label + " average.") + (flag === "E" ? " Use with caution." : "");
  }

  function renderDetail() {
    const k = state.activity;
    $("subject").textContent = data.activities[k];
    $("which").textContent = [data.year,data.regions[state.region],data.ages[state.age],data.genders[state.gender],
      state.participants ? "Participants" : "Everyone"].join(" · ");
    $("closer").textContent = "Explore " + categories[getIndex()][1].toLowerCase() + " ↓";
    $("stats").replaceChildren();
    group()[k].forEach((series,i) => {
      const stat = estimate(series, i === 2);
      const card = el("div");
      card.append(el("span",["Everyone","People who did it","Participation rate"][i]),
        el("strong",stat.label), el("small","95% interval · " + stat.interval),
        el("small","Row " + stat.row + " · " + stat.vector));
      $("stats").append(card);
    });
    $("parts").replaceChildren();
    const children = Object.keys(data.parent).filter(id => data.parent[id] === k);
    if (children.length) {
      $("parts").append(el("h3",state.participants ? "Inside this activity · participants in each part" : "Inside this activity · everyone"));
      for (const id of children) {
        const detail = el("div","","part");
        const avg = average(id);
        detail.append(el("span",data.activities[id]),el("b",avg.label),el("small","95% interval · "+avg.interval));
        $("parts").append(detail);
      }
      $("parts").append(el("p","These are already included above. Parts may not add up." + (k==="7" ? " Public transport includes taxis and ride-hailing." : ""),"fine"));
    }
    $("copied").textContent = "";
  }

  for (const [id,field] of [["chartRegion","region"],["chartGender","gender"]]) {
    for (const option of $(field).options) $(id).add(new Option(option.text,option.value));
    $(id).onchange = () => update({[field]:$(id).value},true);
  }
  for (const [id,name] of categories) {
    $("chart").add(new Option(name,id));
    for (const child of Object.keys(data.parent).filter(key=>data.parent[key]===id)) {
      $("chart").add(new Option("↳ " + data.activities[child],child));
    }
  }
  $("chart").onchange = () => { chart = $("chart").value; update({},true); };
  $("chartAll").onclick = () => update({participants:false},true);
  $("chartParticipants").onclick = () => update({participants:true},true);
  $("bands").style.setProperty("--count",config.ageChart.bands.length);
  const bands = config.ageChart.bands.map(age=>{
    const button = el("button");
    const value = el("b"), line = el("i");
    const track = el("span");
    track.append(line);
    button.append(value,track,el("span",$("age").querySelector('[value="'+age+'"]').textContent));
    button.onclick = () => update({age},true);
    $("bands").append(button);
    return {button,value,line};
  });
  function renderAges() {
    $("chart").value = chart;
    $("chartRegion").value = state.region;
    $("chartGender").value = state.gender;
    selected($("chartAll"),!state.participants);
    selected($("chartParticipants"),state.participants);
    $("chartStatus").textContent = "";
    $("ageTitle").textContent = data.activities[chart] + (state.participants
      ? " · People who did this activity" : " · Includes zero-time days");
    const results = byAge(config,data,state,chart);
    const max = Math.max(1,...results.map(r=>r.value??0));
    const colour = categories.find(([id])=>id===(data.parent[chart]||chart))[2];
    $("bands").style.setProperty("--ink",colour);
    results.forEach(({age,value,label},i)=>{
      const item = bands[i];
      selected(item.button,state.age===age);
      item.value.textContent = label;
      item.button.setAttribute("aria-label",data.ages[age]+", "+label);
      item.line.style.height = (value===null ? 0 : value/max*100) + "%";
    });
    const point = results.find(item=>item.age===state.age);
    $("evidence").textContent = point
      ? [data.ages[point.age],point.label,"95% interval "+point.interval,"Row "+point.row,point.vector].join(" · ")
      : "Choose a bar to see the source row and update the age in Compare days.";
  }

  function render() {
    for (const id of ["activity","region","age","gender"]) $(id).value = state[id];
    selected($("participants"), state.participants);
    selected($("everyone"), !state.participants);
    $("basis").textContent = state.participants
      ? "Each row covers different people. These times cannot be added into one day."
      : "Includes people who spent zero time. Rounded averages may not add up to 24 hours.";
    renderPlan();
    renderDetail();
    renderAges();
  }
  function update(patch,showChart=false) {
    Object.assign(state, patch);
    setLink(showChart);
    render();
  }
  function setMinutes(value) {
    if (clamp(value) !== day[getIndex()]) remember();
    day[getIndex()] = clamp(value);
    renderPlan();
  }
  // Accumulate short angular changes across the boundary at twelve o’clock.
  const knob = $("knob");
  function angle(event) {
    const box = $("clock").getBoundingClientRect();
    return Math.atan2(event.clientY-box.top-box.height/2, event.clientX-box.left-box.width/2);
  }
  let drag;
  knob.onpointerdown = event => {
    if (drag || event.button !== 0) return;
    knob.setPointerCapture(event.pointerId);
    startGesture();
    drag = {angle:angle(event), minutes:day[getIndex()], max:balance(day,getIndex()), id:event.pointerId};
  };
  knob.onpointermove = event => {
    if (event.pointerId !== drag?.id) return;
    const next = angle(event);
    const delta = next - drag.angle;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta)) / (Math.PI*2);
    drag.angle = next;
    drag.minutes = Math.min(drag.max,Math.max(0,drag.minutes + turn*DAY));
    setMinutes(drag.minutes);
  };
  knob.onlostpointercapture = () => { drag = null; endGesture(); };
  $("slider").onpointerdown = startGesture;
  $("slider").onlostpointercapture = endGesture;
  for (const event of ["pointerup","pointercancel","blur"]) addEventListener(event,endGesture);
  $("activity").onchange = () => update({activity:$("activity").value});
  $("slider").oninput = () => setMinutes(Number($("slider").value));
  $("hours").onchange = () => setMinutes(Math.max(0,Math.trunc(Number($("hours").value)))*60 + day[getIndex()]%60);
  $("mins").onchange = () => setMinutes(Math.floor(day[getIndex()]/60)*60 + Math.max(0, Math.min(59,Number($("mins").value))));
  $("minus").onclick = () => setMinutes(day[getIndex()] - 15);
  $("plus").onclick = () => setMinutes(day[getIndex()] + 15);
  $("finish").onclick = () => setMinutes(balance(day,getIndex()));
  $("csv").onclick = () => {
    const blob = new Blob(["\uFEFF",groupCSV(data,state)], {type:"text/csv;charset=utf-8"});
    const a = el("a");
    a.download = "daybudget-" + data.year + "-" + cohort() + ".csv";
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),10000);
  };
  async function copySurvey(showChart) {
    setLink(showChart);
    const status = $(showChart ? "chartStatus" : "copied");
    try {
      await navigator.clipboard.writeText(location.href);
      status.textContent = showChart ? "Age chart link copied." : "Survey link copied.";
    } catch {
      status.textContent = "Copy this survey link • " + location.href;
    }
  }
  $("copy").onclick = () => copySurvey(false);
  $("shareChart").onclick = () => copySurvey(true);

  for (const age of ["5","8"]) {
    const button = el("button");
    button.append(el("strong",data.ages[age] + " ↗"));
    const times = data.groups["1."+age+".1"];
    for (const id of ["5","11"]) {
      const [,name,colour] = categories.find(([key]) => key === id);
      const {label,value} = estimate(times[id][0]);
      const track = el("span");
      const line = el("i");
      width(line,value,360);
      line.style.backgroundColor = colour;
      track.append(line);
      button.append(el("span",name),track,el("b",label));
    }
    button.onclick = () => {
      update({age,activity:"5",gender:"1",region:"1",participants:false});
      $("compare").scrollIntoView();
      $("age").focus({preventScroll:true});
    };
    $("pairs").append(button);
  }
  addEventListener("hashchange", () => {
    if (!location.hash.includes("=")) return;
    const next = readLink(location.hash,config,data);
    if (state.preset !== next.preset) {
      remember();
      day = [...presets[next.preset][1]];
    }
    state = next;
    chart = chartActivity(location.hash,config,data);
    render();
    if (new URLSearchParams(location.hash.slice(1)).has("chart")) goTo("ages");
  });
  render();
  $("loading").hidden = true;
  $("tool").hidden = false;
  if (new URLSearchParams(location.hash.slice(1)).has("chart")) goTo("ages");
  else if (["#ages","#compare","#trade","#focus","#build","#story","#method"].includes(location.hash)) {
    $(location.hash.slice(1)).scrollIntoView();
  }
}

try {
  const config = await request("./config.json");
  mount(config, await request("./data/" + config.edition.year + ".json"));
} catch (error) {
  $("loading").textContent = "The survey could not load. Reload to try again or open the source table below.";
  console.error(error);
}
