# Chicago's Buildings and 2040 Emissions Goals

Christine Tsai


## Goal

My current goal is aligned with my original proposal. The page is intended to 
guide the reader through a narrative of understanding different building types
total emissions and how different levers affect emissions reductions over time.

The first interactive has the user guess how much each of six building types
emitted in 2023 then the real numbers are revealed. The second interactive is a
simulation that allows users to play around with different levers to project
the City's ability to reach its 2040 emissions goal, including preset buttons
with default settings.

## Data Challenges

{Are there data challenges you are facing? Are you currently depending on mock data?}

All data comes from the City's inventory, the Chicago Energy Benchmarking data,
and EPA, but several parts are estimates extrapolated from the data.

The main data challenges:

- The benchmarking data only covers buildings over 50,000 square feet. The emissions from homes and smaller buildings is estimated from the remainder of emissions in the 2017 GHG report. Large buildings that don't report also end up in the small building remainder.
- I'm not sure how the City classifies buildings like dormitories, senior care facilities, etc.. In my interactive calculations, I count them as residential and aggregate them with multifamily housing + other residential types.
- I haven't been able to find annual data for industry, transportation, or waste emissions after 2017. I keep these values flat in my simulation.

## Walk Through

[Walkthrough link](interactive-recording.mov)


## Questions

1. I currently have a fair number of footnotes in the Notes/Sources section. Is there a better/cleaner way to add this information to give context to the estimates and calculations used to generate the simulation?
