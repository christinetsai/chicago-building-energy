/*
 * simulation.js
 *
 * Forecasts Chicago's emissions from 2017 to 2040. It takes the baseline data
 * (data/baseline.json) and the slider settings and returns one result for
 * each year.
 *
 * The years up to 2023 come from measured data: 2017 is the City inventory and
 * 2018 to 2023 apply the change measured in the benchmarking data and EPA's
 * grid emission rates. The sliders only change things from 2023 on.
 *
 * Units are the same as build_baseline.py:
 *   energy:    billion kBtu
 *   factors:   kg CO2e per kBtu
 *   emissions: million metric tons CO2e (MMT)
 * Energy times a factor gives emissions directly, with no unit conversion,
 * because billion kBtu x kg/kBtu = 1e9 kg = 1 MMT.
 *
 * Author: Christine Tsai
 */

// =========================================================================
// ASSUMPTIONS
// =========================================================================

// TO BE CONFIRMED
// How much of a gas furnace's fuel becomes heat. A typical value.
const FURNACE_EFFICIENCY = 0.8;

// TO BE CONFIRMED
// Units of heat a heat pump delivers per unit of electricity. Typically 2.5
// to 3.
const HEAT_PUMP_COP = 2.8;

// Electricity a heat pump needs to replace one unit of gas heating. For
// example, 100 kBtu of gas heat is replaced by about 29 kBtu of electricity.
const ELECTRICITY_PER_GAS = FURNACE_EFFICIENCY / HEAT_PUMP_COP;

// =========================================================================
// SLIDER SETTINGS
// =========================================================================

// Each setting is the share of change reached by 2040, from 0 to 1, compared
// with 2023. The change is added evenly each year from 2023, so it is half
// done at the midpoint (2031.5).
const DEFAULT_SETTINGS = {
  // Lever 1: share of its energy a building saves. At 0.4, a building uses
  // 40% less energy in 2040 than in 2023.
  efficiency: 0,
  // Lever 2: share of building gas switched to electric heat pumps.
  electrification: 0,
  // Lever 3: share of the grid's emissions removed. At 1, electricity has no
  // emissions.
  gridCleaning: 0,
  // Share of industry's energy cut (manufacturing and construction). The grid
  // lever also lowers industry's emissions through its electricity.
  industryCut: 0,
  // Share of transportation and waste emissions cut. Each is treated as one
  // block.
  transportCut: 0,
  wasteCut: 0,
};

// =========================================================================
// HELPERS
// =========================================================================

/*
 * How far a year is from 2023 (0) to 2040 (1). Years before 2023 are 0,
 * because the sliders have not started yet. For example, 2031.5 is halfway,
 * so the progress is 0.5.
 */
function getProgress(year, baseline) {
  const yearsSinceStart = Math.max(0, year - baseline.lever_start_year);
  const totalYears = baseline.goal_year - baseline.lever_start_year;
  return yearsSinceStart / totalYears;
}

/*
 * Where the buildings and the grid stood in a year up to 2023, before the
 * sliders start. 2017 is the City inventory. For 2018 to 2023,
 * baseline.observed holds the measured energy left per building (residential
 * and commercial, compared with 2018, which is taken to use the same energy as
 * 2017) and the eGRID electricity factor (compared with 2017).
 */
function getObservedState(year, baseline) {
  const factor = baseline.factors.electricity;
  const measured = baseline.observed.find((o) => o.year === year);
  if (!measured) {
    return {
      energyLeft: { residential: 1, commercial: 1 },
      gridFactor: factor,
    };
  }
  return {
    energyLeft: measured.energy_left,
    gridFactor: factor * measured.grid_factor_ratio,
  };
}

/*
 * The share of something left in a year if a share `cut` of it is removed by
 * 2040. Multiplying the cut by the progress adds it in evenly. For example, a
 * 40% cut at the midpoint has removed 20%, so 0.8 is left.
 */
function getShareLeft(cut, progress) {
  return 1 - cut * progress;
}

/*
 * Emissions in MMT from an amount of electricity and gas (billion kBtu) and
 * their factors (kg CO2e per kBtu). For example,
 * 7.24 x 0.1653 + 14.69 x 0.0531 = 1.98 MMT.
 */
function getEmissions(elec, gas, elecFactor, gasFactor) {
  return elec * elecFactor + gas * gasFactor;
}

/*
 * The electricity emission factor in a year (kg CO2e per kBtu), after the
 * grid has been cleaned by its share so far (lever 3). It starts from the
 * factor in 2023. For example, 0.6 cleaning at the midpoint removes 30%:
 * 0.1218 x 0.7 = 0.0853.
 */
function getGridFactor(settings, progress, startGridFactor) {
  return startGridFactor * getShareLeft(settings.gridCleaning, progress);
}

// =========================================================================
// ONE BUILDING SEGMENT IN ONE YEAR
// =========================================================================

/*
 * Energy and emissions of one building segment (such as residential small) in
 * one year, after the three levers.
 *
 * segment:         electricity and gas energy in 2017
 * progress:        0 to 1, from getProgress
 * gridFactor:      that year's electricity factor, already lowered by lever 3
 * startEnergyLeft: share of its 2017 energy the segment has left in 2023
 */
function getBuildingYear(
  segment, settings, progress, factors, gridFactor, startEnergyLeft
) {
  // Step 1, efficiency: from its 2023 level, the building saves a share of its
  // energy, so it has the rest left. Both fuels shrink by the same amount.
  const energyLeft =
    startEnergyLeft * getShareLeft(settings.efficiency, progress);
  const elecAfterEfficiency = segment.electricity_bkbtu * energyLeft;
  const gasAfterEfficiency = segment.gas_bkbtu * energyLeft;

  // Step 2, electrification: this year's share of gas switched to heat pumps
  // is the setting times the progress. Efficiency comes first, so a better
  // insulated building needs a smaller heat pump.
  const share = settings.electrification * progress;
  const gasMoved = gasAfterEfficiency * share;
  // The switched gas leaves the gas total
  const gas = gasAfterEfficiency - gasMoved;
  // ...and comes back as electricity, but much less of it. A heat pump moves
  // heat instead of making it (ELECTRICITY_PER_GAS is about 0.29).
  const elec = elecAfterEfficiency + gasMoved * ELECTRICITY_PER_GAS;

  // Step 3, emissions: the electricity factor already includes the grid lever,
  // and the gas factor never changes.
  return {
    electricity_bkbtu: elec,
    gas_bkbtu: gas,
    emissions: getEmissions(elec, gas, gridFactor, factors.gas),
  };
}

// =========================================================================
// THE WHOLE CITY IN ONE YEAR
// =========================================================================

/*
 * Everything that emits in one year: each building segment, industry,
 * transportation, waste and other, plus the building and city totals.
 * `observed` is true for the years up to 2023, which the sliders don't change.
 */
function getYear(year, settings, baseline) {
  const progress = getProgress(year, baseline);
  const factors = baseline.factors;
  // Up to 2023 the year is fixed by measured data. After that the sliders
  // build on 2023, so every later year starts from the 2023 state.
  const start = getObservedState(
    Math.min(year, baseline.lever_start_year), baseline
  );
  const gridFactor = getGridFactor(settings, progress, start.gridFactor);

  // The four building segments, each through the three levers
  const buildings = {};
  let buildingsTotal = 0;
  for (const [name, segment] of Object.entries(baseline.buildings)) {
    // Segment names start with their group, such as residential_small
    const group = name.split("_")[0];
    buildings[name] = getBuildingYear(
      segment, settings, progress, factors, gridFactor, start.energyLeft[group]
    );
    buildingsTotal += buildings[name].emissions;
  }

  // Industry: its energy is cut by `industryCut`, then it pays the same grid
  // factor for its electricity. So the grid lever lowers industry's emissions
  // even when industryCut is 0.
  const industryLeft = getShareLeft(settings.industryCut, progress);
  const industry = getEmissions(
    baseline.industry.electricity_bkbtu * industryLeft,
    baseline.industry.gas_bkbtu * industryLeft,
    gridFactor,
    factors.gas
  );

  // Transportation and waste: one number each, cut evenly to 2040.
  const transportation = baseline.fixed.transportation_mmt *
    getShareLeft(settings.transportCut, progress);
  const waste = baseline.fixed.waste_mmt *
    getShareLeft(settings.wasteCut, progress);
  // Leaks and other small sources stay at their 2017 level.
  const other = baseline.fixed.other_mmt;

  return {
    year,
    observed: year <= baseline.lever_start_year,
    gridFactor,
    buildings,
    buildingsTotal,
    industry,
    transportation,
    waste,
    other,
    total: buildingsTotal + industry + transportation + waste + other,
  };
}

// =========================================================================
// THE FORECAST + SUMMARY
// =========================================================================

/*
 * Run getYear for every year from 2017 to 2040. `overrides` replaces any of
 * the default settings, so runSimulation({electrification: 0.8}) changes only
 * that setting.
 */
function runSimulation(overrides, baseline) {
  const settings = Object.assign({}, DEFAULT_SETTINGS, overrides);
  const years = [];
  for (let y = baseline.baseline_year; y <= baseline.goal_year; y++) {
    years.push(getYear(y, settings, baseline));
  }
  return years;
}

/*
 * The numbers for the result message under the chart from the forecast.
 *
 * goal:            the city's 2040 target (11.79 MMT, 62% below 2017)
 * gap:             2040 emissions minus the goal (negative means it is met)
 * buildingsDrop:   how much building emissions fell from 2017 to 2040
 *                  (0.4 = 40%)
 * buildingsNeeded: how far buildings would need to fall for the city to meet
 *                  the goal, with the other sectors as set. Above 1 (100%)
 *                  means even zero building emissions would not be enough.
 */
function summarize(forecast, baseline) {
  const first = forecast[0];
  const last = forecast[forecast.length - 1];
  const goal = baseline.totals.goal_mmt;
  // Everything in 2040 that is not buildings
  const notBuildings = last.total - last.buildingsTotal;
  // The most buildings can emit in 2040 and still meet the goal
  const buildingsAllowed = goal - notBuildings;
  return {
    goal,
    total2040: last.total,
    gap: last.total - goal,
    meetsGoal: last.total <= goal,
    buildingsDrop: 1 - last.buildingsTotal / first.buildingsTotal,
    buildingsNeeded: 1 - buildingsAllowed / first.buildingsTotal,
  };
}

// =========================================================================
// PRESETS
// =========================================================================

/*
 * Gets settings for each of the preset buttons. All but "current trend" are
 * fixed numbers. "Current trend" relies on the baseline data which is loaded
 * after this file.
 */
function getPresets(baseline) {
  return {
    // From 2023 to 2040, keep changing at the pace measured in the
    // benchmarking data from 2018 to 2023 (calculate_current_trend in
    // build_baseline.py). Industry, transportation and waste aren't measured in
    // that dataset so they stay at their 2017 levels.
    currentTrend: {
      label: "Current trend",
      settings: baseline.trend.settings,
    },
    electrifyOnly: {
      label: "Electrify, same grid",
      settings: { electrification: 0.8 },
    },
    electrifyAndClean: {
      label: "Electrify and clean the grid",
      settings: { electrification: 0.8, gridCleaning: 0.8 },
    },
  };
}
