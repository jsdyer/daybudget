# Day Budget

[Build a day](https://coolcode.ca/daybudget/) · [TV and video by age](https://coolcode.ca/daybudget/#age=5&activity=23&chart=24) · [Ages 35–44](https://coolcode.ca/daybudget/#age=5&activity=5) · [Ages 65+](https://coolcode.ca/daybudget/#age=8&activity=5)

By Jeffrey Dyer

<!-- coolcode:guide -->
Trade half an hour of TV for a walk on the example workday. Five such swaps would shift 2h 30m a week. Undo the swap and switch paid work from Everyone to People who did it. Canada’s average rises from 3h 30m to 7h 48m when you leave out zero-time days. Explore by age charts all 26 activities.
<!-- /coolcode:guide -->

Start from an invented example or blank day. Pick any slice or activity, drag the dial or slider, enter hours and minutes or use the 15-minute buttons. The slider arrow keys change one minute at a time. If your day is short or long, the adjustment button assigns or removes the difference for that activity when possible. Other times stay put.

Use Change to try another pair of categories, a whole number of minutes and one to seven days per week. The preview shows both times after a single swap, with stripes for the minutes moving. The weekly amount assumes you repeat the swap on that many days. It never edits additional days. Undo restores the previous day and selection, including after switching examples. A completed day unlocks a link to its largest absolute difference from a published daily average. Ties use category order. Each comparison is descriptive, even when only participants are selected. The ring groups minutes by activity. It does not show start times. Empty space means unallocated time. Over 24 hours the ring scales to the full plan and displays the excess.

Explore by age compares six non-overlapping bands for any of the 26 activities, including subcategories. For example, watching TV or videos averaged 1h per day among Canadians aged 35–44 and 3h for ages 65+, including zero-time days. Select a bar to see its row number and vector. The chart shares the two comparison groups, place, age and gender controls with Compare days. Its activity can differ from the editable category. Copy age chart link adds the survey activity ID to the link.

The survey is bundled with the app. Minutes remain in memory until you reload the tab. The share link contains only the starting example, survey group, activity and comparison mode. The group download is generated locally and excludes your plan. The standard CoolCode page counter receives the tool ID. Opening a source link visits Statistics Canada.

## Data and method

Adapted from Statistics Canada, [2022 Time Use Survey, table 45-10-0104-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=4510010401), released June 5, 2024 and checked December 24, 2026. [Original table CSV and metadata](https://www150.statcan.gc.ca/n1/tbl/csv/45100104-eng.zip) · [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence). This independent tool has no official endorsement.

- The national estimate covers people aged 15+ living in the provinces, excluding people living in institutions. Atlantic and Prairies are regional aggregates. Men+ and Women+ each include some non-binary respondents to protect confidentiality. Use one age band at a time because the table includes overlapping age groups.
- Everyone covers the selected population, including zero-time days. People who did it averages only participants in each activity on their reference day. Their composition changes by activity. Participation is the percentage who did the activity. Daily averages cover a seven-day week. These are descriptive comparisons, with 95% intervals supplied by the publisher.
- The clock has 13 top-level categories. The metadata identifies 13 more activities already counted in those groups. We display them inside the relevant activity only. Roundoff and omissions can make subtotals differ. Published hours rounded to one decimal place are converted to approximate minutes by multiplying by 60. There is no adjustment to force the survey totals to 24 hours.
- E means use caution. F is too unreliable to publish. 0s means a nonzero figure rounded to zero. Both F and 0s retain their original blank numeric fields and separate flags. They are excluded from difference calculations.
- The archive contains 56,160 records. For each of 144 place, age and gender combinations, the snapshot keeps all 26 activities and statistics 1–6 and 13–15. We omit percentages of a day and their bounds. The three records for each activity are population mean, participant mean and participation rate. Each holds the estimate row number, vector, value, status, lower bound, lower status, upper bound and upper status. Group CSV exports include the original activity labels, parent, both kinds of time in hours, participation in percent, all flags and confidence intervals.
- In the original CSV, count the header as row 1. For ages 35–44, Canada, all genders, population means for paid and unpaid work are 5.0 and 3.9 hours on rows 1622 and 3782 (v1592187445 and v1592189605). For ages 65+ they are 0.6 and 3.5 hours on rows 1757 and 3917 (v1592187580 and v1592189740). Match by vector and year if the source order changes.

## Expand or customize

1. Edit [web/config.json](web/config.json). Each category lists the Statistics Canada activity ID, short name, colour and editor hint. Add another example to presets with a unique URL key, a display name and one integer minute count per category in the listed order. For a complete day use 1,440 minutes in total. Set defaultActivity to a top-level ID. Set trade.from and trade.to to different top-level IDs, trade.minutes to 1–1440 and trade.days to 1–7. In ageChart, set activity to any published ID and bands to an ordered set of non-overlapping age IDs. The place, age and gender lists come directly from the source.
2. Download the ZIP from edition.zip to a temporary file. Run the following from the repository root. The converter validates the uncompressed SHA-256 pins, labels, hierarchy, units, coverage and flags before replacing the checked snapshot. Builds use the checked snapshot offline. There is no scheduled data job.

```sh
curl -fL https://www150.statcan.gc.ca/n1/tbl/csv/45100104-eng.zip -o /tmp/45100104-eng.zip
python3 scripts/refresh.py /tmp/45100104-eng.zip
git diff --stat web/data/
```

3. For a changed source, review the release page, geography, hierarchy, statistics, flags, units, vectors and worked examples first. Check the files individually with `unzip -p /tmp/45100104-eng.zip 45100104.csv | sha256sum` and repeat for 45100104_MetaData.csv. Change the reviewed pins and capture date in config.json. Keep older years under web/data/ and earlier same-year snapshots in Git. Update source links, metadata, date labels, cards, tests, tool.json and this guide as needed. Rerun the converter and review differences. A failed conversion leaves the previous data file in place.
4. Use Python 3.12+ and Node 24+. Playwright is needed only for the browser test.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

5. Check keyboard and touch edits, group links, CSV, phone, desktop and print. Keep navigation as the final build pass. Enable GitHub Pages via Actions and commit the reviewed files excluding dist. Verify both identities with `git log --format='%h %ae %ce' origin/main..HEAD`. Run `git push origin main`. The workflow tests, builds and publishes main. Verify the live page and follow the [CoolCode lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) for guide, registry, catalogue, operations and deployment checks.
