/**
 * Application Logic & Controllers for Voyx Dashboard
 */

let dailyChart = null;
let monthlyChart = null;
let currentMetrics = null;
let currentMode = 'all_time';

// Format currency in Indian format (₹2.14M, ₹818.58K, etc.)
function formatCurrencyK(amount) {
    if (amount === undefined || amount === null || isNaN(amount)) return '₹0';
    if (amount >= 1000000) {
        return `₹${(amount / 1000000).toFixed(2)}M`;
    }
    if (amount >= 1000) {
        return `₹${(amount / 1000).toFixed(2).replace(/\.00$/, '')}K`;
    }
    return `₹${Math.round(amount)}`;
}

function formatCurrencyFull(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(amount);
}

function formatDateDisplay(dateStr) {
    const d = new Date(dateStr);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

// Switch between All-Time (₹2.14M) and Benchmark / Date views
async function switchMode(mode) {
    currentMode = mode;

    const btnAllTime = document.getElementById('btnModeAllTime');
    const btnBenchmark = document.getElementById('btnModeBenchmark');

    if (mode === 'all_time') {
        btnAllTime.className = 'px-3 py-1 rounded-full text-white bg-[#F95A19] shadow-xs transition';
        btnBenchmark.className = 'px-3 py-1 rounded-full text-slate-600 hover:text-slate-900 transition';
        await loadDashboard('all_time', '2026-05-31');
    } else if (mode === 'june_benchmark') {
        btnBenchmark.className = 'px-3 py-1 rounded-full text-white bg-[#F95A19] shadow-xs transition';
        btnAllTime.className = 'px-3 py-1 rounded-full text-slate-600 hover:text-slate-900 transition';
        await loadDashboard('june_benchmark', '2026-06-30');
    }
}

// Render Top 4 Stat Cards
function renderStatCards(metrics) {
    document.getElementById('statTodayOrders').innerText = metrics.today.orders.toLocaleString();
    document.getElementById('statTodayRevenue').innerText = formatCurrencyK(metrics.today.revenue);

    document.getElementById('labelMtdMonth').innerText = metrics.periodLabel || 'ALL-TIME TOTAL';
    document.getElementById('statMtdOrders').innerText = metrics.mtd.orders.toLocaleString();
    document.getElementById('statMtdRevenue').innerText = formatCurrencyK(metrics.mtd.revenue);

    if (metrics.mode === 'all_time') {
        document.getElementById('labelTodayCard').innerText = 'TODAY (LATEST IN DB)';
        document.getElementById('labelPrevSameDayCard').innerText = 'MAY 2026';
        document.getElementById('labelPrevMonthCard').innerText = 'APRIL 2026';
    } else {
        document.getElementById('labelTodayCard').innerText = 'TODAY PERFORMANCE';
        document.getElementById('labelPrevSameDayCard').innerText = 'PREV MONTH (SAME DAY)';
        document.getElementById('labelPrevMonthCard').innerText = 'PREV MONTH';
    }

    document.getElementById('statPrevSameDayOrders').innerText = metrics.prevMonthSameDay.orders.toLocaleString();
    document.getElementById('statPrevSameDayRevenue').innerText = formatCurrencyK(metrics.prevMonthSameDay.revenue);

    document.getElementById('statPrevMonthOrders').innerText = metrics.prevMonth.orders.toLocaleString();
    document.getElementById('statPrevMonthRevenue').innerText = formatCurrencyK(metrics.prevMonth.revenue);
}

// Render Leaderboard Table
function renderLeaderboard(leaderboard) {
    const tbody = document.getElementById('leaderboardTableBody');
    tbody.innerHTML = '';

    document.getElementById('leaderboardCountBadge').innerText = `${leaderboard.length} Active Reps`;

    leaderboard.forEach((rep, index) => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-slate-50/80 transition border-b border-slate-50';

        const rank = rep.rank || (index + 1);
        const dayRevK = rep.dayRevenue > 0 ? `₹${(rep.dayRevenue / 1000).toFixed(1)}K` : '';
        const targetVal = rep.target || (currentMode === 'all_time' ? 500 : 200);
        const targetPercent = rep.targetPercent || Math.round((rep.mtdOrders / targetVal) * 100);
        const progressWidth = Math.min(targetPercent, 100);

        tr.innerHTML = `
            <td class="py-3 px-3 text-slate-400 font-bold">${rank}</td>
            <td class="py-3 px-3 font-semibold text-slate-800">${rep.name}</td>
            <td class="py-3 px-3 text-center">
                <div class="font-bold text-slate-700">${rep.dayOrders}</div>
                ${dayRevK ? `<div class="text-[10px] text-slate-400 font-medium">${dayRevK}</div>` : ''}
            </td>
            <td class="py-3 px-3 text-center font-bold text-[#F95A19]">${rep.mtdOrders.toLocaleString()}</td>
            <td class="py-3 px-3 text-center font-semibold text-slate-700">${formatCurrencyK(rep.mtdRevenue)}</td>
            <td class="py-3 px-3 text-center font-semibold text-slate-600">₹${rep.arpu}</td>
            <td class="py-3 px-3 text-center">
                <div class="target-container mx-auto">
                    <div class="target-info">
                        <span class="target-pct">${targetPercent}%</span>
                        <span class="target-val">${targetVal}</span>
                    </div>
                    <div class="target-track">
                        <div class="target-fill" style="width: ${progressWidth}%"></div>
                    </div>
                </div>
            </td>
            <td class="py-3 px-3 text-center font-bold text-slate-500">${rep.pvMonthOrders}</td>
        `;
        tbody.appendChild(tr);
    });
}

// Render Top Destinations
function renderTopDestinations(destinations) {
    const container = document.getElementById('topDestinationsList');
    container.innerHTML = '';

    destinations.forEach(item => {
        const div = document.createElement('div');
        div.className = 'destination-item';
        div.innerHTML = `
            <span class="truncate max-w-[220px]" title="${item.name}">${item.name}</span>
            <span class="dest-pill">${item.count.toLocaleString()}</span>
        `;
        container.appendChild(div);
    });
}

// Render Daily Summary Chart
function renderDailyChart(dailyData) {
    const ctx = document.getElementById('dailySummaryChart').getContext('2d');
    
    if (dailyChart) {
        dailyChart.destroy();
    }

    const labels = dailyData.map(d => d.label);
    const dataPoints = dailyData.map(d => d.orders);
    const maxVal = Math.max(...dataPoints, 50);

    dailyChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Daily Orders',
                data: dataPoints,
                borderColor: '#F95A19',
                backgroundColor: 'rgba(249, 90, 25, 0.05)',
                borderWidth: 2,
                pointBackgroundColor: '#F95A19',
                pointBorderColor: '#FFFFFF',
                pointBorderWidth: 1.5,
                pointRadius: 3.5,
                pointHoverRadius: 6,
                tension: 0.15,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#151821',
                    titleFont: { size: 11, weight: 'bold' },
                    bodyFont: { size: 11 },
                    padding: 8,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            const idx = context.dataIndex;
                            const d = dailyData[idx];
                            return [
                                ` Orders: ${d.orders}`,
                                ` Revenue: ${formatCurrencyK(d.revenue)}`
                            ];
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        color: '#94A3B8',
                        font: { size: 9, weight: '600' },
                        maxRotation: 45,
                        minRotation: 45
                    }
                },
                y: {
                    beginAtZero: true,
                    max: Math.ceil((maxVal + 10) / 10) * 10,
                    grid: {
                        color: '#F1F5F9'
                    },
                    ticks: {
                        color: '#94A3B8',
                        font: { size: 10 }
                    }
                }
            }
        }
    });
}

// Render Monthly Summary Chart
function renderMonthlyChart(monthlyData) {
    const ctx = document.getElementById('monthlySummaryChart').getContext('2d');

    if (monthlyChart) {
        monthlyChart.destroy();
    }

    const labels = monthlyData.map(m => m.label);
    const dataPoints = monthlyData.map(m => m.orders);
    const maxVal = Math.max(...dataPoints, 1000);

    monthlyChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Monthly Orders',
                data: dataPoints,
                borderColor: '#F95A19',
                backgroundColor: 'rgba(249, 90, 25, 0.05)',
                borderWidth: 2.2,
                pointBackgroundColor: '#F95A19',
                pointBorderColor: '#FFFFFF',
                pointBorderWidth: 2,
                pointRadius: 4.5,
                pointHoverRadius: 6.5,
                tension: 0.35,
                fill: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#151821',
                    titleFont: { size: 11, weight: 'bold' },
                    bodyFont: { size: 11 },
                    padding: 8,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            const idx = context.dataIndex;
                            const m = monthlyData[idx];
                            return [
                                ` Monthly Orders: ${m.orders.toLocaleString()}`,
                                ` Monthly Revenue: ${formatCurrencyK(m.revenue)}`
                            ];
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        color: '#94A3B8',
                        font: { size: 10, weight: '600' }
                    }
                },
                y: {
                    beginAtZero: true,
                    max: Math.ceil((maxVal + 200) / 200) * 200,
                    grid: {
                        color: '#F1F5F9'
                    },
                    ticks: {
                        color: '#94A3B8',
                        font: { size: 10 }
                    }
                }
            }
        }
    });
}

// Render Wallet Summary Modal Content
function renderWalletSummary(metrics) {
    document.getElementById('walletTotalCollected').innerText = formatCurrencyFull(metrics.mtd.revenue);
    document.getElementById('walletTotalOrders').innerText = metrics.mtd.orders.toLocaleString();
    document.getElementById('walletActiveReps').innerText = metrics.leaderboard.length.toString();

    const tbody = document.getElementById('walletTableBody');
    tbody.innerHTML = '';

    metrics.leaderboard.forEach(rep => {
        const estCommission = Math.round(rep.mtdRevenue * 0.05); // 5% commission rate
        const tr = document.createElement('tr');
        tr.className = 'border-b border-slate-50 hover:bg-slate-50/50';
        tr.innerHTML = `
            <td class="py-3 px-3 font-semibold text-slate-800">${rep.name}</td>
            <td class="py-3 px-3 text-center font-bold text-slate-700">${rep.mtdOrders.toLocaleString()}</td>
            <td class="py-3 px-3 text-center font-semibold text-slate-700">${formatCurrencyFull(rep.mtdRevenue)}</td>
            <td class="py-3 px-3 text-center font-bold text-emerald-600">${formatCurrencyFull(estCommission)}</td>
            <td class="py-3 px-3 text-right">
                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">Active</span>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Export CSV Functionality
function exportToCSV(metrics) {
    const headers = ["Rank", "Sales Representative", "Day Orders", "Day Revenue", "Orders", "Revenue", "ARPU", "Target %", "Target", "Prev Month Orders"];
    const rows = metrics.leaderboard.map((r, idx) => [
        r.rank || (idx + 1),
        `"${r.name}"`,
        r.dayOrders,
        r.dayRevenue,
        r.mtdOrders,
        r.mtdRevenue,
        r.arpu,
        `${r.targetPercent}%`,
        r.target || 200,
        r.pvMonthOrders
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
        + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Voyx_MumbaiAirport_Report_${metrics.selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Initialize and load dashboard
async function loadDashboard(mode = 'all_time', selectedDate = '2026-05-31') {
    document.getElementById('selectedDateLabel').innerText = formatDateDisplay(selectedDate);
    
    currentMetrics = await voyxDataService.getDashboardMetrics(mode, selectedDate);

    renderStatCards(currentMetrics);
    renderLeaderboard(currentMetrics.leaderboard);
    renderTopDestinations(currentMetrics.topDestinations);
    renderDailyChart(currentMetrics.dailySummary);
    renderMonthlyChart(currentMetrics.monthlySummary);
    renderWalletSummary(currentMetrics);

    // Refresh icons
    if (window.lucide) {
        lucide.createIcons();
    }
}

// Setup Event Listeners
document.addEventListener('DOMContentLoaded', async () => {
    // Initial load with All-Time full database data (~₹2.14M)
    await loadDashboard('all_time', '2026-05-31');

    // Date Picker Input
    const dateInput = document.getElementById('datePickerInput');
    dateInput.addEventListener('change', (e) => {
        if (e.target.value) {
            loadDashboard('custom_date', e.target.value);
        }
    });

    // CSV Download
    document.getElementById('btnDownloadCSV').addEventListener('click', () => {
        if (currentMetrics) {
            exportToCSV(currentMetrics);
        }
    });

    // Wallet Summary Modal Toggle
    const walletModal = document.getElementById('walletModal');
    document.getElementById('tabWallet').addEventListener('click', () => {
        walletModal.classList.remove('hidden');
    });

    document.getElementById('btnCloseWalletModal').addEventListener('click', () => {
        walletModal.classList.add('hidden');
    });

    document.getElementById('btnCloseWalletModalFooter').addEventListener('click', () => {
        walletModal.classList.add('hidden');
    });

    walletModal.addEventListener('click', (e) => {
        if (e.target === walletModal) {
            walletModal.classList.add('hidden');
        }
    });
});
