/*
 * app.js
 *
 * Connects the interactive page to the simulation in simulation.js. Builds the
 * sliders and preset buttons. If any of these changes, this re-runs the
 * simulation and redraws the chart. Uses d3 for the chart.
 *
 * d3 and simulation.js need to be loaded before this file. The data in
 * data/baseline.json is fetched in this file, which requires a live web server.
 *
 * Author: Christine Tsai
 */

// =========================================================================
// SLIDERS
// =========================================================================

// One entry per slider. `key` is the setting in simulation.js it controls. The
// slider shows whole percentages. SCALE converts the percentage into a 0 to 1
// share for the simulation to use.
const SCALE = 0.01;
const SLIDERS = [
  {
    group: "buildings",
    key: "efficiency",
    label: "Energy efficiency",
    min: 0, max: 30, step: 5,
    unit: "% less energy per building in 2040 than in 2023",
    context: "Insulation, windows and better equipment, for residential and " +
      "commercial buildings. It stops at 30%, the top of the yearly savings " +
      "the City has reported (2% a year) kept up to 2040.",
    footnote: "<sup><a href=\"#note-efficiency\">4</a></sup>",
  },
  {
    group: "buildings",
    key: "electrification",
    label: "Electrification",
    min: 0, max: 100, step: 5,
    unit: "% of 2023 building gas switched to electric heat pumps by 2040",
    context: "Replaces gas furnaces and water heaters with electric heat pumps.",
  },
  {
    group: "buildings",
    key: "gridCleaning",
    label: "Cleaner electric grid",
    min: 0, max: 100, step: 5,
    unit: "% less emissions per unit of electricity in 2040 than in 2023",
    context: "More wind, solar and nuclear on the grid. Also lowers industry's " +
      "electricity emissions.",
  },
  {
    group: "other",
    key: "industryCut",
    label: "Industry",
    min: 0, max: 100, step: 5,
    unit: "% less industrial energy in 2040 than in 2023",
    context: "Manufacturing and construction, treated as one block.",
  },
  {
    group: "other",
    key: "transportCut",
    label: "Transportation",
    min: 0, max: 100, step: 5,
    unit: "% less emissions in 2040 than in 2023",
    context: "Cars, trucks, transit and planes, treated as one block.",
  },
  {
    group: "other",
    key: "wasteCut",
    label: "Waste",
    min: 0, max: 100, step: 5,
    unit: "% less emissions in 2040 than in 2023",
    context: "Landfilled waste and wastewater, treated as one block.",
  },
];

/*
 * Build the HTML for every slider inside its group (buildings or other).
 */
function buildSliders() {
  for (const s of SLIDERS) {
    const sliderBox = d3.select(`#sliders-${s.group}`)
      .append("div").attr("class", "slider-box");
    sliderBox.append("label")
      .attr("for", `slider-${s.key}`)
      .html(`<span class="slider-label">${s.label}${s.footnote || ""}</span>` +
        `<span class="slider-unit">${s.unit}</span>`);
    // On hover the description box shows next to the slider
    sliderBox.append("div").attr("class", "slider-context").text(s.context);
    const sliderControl = sliderBox.append("div").attr("class", "slider-control");
    sliderControl.append("input")
      .attr("type", "range")
      .attr("id", `slider-${s.key}`)
      .attr("min", s.min).attr("max", s.max).attr("step", s.step)
      .attr("value", 0)
      .on("input", () => {
        clearActivePreset();
        update();
      });
    sliderControl.append("output")
      .attr("id", `value-${s.key}`)
      .attr("for", `slider-${s.key}`);
  }
}

/*
 * Read the slider positions and scale the values to create a settings object
 * for the simulation (e.g. {efficiency: 0.4, electrification: 0.8, ...}).
 */
function readSliderPositions() {
  const settings = {};
  for (const s of SLIDERS) {
    const value = +document.getElementById(`slider-${s.key}`).value;
    settings[s.key] = value * SCALE;
    document.getElementById(`value-${s.key}`).textContent = value + "%";
  }
  return settings;
}

/*
 * The whole percentage a slider shows for a setting, rounded to the slider's
 * step. A setting that is not given counts as 0.
 */
function getSliderPercent(settings, slider) {
  const percent = (settings[slider.key] || 0) / SCALE;
  return Math.round(percent / slider.step) * slider.step;
}

/*
 * Move every slider to a preset's settings. Unused sliders are set back to 0.
 */
function applyPreset(presetKey) {
  for (const s of SLIDERS) {
    document.getElementById(`slider-${s.key}`).value =
      getSliderPercent(PRESETS[presetKey].settings, s);
  }
  setActivePreset(presetKey);
  update();
}

// =========================================================================
// PRESET BUTTONS
// =========================================================================

function buildPresetButtons() {
  const box = d3.select("#presets");
  for (const [key, preset] of Object.entries(PRESETS)) {
    box.append("button")
      .attr("type", "button")
      .attr("class", "preset")
      .attr("data-preset", key)
      .text(preset.label)
      .on("click", () => applyPreset(key));
  }
}

/*
 * Highlight the preset button whose data-preset equals `key` and un-highlight
 * the others by setting an "active" class.
 */
function setActivePreset(key) {
  d3.selectAll(".preset")
    .classed("active", function () {
      return this.dataset.preset === key;
    })
    .attr("aria-pressed", function () {
      return this.dataset.preset === key;
    });
}

/* 
 * Resets all presets to be inactive by passing in a null preset key.
 */
function clearActivePreset() {
  setActivePreset(null);
}

// =========================================================================
// CHART
// =========================================================================

// The areas stacked in the chart, bottom to top. Residential and commercial
// buildings are blues (the sectors the sliders above act on in detail); the
// rest are grays.
const AREAS = [
  { key: "residential", label: "Residential buildings", color: "#1C7FB5" },
  { key: "commercial", label: "Commercial buildings", color: "#41B6E6" },
  { key: "industry", label: "Industry", color: "#4A5568" },
  { key: "transportation", label: "Transportation", color: "#8D99AE" },
  { key: "waste", label: "Waste and other", color: "#C9CFD8" },
];
// The goal line is red when missed and green when met
const GOAL_MISSED_COLOR = "#B3001F";
const GOAL_MET_COLOR = "#1F7A52";

/*
 * Turn one year of model output into the five chart values in MMT.
 * Large and small buildings are combined.
 */
function convertToAreas(yearResult) {
  const bldgs = yearResult.buildings;
  return {
    year: yearResult.year,
    residential: bldgs.residential_large.emissions + bldgs.residential_small.emissions,
    commercial: bldgs.commercial_large.emissions + bldgs.commercial_small.emissions,
    industry: yearResult.industry,
    transportation: yearResult.transportation,
    waste: yearResult.waste + yearResult.other,
  };
}

const MARGIN = { top: 16, right: 24, bottom: 36, left: 52 };
const CHART_ASPECT = 0.55; // height as a share of width
const MIN_CHART_HEIGHT = 300;
const X_AXIS_YEARS = [2017, 2020, 2025, 2030, 2035, 2040];
// Room above the 2017 total so the area doesn't touch the top edge
const Y_HEADROOM = 1.08;

/*
 * Draw the stacked chart and goal line. The years up to 2023 use estimates
 * based on actual data so they are shaded lighter and marked with dots.
 * The years after 2023 are projected from the slider settings.
 */
function drawChart(forecast) {
  const holder = document.getElementById("chart");
  const width = holder.clientWidth;
  const height = Math.max(MIN_CHART_HEIGHT, width * CHART_ASPECT);
  const innerW = width - MARGIN.left - MARGIN.right;
  const innerH = height - MARGIN.top - MARGIN.bottom;
  // Skip drawing if the page has no width yet. The resize event draws it
  // again once it does.
  if (innerW <= 0) return;

  d3.select(holder).selectAll("*").remove();
  const svg = d3.select(holder).append("svg")
    .attr("width", width).attr("height", height)
    .attr("role", "img")
    .attr("aria-label", "Stacked area chart of Chicago greenhouse gas " +
      "emissions by sector from 2017 to 2040, with dots for 2017 to 2023 " +
      "and the 2040 goal line");
  const g = svg.append("g")
    .attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);

  const x = d3.scaleLinear()
    .domain([BASELINE.baseline_year, BASELINE.goal_year]).range([0, innerW]);
  // The y scale is fixed to the 2017 total so the chart doesn't move with
  // changes to the sliders.
  const y = d3.scaleLinear()
    .domain([0, BASELINE.totals.city_mmt * Y_HEADROOM]).range([innerH, 0]);

  // Gridlines and axes
  g.append("g").attr("class", "grid")
    .call(d3.axisLeft(y).ticks(6).tickSize(-innerW).tickFormat(""));
  g.append("g").attr("class", "axis")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x).tickFormat(d3.format("d")).tickValues(X_AXIS_YEARS));
  g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(6));
  g.append("text").attr("class", "axis-title")
    .attr("transform", "rotate(-90)")
    .attr("x", -innerH / 2).attr("y", -MARGIN.left + 14)
    .attr("text-anchor", "middle")
    .text("Million metric tons CO2e per year");

  // Stacked areas for every year, drawn twice: lighter up to 2023, full color
  // after
  const rows = forecast.map(convertToAreas);
  const stack = d3.stack().keys(AREAS.map((a) => a.key));
  const area = d3.area()
    .x((d) => x(d.data.year))
    .y0((d) => y(d[0])).y1((d) => y(d[1]));
  const startX = x(BASELINE.lever_start_year);
  const defs = svg.append("defs");
  defs.append("clipPath").attr("id", "clip-estimated")
    .append("rect").attr("width", startX).attr("height", innerH);
  defs.append("clipPath").attr("id", "clip-projected")
    .append("rect").attr("x", startX)
    .attr("width", innerW - startX).attr("height", innerH);
  for (const [clipId, opacity] of [
    ["clip-estimated", 0.5], ["clip-projected", 1],
  ]) {
    g.append("g").attr("clip-path", `url(#${clipId})`)
      .selectAll("path")
      .data(stack(rows))
      .join("path")
      .attr("class", "area")
      .attr("d", area)
      .attr("fill", (_, i) => AREAS[i].color)
      .attr("opacity", opacity);
  }

  // A dashed line where the sliders start changing things
  g.append("line").attr("class", "start-line")
    .attr("x1", startX).attr("x2", startX)
    .attr("y1", 0).attr("y2", innerH);
  g.append("text").attr("class", "start-label")
    .attr("x", startX + 6).attr("y", 12)
    .text(`Sliders change things from ${BASELINE.lever_start_year}`);

  // Dots for the years up to 2023
  g.selectAll("circle.observed-dot")
    .data(forecast.filter((d) => d.observed))
    .join("circle")
    .attr("class", "observed-dot")
    .attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.total))
    .attr("r", 4);

  // The goal line
  const goal = BASELINE.totals.goal_mmt;
  const goalColor = forecast[forecast.length - 1].total <= goal
    ? GOAL_MET_COLOR : GOAL_MISSED_COLOR;
  g.append("line").attr("class", "goal-line")
    .attr("x1", 0).attr("x2", innerW)
    .attr("y1", y(goal)).attr("y2", y(goal))
    .attr("stroke", goalColor);
  g.append("text").attr("class", "goal-label")
    .attr("x", innerW - 4).attr("y", y(goal) - 6)
    .attr("text-anchor", "end").attr("fill", goalColor)
    .text(`2040 goal: ${goal.toFixed(1)} MMT (62% below 2017)`);

  // Labels for the start and end totals
  const start = forecast[0].total;
  const end = forecast[forecast.length - 1].total;
  g.append("text").attr("class", "total-label")
    .attr("x", x(BASELINE.baseline_year) + 6).attr("y", y(start) - 6)
    .text(`${start.toFixed(1)} in 2017`);
  g.append("text").attr("class", "total-label")
    .attr("x", x(BASELINE.goal_year) - 4).attr("y", y(end) - 6)
    .attr("text-anchor", "end")
    .text(`${end.toFixed(1)} in 2040`);
}

/*
 * Fill the legend above the chart with the color and name for each area, plus
 * the dots for the years up to 2023.
 */
function buildLegend() {
  const legend = d3.select("#legend");
  const items = legend.selectAll("span.legend-item")
    .data(AREAS).join("span").attr("class", "legend-item");
  items.append("span").attr("class", "swatch")
    .style("background", (d) => d.color);
  items.append("span").text((d) => d.label);

  const dots = legend.append("span").attr("class", "legend-item");
  dots.append("span").attr("class", "swatch dot");
  dots.append("span").text("2017 inventory and 2018-2023 estimates");
}

// =========================================================================
// RESULT MESSAGE
// =========================================================================

const PERCENT = 100;

/*
 * Display a result message under the chart.
 */
function displayResult(forecast) {
  const result = summarize(forecast, BASELINE);
  const below = (1 - result.total2040 / BASELINE.totals.city_mmt) * PERCENT;
  const resultBox = document.getElementById("result");
  resultBox.classList.toggle("met", result.meetsGoal);
  resultBox.classList.toggle("missed", !result.meetsGoal);

  const title = result.meetsGoal
    ? `Goal met: ${Math.abs(result.gap).toFixed(1)} MMT under the target.`
    : `Goal missed by ${result.gap.toFixed(1)} MMT.`;

  let needed;
  if (result.buildingsNeeded > 1) {
    needed = "Buildings alone cannot reach the goal. Even zero building " +
      "emissions would leave the city above the goal unless the other " +
      "sectors fall too.";
  } else {
    needed = "For the city to meet the 2040 goal with the other sectors as " +
      `set, buildings would need to fall ${(result.buildingsNeeded * PERCENT)
        .toFixed(0)}%.`;
  }

  resultBox.innerHTML =
    `<p class="title">${title}</p>` +
    `<p>Based on the selected emissions reduction efforts, the city emits ` +
    `<strong>${result.total2040.toFixed(1)} MMT</strong> in 2040, ` +
    `<strong>${below.toFixed(0)}% below</strong> 2017 emissions. The goal is ` +
    `${result.goal.toFixed(1)} MMT (62% below).</p>` +
    `<p>Residential and commercial buildings reduce emissions by  <strong>` +
    `${(result.buildingsDrop * PERCENT).toFixed(0)}%</strong>. ${needed}</p>`;
}

// =========================================================================
// RUN THE PAGE
// =========================================================================


// Minimum number of pixels that the result must show before the arrow disappears
const RESULT_PIXEL_MIN = 60;

// Set once the data has loaded.
let BASELINE;
let PRESETS;

/*
 * Start the page with the loaded data and the "current trend" preset.
 */
function start(baseline) {
  BASELINE = baseline;
  PRESETS = getPresets(baseline);
  buildSliders();
  buildPresetButtons();
  buildLegend();
  fillTakeaways();
  applyPreset("currentTrend");
  // Redraw at the new width when the window is resized
  window.addEventListener("resize", update);
  window.addEventListener("scroll", updateResultArrow);
  document.getElementById("result-arrow").addEventListener("click", () => {
    document.getElementById("result")
      .scrollIntoView({ behavior: "smooth", block: "end" });
  });
}

// =========================================================================
// TAKEAWAY NUMBERS
// =========================================================================

// Settings for the what-if cases quoted in the Takeaways section
const TAKEAWAY_CASES = {
  electrifyOnly: { electrification: 0.8 },
  gridOnly: { gridCleaning: 0.8 },
  nearMax: { efficiency: 0.3, electrification: 0.95, gridCleaning: 0.95 },
};

/*
 * Fill the numbers in the Takeaways text by running the simulation, so they
 * stay correct if the model changes. Each element with a data-fill attribute
 * gets the matching value.
 */
function fillTakeaways() {
  const runCase = (settings) =>
    summarize(runSimulation(settings, BASELINE), BASELINE);
  const percent = (share) => (share * PERCENT).toFixed(0);

  const none = runSimulation({}, BASELINE);
  const in2023 = none.find((d) => d.year === BASELINE.lever_start_year);
  // The "Current trend" button rounds its settings to the sliders' steps, so
  // the numbers here use the same rounded settings as the chart
  const trendSettings = {};
  for (const s of SLIDERS) {
    trendSettings[s.key] =
      getSliderPercent(PRESETS.currentTrend.settings, s) * SCALE;
  }
  const trend = runCase(trendSettings);
  const nearMax = runCase(TAKEAWAY_CASES.nearMax);

  const values = {
    below2023: percent(1 - in2023.total / none[0].total),
    trend2040: trend.total2040.toFixed(1),
    trendGap: trend.gap.toFixed(1),
    electrifyPct: percent(TAKEAWAY_CASES.electrifyOnly.electrification),
    electrifyOnly: runCase(TAKEAWAY_CASES.electrifyOnly).total2040.toFixed(1),
    gridPct: percent(TAKEAWAY_CASES.gridOnly.gridCleaning),
    gridOnly: runCase(TAKEAWAY_CASES.gridOnly).total2040.toFixed(1),
    efficiencyMax: percent(TAKEAWAY_CASES.nearMax.efficiency),
    nearMaxPct: percent(TAKEAWAY_CASES.nearMax.electrification),
    nearMaxGap: Math.abs(nearMax.gap).toFixed(1),
  };
  document.querySelectorAll("[data-fill]").forEach((element) => {
    element.textContent = values[element.dataset.fill];
  });
}

/*
 * Reads the slider positions, runs the simulation, and redraws everything.
 */
function update() {
  const forecast = runSimulation(readSliderPositions(), BASELINE);
  drawChart(forecast);
  displayResult(forecast);
  updateResultArrow();
}

/*
 * Show the arrow button if the chart is on screen but the result message is
 * showing below a set threshold of pixels (RESULT_PIXEL_MIN).
 */
function updateResultArrow() {
  const layoutTop = document.querySelector(".sim-layout")
    .getBoundingClientRect().top;
  const resultTop = document.getElementById("result")
    .getBoundingClientRect().top;
  const chartOnScreen = layoutTop < window.innerHeight / 2;
  const resultBelow = resultTop > window.innerHeight - RESULT_PIXEL_MIN;
  document.getElementById("result-arrow")
    .classList.toggle("visible", chartOnScreen && resultBelow);
}

// Fetching only works over http, not when the file is opened from disk
fetch("data/baseline.json")
  .then((response) => {
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  })
  .then(start)
  .catch((error) => {
    document.getElementById("result").innerHTML =
      "<p class=\"result\">Could not load data/baseline.json (" +
      error.message + "). Open this page through a web server, for " +
      "example VS Code's Live Server, instead of opening the file " +
      "directly.</p>";
  });
