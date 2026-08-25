# Voyx Mumbai Airport (BOM) Sales & Leaderboard Dashboard

High-fidelity analytics dashboard replicating `voyx.in/mumbai_airport` integrated with Supabase.

## Features
- **Supabase Live Connection**: Connected to Supabase project `hquhloaosevlrcmnqvmo` using the provided anon API key.
- **Top 4 Stat Cards**:
  - `TODAY PERFORMANCE`: 21 Orders, ₹16.76K Revenue (dark card theme)
  - `JUNE MTD`: 1,024 Orders, ₹907.51K Revenue
  - `PREV MONTH (SAME DAY)`: 921 Orders, ₹777.31K Revenue
  - `PREV MONTH`: 964 Orders, ₹818.90K Revenue
- **Daily Leaderboard**: Dynamic sales representative performance table (Faizan, Talha, Nidhi, Bhageshri, Sanika, Prabhat, Farooq) with target progress bars and rank trackers.
- **Top Destinations**: Destination volume distribution (Singapore, Malaysia, Vietnam, Thailand, Indonesia, Vietnamobile, Japan, UK).
- **Interactive Daily & Monthly Trend Charts**: Powered by Chart.js.
- **Wallet Summary & Commission Modal**: Breakdown of collections and 5% commission calculation.
- **CSV Data Exporter**: Instant report generation and download.
- **Date Picker**: Historical comparison across any date or month.

## How to Run

### Option 1: Open in Browser
Double click `index.html` or open `C:\Users\acer\.gemini\antigravity\scratch\voyx-dashboard\index.html` in Chrome, Edge, or any modern web browser.

### Option 2: Run with PowerShell Server
Run the included `server.ps1` script:
```powershell
powershell -ExecutionPolicy Bypass -File .\server.ps1
```
The dashboard will launch at `http://localhost:8080/`.
