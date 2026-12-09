# Financial Dashboard for Higher Education Institutions

A web dashboard for financial planning and forecasting in a higher education institution.

**5th Semester Mini Project (BCI586)** · Department of CSE (Artificial Intelligence & Machine Learning) · JSS Academy of Technical Education, Bengaluru

## Team
| Name | USN |
|---|---|
| Advaith R | 1JS24CI007 |
| Dhruva | 1JS24CI025 |
| Lishala | 1JS24CI040 |
| Rakesh | 1JS24CI030 |

**Guide:** Abhilash CB (Professor)

## Problem
Audited reports arrive as separate yearly files with different layouts, so managers cannot easily compare years, spot unusual items, or estimate next year's income and expenses. This project turns the accounts into one simple dashboard.

## Features
- **Overview:** income, expense, surplus, fee dependence and salary load, with year-wise charts and a health check
- **Explore Data:** any income or expense item across the years
- **Audit Analytics:** flags unusual year-on-year changes and checks that the accounts add up
- **AI Forecast:** trend model with a 95% confidence range for the next 2 to 5 years
- **What-if Simulator:** fee, salary and cost scenarios, plus one-time shocks such as a campus closure
- **Assets & Depreciation** and **Advances:** from the balance sheet schedules
- **Monthly Upload:** cleans a monthly CSV (fixes formats, matches item names, removes duplicates) and adds it to the forecasts

## Tech stack
React, Vite, Recharts. Data cleaning, the forecast model, the simulator and the audit checks run in the browser. Hosted on Vercel.

## Data
Anonymised audited statements of one institution, FY2020-21 to FY2024-25, stored in `src/data.json`.

## Run locally
Requires Node.js 18 or newer.
```
npm install
npm run dev
```
Open http://localhost:5173

## Production build
```
npm run build
npm run preview
```

## Project structure
```
src/engine.js      cleaning, KPIs, forecast, simulator, audit
src/Dashboard.jsx  Overview, Forecast, Simulator, Audit, Monthly Trend
src/Analysis.jsx   Explore Data, Assets, Advances
src/Data.jsx       monthly upload and reset
src/data.json      yearly data
public/            sample and template CSV files
```

## Notes
- Monthly uploads are saved only in the visitor's own browser.
- With five yearly records the forecast ranges are wide. Monthly data improves them over time.
