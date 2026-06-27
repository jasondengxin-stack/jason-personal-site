const ingredients = [
  {
    id: "douban", name: "郫县豆瓣", latin: "Broad-bean chili paste", category: "发酵复合调味料",
    position: "0% 0%", dose: [5, 60, 25], optimum: 28,
    summary: "咸、鲜、辣与发酵香的复合底座；油炒使脂溶性色素和香气进入油相，并通过热反应增加烘烤感。",
    mechanism: "氨基酸与有机酸构成味觉底盘；辣椒色素与辣椒素向油相迁移；适度加热释放香气，过热会焦苦。",
    base: [7.7, 7.1, 7.8, 8.4, 6.5], temp: 145, time: 100, phase: "oil",
    labels: ["咸鲜", "发酵香", "红亮", "辣感", "厚度"]
  },
  {
    id: "pepper", name: "花椒", latin: "Zanthoxylum bungeanum", category: "芳香辛香料",
    position: "33.33% 0%", dose: [0.2, 8, 2.2], optimum: 2.4,
    summary: "以柑橘、花香和木质香构成嗅觉顶部；羟基-α-山椒素激活触觉通道，产生麻、振颤与持续感。",
    mechanism: "挥发性萜类负责鼻前与鼻后香气；山椒素类贡献麻感。高温久炒会造成顶部香气损失。",
    base: [2.5, 9.2, 4.4, 8.9, 6.4], temp: 115, time: 45, phase: "oil",
    labels: ["味觉", "香气", "色泽", "麻感", "留香"]
  },
  {
    id: "douchi", name: "豆豉", latin: "Fermented black soybean", category: "发酵豆制品",
    position: "66.66% 0%", dose: [2, 45, 16], optimum: 17,
    summary: "提供咸鲜、豆香、酱香与轻微苦回味，是把单一辣味转化为发酵纵深的重要模块。",
    mechanism: "蛋白质发酵产生游离氨基酸和小肽；挥发性醇、醛、酯及含硫化合物形成复杂发酵香。",
    base: [8.2, 7.7, 4.1, 3.4, 8.1], temp: 125, time: 70, phase: "oil",
    labels: ["咸鲜", "酱香", "色泽", "扩散", "厚度"]
  },
  {
    id: "pickled", name: "泡椒", latin: "Pickled chili pepper", category: "乳酸发酵蔬菜",
    position: "100% 0%", dose: [5, 80, 30], optimum: 32,
    summary: "把辣椒的鲜辣与发酵酸香合并，提升唾液分泌和清爽感，并对油脂厚重感形成对比。",
    mechanism: "乳酸降低 pH 并形成明亮酸感；盐与发酵挥发物共同塑造泡菜香，久炒会削弱清新酸香。",
    base: [7.4, 7.3, 7.9, 7.1, 5.2], temp: 105, time: 55, phase: "emulsion",
    labels: ["酸鲜", "泡香", "红亮", "辣感", "清爽"]
  },
  {
    id: "ciba", name: "糍粑辣椒", latin: "Rehydrated chili paste", category: "辣椒加工物",
    position: "0% 100%", dose: [8, 120, 45], optimum: 48,
    summary: "经浸泡与捣碎后形成高含水辣椒糊，适合在油中缓慢脱水、释色与形成熟辣椒香。",
    mechanism: "水分延缓局部升温，扩大安全炒制窗口；色素与辣椒素进入油相，水分逐步蒸发后香气转向熟香。",
    base: [5.4, 7.2, 9.1, 8.7, 7.4], temp: 135, time: 150, phase: "oil",
    labels: ["滋味", "熟香", "红亮", "辣感", "厚度"]
  },
  {
    id: "ginger", name: "沙姜", latin: "Kaempferia galanga", category: "根茎芳香料",
    position: "33.33% 100%", dose: [0.1, 5, 1], optimum: 1.1,
    summary: "带来樟木、胡椒、泥土与清凉方向的高辨识度香气；剂量过高可能出现药感、苦感和压制主料。",
    mechanism: "挥发油中的酯类与萜类驱动香气。水煮偏清锐，油相更利于部分疏水性香气迁移，但高温会加速挥发。",
    base: [2.6, 8.8, 2.1, 4.2, 7.1], temp: 80, time: 600, phase: "water",
    labels: ["味觉", "香气", "色泽", "辛感", "留香"]
  },
  {
    id: "oil", name: "菜籽油", latin: "Rapeseed oil", category: "风味传递介质",
    position: "66.66% 100%", dose: [10, 180, 65], optimum: 70,
    summary: "不仅是传热介质，也是脂溶性香气、辣椒素和色素的储库；熟化程度决定生青气与坚果香的平衡。",
    mechanism: "提高传热效率并溶解疏水性物质；加热改变自身挥发物谱，高温过久则增加氧化和油耗味风险。",
    base: [3.8, 6.8, 8.5, 7.2, 8.4], temp: 185, time: 80, phase: "oil",
    labels: ["滋味", "油香", "光泽", "扩散", "包裹"]
  },
  {
    id: "laozao", name: "醪糟", latin: "Fermented glutinous rice", category: "酒酿发酵物",
    position: "100% 100%", dose: [5, 100, 35], optimum: 38,
    summary: "提供甜味、酒香、酯香与柔和酸度，可圆润咸辣边缘，并参与收汁后的光泽和黏附。",
    mechanism: "糖提供甜感与固形物；乙醇和酯类贡献发酵香。长时间高温会使酒香快速挥发，甜味相对突出。",
    base: [6.7, 7.8, 6.5, 2.4, 7.7], temp: 85, time: 50, phase: "water",
    labels: ["甜润", "酒香", "光泽", "刺激", "圆润"]
  }
];

const state = { ingredient: ingredients[0], phase: "oil", values: [] };
const $ = (selector) => document.querySelector(selector);
const select = $("#ingredientSelect");
const dose = $("#dose");
const temperature = $("#temperature");
const time = $("#time");

ingredients.forEach((item) => {
  const option = document.createElement("option");
  option.value = item.id;
  option.textContent = `${item.name} · ${item.category}`;
  select.append(option);
});

function clamp(value, min = 0.4, max = 9.8) {
  return Math.min(max, Math.max(min, value));
}

function hill(x, midpoint) {
  const n = 1.65;
  return Math.pow(x, n) / (Math.pow(midpoint, n) + Math.pow(x, n));
}

function calculate(item) {
  const d = Number(dose.value);
  const t = Number(temperature.value);
  const seconds = Number(time.value);
  const doseFactor = 0.42 + hill(d, item.optimum) * 0.88;
  const tempDistance = Math.abs(t - item.temp);
  const tempFactor = Math.max(.48, 1.08 - tempDistance / 175);
  const volatileLoss = t > item.temp ? Math.min(.46, ((t - item.temp) / 170) * (seconds / 220)) : 0;
  const timeFactor = .62 + Math.min(seconds / Math.max(item.time, 30), 1.4) * .32;
  const phaseMatch = state.phase === item.phase ? 1.1 : state.phase === "emulsion" ? 1 : .88;
  const result = item.base.map((base, index) => {
    let value = base * doseFactor * timeFactor;
    if (index === 1 || index === 4) value *= (tempFactor - volatileLoss) * phaseMatch;
    if (index === 2) value *= state.phase === "oil" ? 1.12 : .84;
    if (index === 3) value *= .82 + hill(d, item.optimum) * .34;
    return Number(clamp(value).toFixed(1));
  });
  return result;
}

function radarPoint(index, value, radius = 170) {
  const angle = (-90 + index * 72) * Math.PI / 180;
  const r = radius * value / 10;
  return [260 + Math.cos(angle) * r, 235 + Math.sin(angle) * r];
}

function createSvg(tag, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  return el;
}

function buildRadar() {
  const grid = $("#radarGrid");
  for (let level = 2; level <= 10; level += 2) {
    const points = Array.from({ length: 5 }, (_, index) => radarPoint(index, level).join(",")).join(" ");
    grid.append(createSvg("polygon", { points }));
  }
  for (let i = 0; i < 5; i += 1) {
    const [x, y] = radarPoint(i, 10);
    grid.append(createSvg("line", { x1: 260, y1: 235, x2: x, y2: y }));
  }
}

function updateRadar(values, labels) {
  $("#radarPolygon").setAttribute("points", values.map((v, i) => radarPoint(i, v).join(",")).join(" "));
  const pointGroup = $("#radarPoints");
  const labelGroup = $("#radarLabels");
  pointGroup.replaceChildren();
  labelGroup.replaceChildren();
  values.forEach((value, index) => {
    const [x, y] = radarPoint(index, value);
    pointGroup.append(createSvg("circle", { cx: x, cy: y, r: 4 }));
    const [lx, ly] = radarPoint(index, 11.6);
    const text = createSvg("text", { x: lx, y: ly, "text-anchor": lx < 230 ? "end" : lx > 290 ? "start" : "middle" });
    text.textContent = `${labels[index]} ${value}`;
    labelGroup.append(text);
  });
}

function updateSignals(values, labels) {
  const list = $("#signalList");
  list.replaceChildren();
  values.forEach((value, index) => {
    const row = document.createElement("div");
    row.className = "signal-row";
    row.innerHTML = `<span>${labels[index]}</span><div class="signal-bar"><i style="width:${value * 10}%"></i></div><strong>${value}</strong>`;
    list.append(row);
  });
}

function loadIngredient(item) {
  state.ingredient = item;
  select.value = item.id;
  dose.min = item.dose[0];
  dose.max = item.dose[1];
  dose.step = item.dose[1] <= 8 ? .1 : 1;
  dose.value = item.dose[2];
  temperature.value = item.temp;
  time.value = Math.min(item.time, 300);
  state.phase = item.phase;
  document.querySelectorAll("[data-phase]").forEach((button) => button.classList.toggle("active", button.dataset.phase === state.phase));
  $("#ingredientCategory").textContent = item.category;
  $("#ingredientName").textContent = item.name;
  $("#ingredientLatin").textContent = item.latin;
  $("#ingredientSummary").textContent = item.summary;
  $("#mechanismText").textContent = item.mechanism;
  $("#readoutImage").style.backgroundPosition = item.position;
  $("#doseMin").textContent = `${item.dose[0]} g/L`;
  $("#doseMax").textContent = `${item.dose[1]} g/L`;
  updateOutputs();
  run(false);
}

function updateOutputs() {
  $("#doseOutput").textContent = `${Number(dose.value).toFixed(Number(dose.step) < 1 ? 1 : 0)} g/L`;
  $("#temperatureOutput").textContent = `${temperature.value} °C`;
  $("#timeOutput").textContent = `${time.value} s`;
}

function run(notify = true) {
  updateOutputs();
  state.values = calculate(state.ingredient);
  updateRadar(state.values, state.ingredient.labels);
  updateSignals(state.values, state.ingredient.labels);
  if (notify) showToast("模型已重算：结果为实验假设，不是感官定论");
}

function renderCards() {
  const rail = $("#ingredientRail");
  ingredients.forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "ingredient-card";
    card.innerHTML = `
      <div class="ingredient-card-image" style="background-position:${item.position}"></div>
      <span>${String(index + 1).padStart(2, "0")} / ${item.category}</span>
      <h3>${item.name}</h3>
      <p>${item.summary}</p>
      <button aria-label="在实验台研究${item.name}">↗</button>`;
    card.addEventListener("click", () => {
      loadIngredient(item);
      $("#lab").scrollIntoView({ behavior: "smooth" });
    });
    rail.append(card);
  });
}

let toastTimer;
function showToast(text) {
  const toast = $("#toast");
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

select.addEventListener("change", () => loadIngredient(ingredients.find((item) => item.id === select.value)));
[dose, temperature, time].forEach((control) => control.addEventListener("input", () => run(false)));
document.querySelectorAll("[data-phase]").forEach((button) => button.addEventListener("click", () => {
  state.phase = button.dataset.phase;
  document.querySelectorAll("[data-phase]").forEach((b) => b.classList.toggle("active", b === button));
  run(false);
}));
$("#runSimulation").addEventListener("click", () => run(true));
document.querySelectorAll(".timeline-item").forEach((item) => item.addEventListener("click", () => {
  document.querySelectorAll(".timeline-item").forEach((node) => node.classList.remove("active"));
  item.classList.add("active");
}));
$("#protocolButton").addEventListener("click", () => {
  const detail = $("#protocolDetail");
  const open = detail.classList.toggle("open");
  $("#protocolButton").innerHTML = `${open ? "收起" : "展开"}完整协议 <span>${open ? "−" : "＋"}</span>`;
});

buildRadar();
renderCards();
loadIngredient(ingredients[0]);
