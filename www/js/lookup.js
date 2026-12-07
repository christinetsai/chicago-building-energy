/*
 * lookup.js
 *
 * The building lookup. Search for a building or browse by type to see its
 * emissions and how it compares with other buildings of its type.
 *
 * Author: Christine Tsai
 */

// =========================================================================
// SETTINGS
// =========================================================================

const LOOKUP_MARGIN = { top: 38, right: 16, bottom: 44, left: 48 };
const LOOKUP_HEIGHT = 240;
const LOOKUP_BINS = 20;
// Most buildings shown in the list at once
const LOOKUP_MAX_LISTED = 200;

const searchBox = document.getElementById("lookup-building");
const searchList = document.getElementById("lookup-list");

// Set once the data has loaded
let lookupYear;
// All buildings, buildings grouped by type, and types sorted by number of
// buildings
let lookupBuildings;
let buildingsByType;
let typesByCount;
// The chosen building, the others of its type, and the type's median
// emissions per sq ft
let chosenBuilding;
let typeBuildings;
let typeMedian;
// Each building's name in the search box, and the text the search matches
// against
let buildingNames;
let searchTexts;
// What the list shows: all types ("types"), one type ("type"), or search
// matches ("search")
let listMode;
let listType;

// =========================================================================
// SHOW A BUILDING
// =========================================================================

// Get a building's name for the search box.
function getBuildingName(building) {
  const name = building.name && building.name !== building.address
    ? ` (${building.name})` : "";
  return building.address + name;
}

// Percent of buildings of this type that emit less per sq ft than this one.
function getPercentBelow(building) {
  const below = typeBuildings
    .filter((other) => other.intensity < building.intensity).length;
  return Math.round(below / typeBuildings.length * 100);
}

// Put text in the page element with this id.
function setText(id, text) {
  document.getElementById(id).textContent = text;
}

// Show the details and comparison for the chosen building.
function displayBuilding() {
  const building = chosenBuilding;
  const typeCount = typeBuildings.length;
  const typeCountText = typeCount.toLocaleString();
  const rank = typeBuildings
    .filter((other) => other.emissions_mt > building.emissions_mt).length + 1;
  const rating = building.rating === null
    ? "Not rated" : `${building.rating} of 4 stars`;
  const energyStar = building.energy_star === null
    ? "No score" : `${building.energy_star} of 100`;
  const details = [
    building.type,
    building.area,
    building.year_built ? `built in ${building.year_built}` : null,
    building.square_feet
      ? `${Math.round(building.square_feet).toLocaleString()} sq ft` : null,
  ].filter((text) => text).join(", ");

  const comparison = typeCount === 1
    ? `This is the only ${building.type.toLowerCase()} that reported.`
    : "This building emits more per square foot than " +
      `${getPercentBelow(building)}% of the ${typeCountText} buildings of ` +
      `its type (${building.type}) that reported.`;

  setText("lookup-name", building.name || building.address);
  setText("lookup-details",
    `${building.address.replace(/\.$/, "")}. ${details}.`);
  setText("lookup-emissions", building.emissions_mt.toLocaleString());
  setText("lookup-emissions-label", `metric tons CO2e in ${lookupYear}. ` +
    `#${rank.toLocaleString()} of ${typeCountText} in its type`);
  setText("lookup-intensity", building.intensity.toFixed(1));
  setText("lookup-intensity-label", "kg CO2e per sq ft");
  setText("lookup-rating", rating);
  setText("lookup-energy-star", energyStar);
  setText("lookup-comparison", comparison);
  drawLookupChart();
}

// =========================================================================
// DRAW THE COMPARISON
// =========================================================================

/*
 * Draw a histogram of emissions per square foot for the chosen type, with the
 * selected building's bar darker and the median marked. Rebuilt on each call.
 */
function drawLookupChart() {
  const container = document.getElementById("lookup-chart");
  const width = container.clientWidth;
  const innerW = width - LOOKUP_MARGIN.left - LOOKUP_MARGIN.right;
  const innerH = LOOKUP_HEIGHT - LOOKUP_MARGIN.top - LOOKUP_MARGIN.bottom;
  // No width yet. The resize event draws it later.
  if (innerW <= 0) return;

  const intensities = typeBuildings.map((b) => b.intensity);
  const x = d3.scaleLinear()
    .domain([0, d3.max(intensities)]).nice().range([0, innerW]);
  const bins = d3.bin().domain(x.domain()).thresholds(LOOKUP_BINS)(
    intensities
  );
  const y = d3.scaleLinear()
    .domain([0, d3.max(bins, (bin) => bin.length)]).nice()
    .range([innerH, 0]);
  const chosenBin = bins.find((bin) => bin.includes(chosenBuilding.intensity));

  d3.select(container).selectAll("*").remove();
  const svg = d3.select(container).append("svg")
    .attr("width", width).attr("height", LOOKUP_HEIGHT)
    .attr("role", "img")
    .attr("aria-label", "Histogram of emissions per square foot for " +
      chosenBuilding.type + ", with the chosen building marked");
  const g = svg.append("g")
    .attr("transform", `translate(${LOOKUP_MARGIN.left},${LOOKUP_MARGIN.top})`);

  g.append("g").attr("class", "grid")
    .call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(""));
  g.append("g").attr("class", "axis")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x).ticks(8));
  g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(4));
  g.append("text").attr("class", "axis-title")
    .attr("x", innerW / 2).attr("y", innerH + 36).attr("text-anchor", "middle")
    .text("kg CO2e per square foot in " + lookupYear);
  g.append("text").attr("class", "axis-title")
    .attr("transform", "rotate(-90)")
    .attr("x", -innerH / 2).attr("y", -LOOKUP_MARGIN.left + 14)
    .attr("text-anchor", "middle")
    .text("Buildings");

  g.selectAll("rect.lookup-bar").data(bins).join("rect")
    .attr("class", (bin) => bin === chosenBin
      ? "lookup-bar lookup-chosen" : "lookup-bar")
    .attr("x", (bin) => x(bin.x0) + 1)
    .attr("width", (bin) => Math.max(0, x(bin.x1) - x(bin.x0) - 2))
    .attr("y", (bin) => y(bin.length))
    .attr("height", (bin) => innerH - y(bin.length));

  g.append("line").attr("class", "lookup-median")
    .attr("x1", x(typeMedian)).attr("x2", x(typeMedian))
    .attr("y1", -16).attr("y2", innerH);
  // Legend for the dashed line
  const legendLabel = g.append("text").attr("class", "lookup-legend")
    .attr("x", innerW).attr("y", -22).attr("text-anchor", "end")
    .text(`Median for this building type = ${typeMedian.toFixed(1)}`);
  const swatchEnd = innerW - legendLabel.node().getBBox().width - 8;
  g.append("line").attr("class", "lookup-median")
    .attr("x1", swatchEnd - 24).attr("x2", swatchEnd)
    .attr("y1", -26).attr("y2", -26);

  const barCenter = (x(chosenBin.x0) + x(chosenBin.x1)) / 2;
  // Keep the label on the page near the right edge
  const labelAnchor = barCenter > innerW * 0.8 ? "end" : "middle";
  g.append("text").attr("class", "lookup-label lookup-label-chosen")
    .attr("x", barCenter).attr("y", y(chosenBin.length) - 6)
    .attr("text-anchor", labelAnchor)
    .text("This building");
}

// =========================================================================
// CHOOSE A BUILDING
// =========================================================================

// Show a building and put its name in the search box.
function chooseBuilding(building) {
  chosenBuilding = building;
  typeBuildings = buildingsByType.get(building.type);
  typeMedian = d3.median(typeBuildings, (b) => b.intensity);
  closeList();
  displayBuilding();
}

// Pick a random building.
function chooseRandomBuilding() {
  const index = Math.floor(Math.random() * lookupBuildings.length);
  chooseBuilding(lookupBuildings[index]);
}

// =========================================================================
// THE LIST UNDER THE SEARCH BOX
// =========================================================================

/*
 * Add a row to the list. Building, type and back rows can be clicked, heading
 * and note rows can't.
 */
function addListRow(kind, text) {
  const row = document.createElement("li");
  row.className = `lookup-${kind}`;
  row.textContent = text;
  if (["building", "type", "back"].includes(kind)) {
    row.setAttribute("role", "option");
    row.dataset.kind = kind;
  }
  searchList.appendChild(row);
  return row;
}

/*
 * Add buildings to the list under a heading for each type, up to
 * LOOKUP_MAX_LISTED.
 */
function addBuildingRows(buildings) {
  const byType = d3.group(buildings, (b) => b.type);
  let listed = 0;
  for (const [type] of typesByCount) {
    if (!byType.has(type) || listed >= LOOKUP_MAX_LISTED) continue;
    addListRow("heading", type);
    for (const b of byType.get(type).slice(0, LOOKUP_MAX_LISTED - listed)) {
      addListRow("building", buildingNames.get(b)).building = b;
      listed++;
    }
  }
  if (buildings.length > listed) {
    addListRow("note", `Showing ${listed} of ` +
      `${buildings.length.toLocaleString()}. Type to narrow the list.`);
  }
}

// Fill the list with all types, one type's buildings, or the search matches.
function drawList() {
  searchList.replaceChildren();

  if (listMode === "types") {
    for (const [type, group] of typesByCount) {
      addListRow("type", `${type} (${group.length.toLocaleString()})`)
        .dataset.type = type;
    }
  } else if (listMode === "type") {
    addListRow("back", "\u2039 All types");
    addBuildingRows(buildingsByType.get(listType));
  } else {
    const query = searchBox.value.trim().toLowerCase();
    const matches = lookupBuildings
      .filter((b) => searchTexts.get(b).includes(query));
    if (matches.length === 0) addListRow("note", "No buildings match.");
    addBuildingRows(matches);
  }
}

/*
 * Open the list. Nothing typed (or the chosen building's name) lists the types,
 * anything else searches.
 */
function openList() {
  const text = searchBox.value.trim();
  const isSearch = text && text !== buildingNames.get(chosenBuilding);
  listMode = isSearch ? "search" : "types";
  drawList();
  searchList.hidden = false;
  searchBox.setAttribute("aria-expanded", true);
}

// Close the list and put the chosen building's name back in the search box.
function closeList() {
  searchList.hidden = true;
  searchBox.setAttribute("aria-expanded", false);
  searchBox.value = buildingNames.get(chosenBuilding);
}

// Click a row: show a building, or open a type or all types.
function chooseRow(row) {
  if (row.dataset.kind === "building") {
    chooseBuilding(row.building);
    return;
  }
  listMode = row.dataset.kind === "type" ? "type" : "types";
  listType = row.dataset.type;
  drawList();
}

// Set up the search box and list.
function startSearchBox() {
  // Select the text so typing replaces it
  searchBox.addEventListener("focus", () => {
    searchBox.select();
    openList();
  });
  searchBox.addEventListener("click", () => {
    if (searchList.hidden) openList();
  });
  searchBox.addEventListener("input", openList);
  searchBox.addEventListener("blur", closeList);
  searchBox.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeList();
  });

  // Clicking a row shouldn't take focus from the search box
  searchList.addEventListener("mousedown", (event) => event.preventDefault());
  searchList.addEventListener("click", (event) => {
    const row = event.target.closest("[data-kind]");
    if (row) chooseRow(row);
  });
}

// =========================================================================
// RUN THE LOOKUP
// =========================================================================

// Start once the data has loaded.
function startLookup(data) {
  lookupYear = data.year;
  lookupBuildings = data.buildings;
  buildingsByType = d3.group(lookupBuildings, (b) => b.type);
  typesByCount = [...buildingsByType]
    .sort((a, b) => b[1].length - a[1].length);
  buildingNames = new Map(lookupBuildings.map((b) => [b, getBuildingName(b)]));
  // The search also matches type and community area
  searchTexts = new Map(lookupBuildings.map((b) => [b,
    `${buildingNames.get(b)} ${b.type} ${b.area}`.toLowerCase()]));

  startSearchBox();
  document.getElementById("lookup-random")
    .addEventListener("click", chooseRandomBuilding);
  chooseRandomBuilding();
  // Redraw when the window is resized
  window.addEventListener("resize", drawLookupChart);
}

// Fetch needs a web server, not a file opened from disk
fetch("data/buildings.json")
  .then((response) => {
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  })
  .then(startLookup)
  .catch((error) => {
    document.getElementById("lookup-result").innerHTML =
      "<p class=\"title\">Could not load data/buildings.json (" +
      error.message + "). Open this page through a web server, for " +
      "example VS Code's Live Server, instead of opening the file " +
      "directly.</p>";
  });
