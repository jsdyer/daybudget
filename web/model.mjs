export const DAY = 1440;
export const total = minutes => minutes.reduce((a,b) => a+b, 0);
export const clamp = value => Math.min(DAY, Math.max(0, Math.round(value)));
export const duration = n => {
  const h = Math.floor(n/60), m = n % 60;
  return h ? h + "h" + (m ? " " + m + "m" : "") : m + "m";
};

// If over budget, show the composition of the whole plan. Never trim an activity.
export function segments(day) {
  const scale = Math.max(DAY, total(day));
  let start = 0;
  return day.map(value => {
    const length = value/scale;
    const arc = {start, length};
    start += length;
    return arc;
  });
}

export function balance(day, index) {
  const amount = day[index] + DAY - total(day);
  return amount < 0 ? null : amount;
}

export function readLink(hash, config, data) {
  const params = new URLSearchParams(hash.slice(1));
  const valid = (list, key, fallback="1") => Object.hasOwn(list, params.get(key)) ? params.get(key) : fallback;
  const age = valid(data.ages, "age"), gender = valid(data.genders, "gender"), region = valid(data.regions, "region");
  const activity = config.categories.some(([id]) => id === params.get("activity")) ? params.get("activity") : config.defaultActivity;
  const preset = valid(config.presets, "preset", Object.keys(config.presets)[0]);
  return {age, gender, region, activity, preset, participants:params.get("mode")==="participants"};
}

// User minutes never enter the URL.
export function shareLink(state) {
  const {age, activity, region, gender, preset, participants} = state;
  const query = new URLSearchParams({age, activity});
  if (region !== "1") query.set("region", region);
  if (gender !== "1") query.set("gender", gender);
  if (preset !== "work") query.set("preset", preset);
  if (participants) query.set("mode","participants");
  return "#" + query;
}

export function estimate(series, percent=false) {
  const [row, vector, raw, flag, lo, loFlag, hi, hiFlag] = series;
  const value = flag === "F" || flag === "0s" ? null : percent ? raw : Math.round(raw * 60);
  const unit = percent ? "%" : " h";
  function official(v,f) {
    if (f === "F") return "F";
    if (f === "0s") return "0s";
    return v.toFixed(1) + unit + (f ? " " + f : "");
  }
  const label = value === null ? flag : (percent ? value.toFixed(1)+"%" : duration(value)) + (flag ? " " + flag : "");
  const interval = flag === "F" ? "withheld" : official(lo, loFlag) + " – " + official(hi, hiFlag);
  return {row, vector, value, label, flag, interval, source: official(raw,flag)};
}

export function groupCSV(data, {region, age, gender}) {
  const group = data.groups[[region, age, gender].join(".")];
  const rows = [["year","region","age","gender","activity","included_in","statistic","unit",
    "estimate","flag","low_95","low_flag","high_95","high_flag","csv_row","vector"]];
  for (const [k, series] of Object.entries(group)) {
    series.forEach(([row, vector, ...values], i) => {
      rows.push([data.year, data.regions[region], data.ages[age], data.genders[gender], data.activities[k],
        data.activities[data.parent[k]] || "", ["Population mean","Participant mean","Participation rate"][i],
        i === 2 ? "Percent" : "Hours", ...values, row, vector]);
    });
  }
  return rows.map(line => line.map(cell => '"' + String(cell ?? "").replaceAll('"','""') + '"').join(",")).join("\r\n") + "\r\n";
}
