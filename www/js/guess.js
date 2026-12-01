/*
 * guess.js
 *
 * The guessing game for large building emissions. The user drags a bar up for
 * each building type, then shows the answer from the benchmarking data.
 *
 * Author: Christine Tsai
 */

// =========================================================================
// SETTINGS
// =========================================================================

const GUESS_MARGIN = { top: 24, right: 16, bottom: 64, left: 52 };
const GUESS_HEIGHT = 340;
// Top of the y axis in MMT, a little above the largest answer
const GUESS_AXIS_MAX = 2;
// Narrow layout below this many pixels per bar
const GUESS_NARROW_BAR_WIDTH = 100;
// MMT per arrow key press
const GUESS_KEY_STEP = 0.05;
// A guess is close if it's within this percentage of the actual value
const GUESS_CLOSE_SHARE = 0.25;
// or within this MMT for smaller values
const GUESS_CLOSE_MMT = 0.05;

// Set once the data has loaded
let buildingTypes;
// The guess for each type in MMT, in the same order as the types
let guesses;
let answerShown = false;

// =========================================================================
// DRAW THE BARS
// =========================================================================

/*
 * Draw the guesses, and the answer if shown. The chart is rebuilt on each call
 * to fit the page width.
 */
function drawGuessChart() {
  const container = document.getElementById("guess-chart");
  const width = container.clientWidth;
  // On a narrow page the labels are tilted and need more room
  const isNarrow = (width - GUESS_MARGIN.left - GUESS_MARGIN.right) /
    buildingTypes.types.length < GUESS_NARROW_BAR_WIDTH;
  const leftMargin = isNarrow ? GUESS_MARGIN.left + 24 : GUESS_MARGIN.left;
  const bottomMargin = isNarrow
    ? GUESS_MARGIN.bottom + 40 : GUESS_MARGIN.bottom;
  const innerW = width - leftMargin - GUESS_MARGIN.right;
  const innerH = GUESS_HEIGHT - GUESS_MARGIN.top - bottomMargin;
  // Nothing to draw yet. The resize event draws it later.
  if (innerW <= 0) return;

  d3.select(container).selectAll("*").remove();
  const svg = d3.select(container).append("svg")
    .attr("width", width).attr("height", GUESS_HEIGHT)
    .attr("role", "group")
    .attr("aria-label", "Bars to drag up to guess the emissions of each " +
      "building type");
  const g = svg.append("g")
    .attr("transform", `translate(${leftMargin},${GUESS_MARGIN.top})`);

  const x = d3.scaleBand()
    .domain(buildingTypes.types.map((t) => t.label))
    .range([0, innerW]).padding(0.3);
  const y = d3.scaleLinear().domain([0, GUESS_AXIS_MAX]).range([innerH, 0]);

  // Gridlines and axes
  g.append("g").attr("class", "grid")
    .call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(""));
  const xAxis = g.append("g").attr("class", "axis")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x).tickSize(0));
  if (isNarrow) {
    xAxis.selectAll("text")
      .attr("transform", "rotate(-40)")
      .attr("text-anchor", "end").attr("dx", "-0.5em").attr("dy", "0.3em")
      .attr("y", 16);
  }
  g.append("g").attr("class", "axis")
    .call(d3.axisLeft(y).ticks(4).tickFormat(d3.format(".1f")));
  g.append("text").attr("class", "axis-title")
    .attr("transform", "rotate(-90)")
    .attr("x", -innerH / 2).attr("y", -leftMargin + 14)
    .attr("text-anchor", "middle")
    .text("Million metric tons CO2e in " + buildingTypes.year);

  // The guess bars, each with a circle on top
  const bars = g.selectAll("rect.guess-bar")
    .data(buildingTypes.types).join("rect")
    .attr("class", "guess-bar")
    .attr("x", (d) => x(d.label)).attr("width", x.bandwidth());
  const handles = g.selectAll("circle.guess-handle")
    .data(buildingTypes.types).join("circle")
    .attr("class", "guess-handle")
    .attr("cx", (d) => x(d.label) + x.bandwidth() / 2).attr("r", 8);

  // Hint
  const hint = g.append("text").attr("class", "guess-hint")
    .attr("x", innerW / 2).attr("y", innerH / 2)
    .attr("text-anchor", "middle")
    .text("Drag each bar up to make a guess");

  // Answer if shown
  if (answerShown) {
    g.selectAll("rect.guess-actual")
      .data(buildingTypes.types).join("rect")
      .attr("class", "guess-actual")
      .attr("x", (d) => x(d.label) + x.bandwidth() * 0.25)
      .attr("width", x.bandwidth() * 0.5)
      .attr("y", (d) => y(d.emissions_mmt))
      .attr("height", (d) => innerH - y(d.emissions_mmt));
    g.selectAll("text.guess-value")
      .data(buildingTypes.types).join("text")
      .attr("class", "guess-value")
      .attr("x", (d) => x(d.label) + x.bandwidth() / 2)
      .attr("y", (d) => y(d.emissions_mmt) - 8)
      .attr("text-anchor", "middle")
      .text((d) => d.emissions_mmt.toFixed(2));
    // The building count goes under the label or above the value if page is narrow
    g.selectAll("text.guess-count")
      .data(buildingTypes.types).join("text")
      .attr("class", "guess-count")
      .attr("x", (d) => x(d.label) + x.bandwidth() / 2)
      .attr("y", (d) => isNarrow ? y(d.emissions_mmt) - 24 : innerH + 36)
      .attr("text-anchor", "middle")
      .text((d) => d.buildings.toLocaleString() +
        (isNarrow ? " bldgs" : " buildings"));
  }

  // Move the bars and circles to the guesses
  function updateGuesses() {
    bars.attr("y", (d, i) => y(guesses[i]))
      .attr("height", (d, i) => innerH - y(guesses[i]));
    handles.attr("cy", (d, i) => y(guesses[i]));
    hint.style("display",
      answerShown || guesses.some((v) => v > 0) ? "none" : null);
  }

  // Dragging in a bar's column sets its guess (mouse or touch). So do the
  // arrow keys.
  if (!answerShown) {
    g.selectAll("rect.guess-column")
      .data(buildingTypes.types).join("rect")
      .attr("class", "guess-column")
      .attr("x", (d) => x(d.label)).attr("width", x.bandwidth())
      .attr("y", 0).attr("height", innerH)
      .attr("tabindex", 0)
      .attr("role", "slider")
      .attr("aria-label", (d) => d.label)
      .attr("aria-valuemin", 0).attr("aria-valuemax", GUESS_AXIS_MAX)
      .attr("aria-valuenow", (d, i) => guesses[i].toFixed(2))
      .call(d3.drag().on("start drag", (event, d) => {
        setGuess(buildingTypes.types.indexOf(d), y.invert(event.y));
      }))
      .on("keydown", (event, d) => {
        const i = buildingTypes.types.indexOf(d);
        const moves = {
          ArrowUp: guesses[i] + GUESS_KEY_STEP,
          ArrowRight: guesses[i] + GUESS_KEY_STEP,
          ArrowDown: guesses[i] - GUESS_KEY_STEP,
          ArrowLeft: guesses[i] - GUESS_KEY_STEP,
          Home: 0,
          End: GUESS_AXIS_MAX,
        };
        if (event.key in moves) {
          event.preventDefault();
          setGuess(i, moves[event.key]);
        }
      });
  }

  // Keep the guess on the axis then move the bars
  function setGuess(i, value) {
    guesses[i] = Math.max(0, Math.min(GUESS_AXIS_MAX, value));
    g.selectAll("rect.guess-column").filter((d, j) => j === i)
      .attr("aria-valuenow", guesses[i].toFixed(2))
      .attr("aria-valuetext",
        `${guesses[i].toFixed(2)} million metric tons CO2e`);
    updateGuesses();
  }

  updateGuesses();
}

// =========================================================================
// SHOW THE ANSWER
// =========================================================================

/*
 * Whether a guess is close to a type's real emissions, within a share of the
 * real value or a small fixed amount, whichever is larger.
 */
function isClose(guess, type) {
  const allowed_error = Math.max(
    GUESS_CLOSE_SHARE * type.emissions_mmt, GUESS_CLOSE_MMT
  );
  return Math.abs(guess - type.emissions_mmt) <= allowed_error;
}

/*
 * Join names into a list.
 */
function joinNames(names) {
  if (names.length === 1) return names[0];
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

/*
 * Write the message under the chart: the guess against the answer.
 */
function displayGuessResult() {
  const resultBox = document.getElementById("guess-result");
  const types = buildingTypes.types;
  // Types from most to fewest emissions
  const actualOrder = [...types]
    .sort((a, b) => b.emissions_mmt - a.emissions_mmt);
  const madeGuess = guesses.some((v) => v > 0);

  const biggest = actualOrder[0];
  const second = actualOrder[1];
  const topTwoShare = (biggest.emissions_mmt + second.emissions_mmt) /
    buildingTypes.all_emissions_mmt * 100;

  let comparison = "";
  if (madeGuess) {
    // Every type tied for the highest guess counts as picked
    const highest = Math.max(...guesses);
    const picked = types.filter((t, i) => guesses[i] === highest);
    const pickedNames = joinNames(picked.map((t) => t.label.toLowerCase()));
    comparison = !picked.includes(biggest)
      ? `You picked ${pickedNames} as the biggest, but it's ` +
        `${biggest.label.toLowerCase()}. `
      : picked.length === 1
        ? `You picked the biggest one: ${biggest.label.toLowerCase()}. `
        : `You picked ${pickedNames} as tied for the biggest, and ` +
          `${biggest.label.toLowerCase()} is the biggest. `;
    // Only score the guesses if every bar has been guessed
    if (guesses.every((v) => v > 0)) {
      const close = types.filter((t, i) => isClose(guesses[i], t)).length;
      comparison += `${close} of ${types.length} guesses were close ` +
        `(within ${GUESS_CLOSE_SHARE * 100}% of the real value).`;
    }
  }

  resultBox.innerHTML =
    (madeGuess ? `<p class="title">${comparison}</p>` : "") +
    `<p>The biggest is ${biggest.label.toLowerCase()} at ` +
    `<strong>${biggest.emissions_mmt.toFixed(2)} MMT</strong>, then ` +
    `${second.label.toLowerCase()} at ` +
    `<strong>${second.emissions_mmt.toFixed(2)} MMT</strong>. Together that ` +
    `is ${topTwoShare.toFixed(0)}% of the emissions from all ` +
    `${buildingTypes.all_buildings.toLocaleString()} reporting buildings. ` +
    "Data centers use a lot of energy, but there are only " +
    `${types.find((t) => t.name === "Data Center").buildings} of them.</p>`;
}

/*
 * Show the answer and the message.
 */
function showGuessAnswer() {
  answerShown = true;
  document.getElementById("guess-show").disabled = true;
  drawGuessChart();
  displayGuessResult();
}

/*
 * Clear the guesses and the answer.
 */
function resetGuesses() {
  guesses = buildingTypes.types.map(() => 0);
  answerShown = false;
  document.getElementById("guess-show").disabled = false;
  document.getElementById("guess-result").innerHTML = "";
  drawGuessChart();
}

// =========================================================================
// RUN INTERACTIVE
// =========================================================================

/*
 * Start the game once the data has loaded.
 */
function startGuessing(data) {
  buildingTypes = data;
  // Sort building types alphabetically
  buildingTypes.types.sort((a, b) => a.label.localeCompare(b.label));
  // For scale hint, the average reporting building's annual emissions
  const typical = Math.round(
    buildingTypes.all_emissions_mmt * 1e6 / buildingTypes.all_buildings / 100
  ) * 100;
  document.getElementById("guess-scale").textContent =
    `For scale, the average building here emits about ` +
    `${typical.toLocaleString()} metric tons a year, and 1 MMT is ` +
    "1,000,000 metric tons.";
  document.getElementById("guess-show").addEventListener(
    "click", showGuessAnswer
  );
  document.getElementById("guess-reset").addEventListener(
    "click", resetGuesses
  );
  resetGuesses();
  // Redraw when the window is resized
  window.addEventListener("resize", drawGuessChart);
}

// Fetch needs a web server, not a file opened from disk
fetch("data/building_types.json")
  .then((response) => {
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  })
  .then(startGuessing)
  .catch((error) => {
    document.getElementById("guess-result").innerHTML =
      "<p class=\"title\">Could not load data/building_types.json (" +
      error.message + "). Open this page through a web server, for " +
      "example VS Code's Live Server, instead of opening the file " +
      "directly.</p>";
  });
