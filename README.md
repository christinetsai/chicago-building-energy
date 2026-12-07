# Chicago Building Energy Analysis

### Author: Christine Tsai

## Description

This project looks at where Chicago can cut emissions from its buildings, which
produced more than half of the City's greenhouse gas emissions in 2017, and
whether the City can reach its goal of cutting emissions 62% below 2017 levels
by 2040. It has two parts that use the same data.

**Static page (`static-viz/`).** Nine charts built from the City's Energy
Benchmarking data. They show where the reporting buildings are, how their
emissions changed from 2018 to 2023, and what drives emissions by fuel and
property type. They end by picking out the biggest emitters, and the poorly
rated buildings among them, as places to start reducing emissions.

![Screenshot of the static page](static-viz/final-screenshot.png)

**Interactive page (`www/`).** A D3 page with three parts: a guessing game about
which building types emit the most, a lookup that compares any reporting
building with others of its type, and a simulation. In the simulation, sliders
for energy efficiency, electrification, and a cleaner electric grid (plus
industry, transportation and waste) change Chicago's emissions to 2040, and the
page shows whether the goal is met.

**Live interactive page:** https://chicago-building-energy.netlify.app/ (also on GitHub Pages: https://christinetsai.github.io/chicago-building-energy/www/)

Guessing game, after showing the answer:

![Screenshot of the guessing game](www/images/interactive-guess.png)

Building lookup:

![Screenshot of the building lookup](www/images/interactive-lookup.png)

Simulation:

![Screenshot of the interactive simulation](www/images/interactive-simulation.png)

Takeaways:

![Screenshot of the takeaways](www/images/interactive-takeaways.png)

## Repository layout

| Folder | Contents |
|---|---|
| `data/` | Source data files used by the code |
| `src/` | Python that builds the static charts, the numbers in the static page text, and the data for the interactive page |
| `static-viz/` | The static page, its charts, and `final.pdf` |
| `www/` | The interactive page: `index.html`, `style.css`, `js/`, and `data/` (JSON built by `src/build_baseline.py`) |
| `milestones/` | Proposals, drafts and draft charts |
| `scratch/` | Notebook used while exploring |

## How to run

From the repository root, run these commands.

The first reads the files in `data/` and writes all nine static charts as PNG
files to `static-viz/charts/`:

```
uv run python src/final_graphs.py
```

The second calculates every number quoted in the static page text, saves them
to `static-viz/text_numbers.json`, and fills them into
`static-viz/index_template.html` to write `static-viz/index.html`:

```
uv run python src/text_numbers.py
```

The third combines the 2017 City inventory with the benchmarking data and
writes the JSON files the interactive page loads (`baseline.json`,
`building_types.json` and `buildings.json` in `www/data/`):

```
uv run python src/build_baseline.py
```

The code for the interactive page is in `www/js/`:

- `simulation.js`: the emissions model
- `app.js`: sliders, preset buttons, and the simulation chart
- `guess.js`: the guessing game
- `lookup.js`: the building lookup
- `d3.v7.js`: a saved copy of the D3 library (v7.9.0, https://d3js.org)


## Data Sources

- City of Chicago. (2025). *Chicago Energy Benchmarking* [Data set]. Chicago Data Portal. https://data.cityofchicago.org/Environment-Sustainable-Development/Chicago-Energy-Benchmarking/xq83-jr8c
  - Used for every chart except the sector totals, and for the guessing game, building lookup and the large buildings in the simulation. Saved in `data/Chicago_Energy_Benchmarking_20261001.csv` (downloaded October 1, 2026; last updated by the city February 5, 2025). Most charts use the 2023 data year, and the trend uses 2018 to 2023.
- City of Chicago. *Greenhouse Gas Inventory Report, Calendar Year 2017*. https://www.chicago.gov/content/dam/city/progs/env/GHG_Inventory/Chicago-2017-GHG-Report_Final.pdf
  - Used for the interactive page's 2017 baseline. Total 31,035,386 MT CO2e (Table 3). Emissions are saved in `data/chicago_2017_ghg_inventory.csv`, and fuel use and the 2017 grid factor (Table 5) in `data/chicago_2017_energy_use.csv`. The PDF is in `data/`.
- City of Chicago. (2022). *2022 Chicago Climate Action Plan*. https://www.chicago.gov/city/en/sites/climate-action-plan/home.html
  - Used for the 62% by 2040 goal. The exact wording and page are still to be cited.
- City of Chicago. *2018 Chicago Energy Benchmarking Report*. https://www.chicago.gov/content/dam/city/progs/env/EnergyBenchmark/2018_Chicago_Energy_Benchmarking%20Report.pdf
  - Used for the interactive page. Source of the 0.5 to 2% a year same-building savings behind the efficiency slider's ceiling (page 13), the roughly 20% share of citywide emissions that reporting buildings represent (page 8), and the City's grouping of dormitories and care facilities under Lodging (page 29). The PDF is not saved in `data/`.
- U.S. Environmental Protection Agency. *eGRID Summary Tables*, 2018 to 2023 editions. https://www.epa.gov/egrid/summary-data
  - Used for the interactive page. The RFCW (RFC West) total output emission rate for CO2e, in lb per MWh, for each year is saved in `data/egrid_rfcw_emission_rates.csv`. RFCW is the regional grid that includes Chicago. The same series gives the City's 2017 value, so the years are comparable.
- ENERGY STAR. *Air-Source Heat Pumps*. https://www.energystar.gov/products/air_source_heat_pumps
  - Used for the interactive page's heat pump efficiency. The page says air-source heat pumps deliver up to three times more heat energy than the electrical energy they consume. The model uses 2.8, near the top of that range.
- ENERGY STAR. *How the 1-100 ENERGY STAR Score Is Calculated*. https://www.energystar.gov/buildings/benchmark/understand-metrics/how-score-calculated
  - Used for the interactive page's explanation of the ENERGY STAR score: 50 is the median and 75 or higher is a top performer, compared with similar buildings nationwide.
- U.S. Department of Energy. *10 CFR § 430.32, Energy and water conservation standards and their compliance dates*. https://www.law.cornell.edu/cfr/text/10/430.32
  - Used for the interactive page's 80% furnace efficiency, the federal minimum AFUE for non-weatherized gas furnaces made before December 18, 2028.
- Chicago Metropolitan Agency for Planning. (2022). *Regional greenhouse gas emissions inventory: Updated with 2019 data*. https://cmap.illinois.gov/wp-content/uploads/Greenhouse_Gas_Emission_Inventory_2022.pdf
  - Used for the static page's citywide emissions by sector chart. The City of Chicago column of the report's "Regional greenhouse gas inventory" table (page 14, million metric tons CO2e) is saved in `data/cmap_2019_ghg_inventory.csv`. `data/chicago_emissions_by_sector_2019.csv` groups those rows into the pieces the chart shows:
    - Residential buildings, commercial and institutional buildings, on-road vehicles, and waste are copied directly from the table.
    - "Industry & other" is shown as its own sector, separate from buildings. It is the stationary energy total (18.72) minus residential (6.55) and commercial and institutional (10.45), which leaves 1.72 (mostly manufacturing, wastewater, and fugitive emissions).
    - "Other" transportation is the transportation total (7.76) minus on-road (5.11), which leaves 2.65 (aviation, rail, and off-road).
    - The six pieces add up to CMAP's citywide total of 27.49.
- City of Chicago. (2026). *Boundaries - Community Areas* [Data set]. Chicago Data Portal. https://data.cityofchicago.org/resource/igwz-8jzy
  - Used for the community area shapes and centers in the static page's bubble map. Saved in `data/chicago_community_areas.geojson`; `src/final_graphs.py` downloads it from the portal if the file is missing. Last updated by the city March 25, 2026.
- U.S. Environmental Protection Agency. (2026). *Greenhouse Gas Equivalencies Calculator: Calculations and References* (last updated August 4, 2026; accessed October 2026). https://www.epa.gov/energy/greenhouse-gases-equivalencies-calculator-calculations-and-references
  - Used for the static page's "equivalent cars driven for a year" comparison: 4.29 metric tons CO2e per gasoline-powered passenger vehicle per year (`TONS_CO2E_PER_CAR_YEAR` in `src/final_graphs.py`).

## How the interactive page uses the data

| Part of the page | Source | How it is used |
|---|---|---|
| Starting point for all emissions (2017) | 2017 GHG inventory | Total 31.0 MMT and its split into residential, commercial, industry, transportation and waste. The 62% goal (11.8 MMT) is measured from it |
| Electricity and gas emission factors | 2017 GHG inventory | Calculated as emissions divided by energy used: about 0.165 kg CO2e per kBtu for electricity and 0.053 for gas. They agree with the eGRID value in the inventory |
| Large buildings (energy by fuel, emissions, property type) | Benchmarking data, 2017 data year | Matches the inventory year. Reporting buildings only. Multifamily housing, dormitories, senior and residential care, and other lodging or residential are counted as residential (the City's report does not say how it classifies the last three). All other types count as commercial |
| Homes and small buildings | 2017 inventory minus benchmarked buildings | The remainder after subtracting the benchmarked buildings from the inventory's building emissions and fuel use. This is an estimate, and the page marks it as uncertain |
| Guessing game | Benchmarking data, 2023 | Total reported emissions of six types: multifamily housing, data centers, offices, hospitals, hotels and K-12 schools, saved in `www/data/building_types.json`. Covers only buildings that reported (over 50,000 square feet). Data centers are only 5 buildings |
| Building lookup | Benchmarking data, 2023 | Every reporting building with an emissions value (43 property types): emissions, emissions per square foot, floor area, year built, Chicago Energy Rating (0 to 4 stars) and ENERGY STAR score, saved in `www/data/buildings.json`. Buildings are compared by emissions per square foot, since total emissions mostly follow size. Buildings with no emissions value are left out |
| 2017 to 2023 dots | Benchmarking data, 2018 to 2023, and eGRID | The 2017 dot is the inventory. The 2018 to 2023 estimates apply the measured change in weather-normalized energy per square foot (879 buildings that reported every year: 532 residential, 347 commercial, measured separately) and EPA's eGRID emission rate for each year, compared with the City's 2017 value. By 2023 residential energy per square foot was 2.5% lower than in 2018 and commercial 8.1% lower, with a commercial dip in 2020 that weather normalization does not remove. The grid follows eGRID, not ComEd's own cleaner supply mix, to match the City's 2017 baseline |
| "Current trend" preset | Benchmarking data and eGRID, 2018 to 2023 | Weather-normalized energy per square foot fell 4.6% (about 0.9% a year), the gas share of energy did not fall (so no electrification), and the grid emission rate fell 26% from 2017 to 2023 (1,243.5 to 916.1 lb CO2e/MWh), about 4.9% a year. Carried from 2023 to 2040 at the same yearly percentage, that is about 15% less energy and 58% less grid emissions than in 2023. Measured in `calculate_current_trend` in `src/build_baseline.py` |
| Efficiency slider's 30% limit | 2018 benchmarking report, pages 6 and 13 | The report found 0.5 to 2% a year less weather-normalized energy per square foot for buildings reporting in consecutive years. 2% a year for 17 years (2023 to 2040) is about 29%, rounded to 30%. The measured pace carried forward is about 15%. Deep retrofits could save more, so this is a cautious limit |

### Assumptions

- **Heat pump efficiency:** a heat pump delivers about 2.8 units of heat per unit of electricity. ENERGY STAR says up to three, so 2.8 is near the top of the range and may be generous for Chicago winters.
- **Furnace efficiency:** a gas furnace is 80% efficient, the federal minimum today (10 CFR § 430.32). Furnaces made from December 18, 2028 must be 95%.
- **Grid cleaning to 2040:** the "Current trend" preset extends the 2017 to 2023 yearly fall in the eGRID rate to 2040. This is an extrapolation, not a forecast.
- **Industry, transportation and waste:** they have no yearly data, so they stay at 2017 levels for 2018 to 2023 and are cut in a straight line to 2040 by their sliders.

## How feedback was incorporated

The draft charts and peer feedback are in `milestones/`.

### Static page

| Current figure | Draft chart | What changed |
|---|---|---|
| Figure 1, emissions by sector | New (no draft) | Added for context |
| Figure 2, bubble map | 1. Building dot map; 2.2 Choropleth; 7. Rating stacked bar | Dot map replaced by a bubble map by community area to reduce clutter, notable areas labeled, emissions removed from the chart |
| Figure 3, same-building trend | 9. Same-building trend | Each building compared with its own 2018 level, plain line names instead of "Site EUI" and "GHG intensity", plain y-axis title, labeled line ends, dashed line showing emissions if the grid had stayed at its 2018 level, terms box defining the emission factor |
| Figure 4, fuel mix | 8. Fuel mix | Stacked bars by building category replaced by two donuts for all buildings, one for energy and one for emissions, small fuels grouped and labeled as "Other fuels", unused fuels left out of the legend |
| Figure 5, emissions by type | 4. Emissions by type | Top 15 property types shown, largest two highlighted, bars labeled, long names shortened, second axis converting tons to equivalent cars per year, average emissions per building added beside the totals |
| Figure 6, emissions per square foot | 5. Box plot by type | Six building categories replaced by ten property types to reduce clutter, sorted by median, building counts in the labels, labeled dashed line at the median of all buildings, outliers removed, caption explaining the box, median line and whiskers |
| Figure 7, cumulative curve | 10. Pareto curve | Three marked points (top 1%, 5% and 10%) labeled with building counts and shares of emissions, percent signs on the axes, title rewritten to describe the chart |
| Figure 8, top emitters and poorly rated buildings | 11. Priority buildings | Kept as a scatter with plain labels, one dot size for highlighted buildings, a labeled dashed line where top emitters begin, the largest buildings in both groups named, log axes kept on purpose with a subtitle explaining them, poorly rated limited to 1 star because 0 stars mark missing reports |
| Figure 9, reduction potential | New (no draft) | Added as a closing view of where the reducible emissions are |
| Removed | 2.1 Choropleth; 3. GHG choropleth; 6. Building age scatter | Removed |
