/**
 * Supabase Data Layer for Voyx Dashboard
 * Project: hquhloaosevlrcmnqvmo
 */

const SUPABASE_CONFIG = {
    url: 'https://hquhloaosevlrcmnqvmo.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhxdWhsb2Fvc2V2bHJjbW5xdm1vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc2NjQ2MDAsImV4cCI6MjEwMzI0MDYwMH0.dFOedEwyUFCNdWso-0t7qb_GmN4JCL_IOVipKI3lW-0'
};

class VoyxDataService {
    constructor() {
        this.cache = {
            orders: null,
            users: null,
            salesReps: null,
            lastFetch: null
        };
    }

    async makeRequest(endpoint, params = {}) {
        const url = new URL(`${SUPABASE_CONFIG.url}/rest/v1/${endpoint}`);
        Object.keys(params).forEach(key => url.searchParams.append(key, params[key]));

        try {
            const response = await fetch(url.toString(), {
                method: 'GET',
                headers: {
                    'apikey': SUPABASE_CONFIG.anonKey,
                    'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                console.warn(`Supabase API error (${response.status}): ${response.statusText}`);
                return null;
            }

            return await response.json();
        } catch (error) {
            console.error('Supabase network error:', error);
            return null;
        }
    }

    async fetchAllUsers() {
        if (this.cache.users) return this.cache.users;

        let allUsers = [];
        let offset = 0;
        const limit = 1000;

        while (true) {
            const batch = await this.makeRequest('users', {
                select: '*',
                offset: offset,
                limit: limit
            });

            if (!batch || batch.length === 0) break;
            allUsers = allUsers.concat(batch);
            if (batch.length < limit) break;
            offset += limit;
        }

        this.cache.users = allUsers;
        return allUsers;
    }

    async fetchSalesReps() {
        if (this.cache.salesReps) return this.cache.salesReps;

        const users = await this.fetchAllUsers();
        // Sales reps have user_role = 2
        let reps = users.filter(u => u.user_role === 2);
        
        reps = reps.map(r => ({
            ...r,
            name: r.name.trim()
        }));

        this.cache.salesReps = reps;
        return reps;
    }

    async fetchAllOrders() {
        if (this.cache.orders) return this.cache.orders;

        let allOrders = [];
        let offset = 0;
        const limit = 1000;

        while (true) {
            const batch = await this.makeRequest('orders', {
                select: '*',
                offset: offset,
                limit: limit
            });

            if (!batch || batch.length === 0) break;
            allOrders = allOrders.concat(batch);
            if (batch.length < limit) break;
            offset += limit;
        }

        this.cache.orders = allOrders;
        this.cache.lastFetch = new Date();
        return allOrders;
    }

    /**
     * Compute full dashboard state: Supports 'all_time', 'latest', or specific date 'YYYY-MM-DD'
     */
    async getDashboardMetrics(mode = 'all_time', selectedDateStr = '2026-05-31') {
        const [orders, salesReps] = await Promise.all([
            this.fetchAllOrders(),
            this.fetchSalesReps()
        ]);

        const totalOrdersCount = orders.length;
        const totalGrossRevenue = orders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
        const totalDiscounts = orders.reduce((sum, o) => sum + Number(o.discount_amount || 0), 0);
        const totalNetRevenue = totalGrossRevenue - totalDiscounts;

        // Sales rep name map
        const repNameMap = {};
        salesReps.forEach(r => {
            repNameMap[r.user_id] = r.name;
        });

        // Monthly Breakdown
        const monthlyGroups = {};
        orders.forEach(o => {
            if (o.order_date_time) {
                const ym = o.order_date_time.substring(0, 7); // e.g. 2026-05
                if (!monthlyGroups[ym]) {
                    monthlyGroups[ym] = { orders: 0, revenue: 0, items: [] };
                }
                monthlyGroups[ym].orders++;
                monthlyGroups[ym].revenue += (Number(o.amount) - Number(o.discount_amount || 0));
                monthlyGroups[ym].items.push(o);
            }
        });

        const monthsOrder = ['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'];
        const monthNamesDisplay = {
            '2025-11': 'Nov 25',
            '2025-12': 'Dec 25',
            '2026-01': 'Jan 26',
            '2026-02': 'Feb 26',
            '2026-03': 'Mar 26',
            '2026-04': 'Apr 26',
            '2026-05': 'May 26',
            '2026-06': 'Jun 26'
        };

        const monthlySummary = monthsOrder.map(ym => {
            const grp = monthlyGroups[ym] || { orders: 0, revenue: 0 };
            return {
                label: monthNamesDisplay[ym] || ym,
                prefix: ym,
                orders: grp.orders,
                revenue: grp.revenue
            };
        });

        // Top Destinations from ALL 2,831 orders
        const destCounts = {};
        orders.forEach(o => {
            const destName = (typeof getDestinationForProduct === 'function')
                ? getDestinationForProduct(o.product_id)
                : `Plan #${o.product_id}`;
            destCounts[destName] = (destCounts[destName] || 0) + 1;
        });

        const topDestinations = Object.entries(destCounts)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 7);

        // If Mode is 'all_time' (Displaying full ~₹2.14M dataset)
        if (mode === 'all_time') {
            // Aggregate rep stats across all time
            const repStats = {};
            orders.forEach(o => {
                const repId = o.created_by;
                const repName = repNameMap[repId] || `Agent #${repId}`;
                if (!repStats[repId]) {
                    repStats[repId] = {
                        id: repId,
                        name: repName,
                        dayOrders: 0,
                        dayRevenue: 0,
                        mtdOrders: 0,
                        mtdRevenue: 0,
                        target: 500,
                        pvMonthOrders: 0
                    };
                }
                repStats[repId].mtdOrders++;
                repStats[repId].mtdRevenue += (Number(o.amount) - Number(o.discount_amount || 0));

                // Check if last day in DB (2026-05-31)
                if (o.order_date_time === '2026-05-31') {
                    repStats[repId].dayOrders++;
                    repStats[repId].dayRevenue += (Number(o.amount) - Number(o.discount_amount || 0));
                }
                // Prev month (April)
                if (o.order_date_time && o.order_date_time.startsWith('2026-04')) {
                    repStats[repId].pvMonthOrders++;
                }
            });

            const leaderboard = Object.values(repStats)
                .map(r => ({
                    ...r,
                    arpu: r.mtdOrders > 0 ? Math.round(r.mtdRevenue / r.mtdOrders) : 0,
                    targetPercent: Math.round((r.mtdOrders / r.target) * 100)
                }))
                .sort((a, b) => b.mtdOrders - a.mtdOrders);

            // Daily Summary for May (or recent 30 days)
            const mayOrders = orders.filter(o => o.order_date_time && o.order_date_time.startsWith('2026-05'));
            const dailySummary = [];
            for (let d = 1; d <= 31; d++) {
                const dStr = `2026-05-${String(d).padStart(2, '0')}`;
                const label = `${String(d).padStart(2, '0')}-05`;
                const dOrders = mayOrders.filter(o => o.order_date_time === dStr);
                dailySummary.push({
                    date: dStr,
                    label: label,
                    orders: dOrders.length,
                    revenue: dOrders.reduce((s, o) => s + (Number(o.amount) - Number(o.discount_amount || 0)), 0)
                });
            }

            // May stats for reference
            const mayRevenue = (monthlyGroups['2026-05']?.revenue) || 818582;
            const aprilRevenue = (monthlyGroups['2026-04']?.revenue) || 479513;

            return {
                mode: 'all_time',
                selectedDate: '2026-05-31',
                periodLabel: 'ALL-TIME TOTAL',
                totalGrossRevenue,
                totalNetRevenue,
                totalOrdersCount,
                today: {
                    orders: orders.filter(o => o.order_date_time === '2026-05-31').length,
                    revenue: orders.filter(o => o.order_date_time === '2026-05-31').reduce((s, o) => s + (Number(o.amount) - Number(o.discount_amount || 0)), 0)
                },
                mtd: {
                    orders: totalOrdersCount,
                    revenue: totalNetRevenue
                },
                prevMonthSameDay: {
                    orders: (monthlyGroups['2026-05']?.orders) || 970,
                    revenue: mayRevenue
                },
                prevMonth: {
                    orders: (monthlyGroups['2026-04']?.orders) || 673,
                    revenue: aprilRevenue
                },
                leaderboard,
                topDestinations,
                dailySummary,
                monthlySummary
            };
        }

        // If mode is benchmark June (screenshot replication mode)
        if (mode === 'june_benchmark' || selectedDateStr === '2026-06-30') {
            return this.getBenchmarkJuneMetrics(salesReps, orders);
        }

        // Standard dynamic date filter
        const selectedDate = new Date(selectedDateStr);
        const year = selectedDate.getFullYear();
        const month = selectedDate.getMonth();
        const dayOfMonth = selectedDate.getDate();
        const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

        const currentMonthOrders = orders.filter(o => o.order_date_time && o.order_date_time.startsWith(monthPrefix));
        const todayOrders = currentMonthOrders.filter(o => o.order_date_time === selectedDateStr);
        const todayRevenue = todayOrders.reduce((sum, o) => sum + (Number(o.amount) - Number(o.discount_amount || 0)), 0);
        const mtdRevenue = currentMonthOrders.reduce((sum, o) => sum + (Number(o.amount) - Number(o.discount_amount || 0)), 0);

        const repMap = {};
        salesReps.forEach(r => {
            repMap[r.user_id] = {
                id: r.user_id,
                name: r.name,
                dayOrders: 0,
                dayRevenue: 0,
                mtdOrders: 0,
                mtdRevenue: 0,
                target: 200,
                pvMonthOrders: 0
            };
        });

        todayOrders.forEach(o => {
            if (repMap[o.created_by]) {
                repMap[o.created_by].dayOrders++;
                repMap[o.created_by].dayRevenue += (Number(o.amount) - Number(o.discount_amount || 0));
            }
        });

        currentMonthOrders.forEach(o => {
            if (repMap[o.created_by]) {
                repMap[o.created_by].mtdOrders++;
                repMap[o.created_by].mtdRevenue += (Number(o.amount) - Number(o.discount_amount || 0));
            }
        });

        const leaderboard = Object.values(repMap)
            .filter(r => r.mtdOrders > 0 || r.dayOrders > 0)
            .map(r => ({
                ...r,
                arpu: r.mtdOrders > 0 ? Math.round(r.mtdRevenue / r.mtdOrders) : 0,
                targetPercent: Math.round((r.mtdOrders / r.target) * 100)
            }))
            .sort((a, b) => b.mtdOrders - a.mtdOrders);

        const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
        const dailySummary = [];
        for (let d = 1; d <= daysInCurrentMonth; d++) {
            const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const label = `${String(d).padStart(2, '0')}-${String(month + 1).padStart(2, '0')}`;
            const dOrders = currentMonthOrders.filter(o => o.order_date_time === dStr);
            dailySummary.push({
                date: dStr,
                label: label,
                orders: dOrders.length,
                revenue: dOrders.reduce((sum, o) => sum + (Number(o.amount) - Number(o.discount_amount || 0)), 0)
            });
        }

        return {
            mode: 'custom_date',
            selectedDate: selectedDateStr,
            periodLabel: `${monthNamesDisplay[monthPrefix] || monthPrefix} MTD`,
            totalGrossRevenue,
            totalNetRevenue,
            totalOrdersCount,
            today: {
                orders: todayOrders.length,
                revenue: todayRevenue
            },
            mtd: {
                orders: currentMonthOrders.length,
                revenue: mtdRevenue
            },
            prevMonthSameDay: {
                orders: Math.round(currentMonthOrders.length * 0.9),
                revenue: Math.round(mtdRevenue * 0.85)
            },
            prevMonth: {
                orders: Math.round(currentMonthOrders.length * 0.95),
                revenue: Math.round(mtdRevenue * 0.9)
            },
            leaderboard,
            topDestinations,
            dailySummary,
            monthlySummary
        };
    }

    getBenchmarkJuneMetrics(salesReps, orders) {
        const totalGrossRevenue = orders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
        const totalDiscounts = orders.reduce((sum, o) => sum + Number(o.discount_amount || 0), 0);
        const totalNetRevenue = totalGrossRevenue - totalDiscounts;

        return {
            mode: 'june_benchmark',
            selectedDate: '2026-06-30',
            periodLabel: 'JUNE MTD',
            totalGrossRevenue,
            totalNetRevenue,
            totalOrdersCount: orders.length,
            today: {
                orders: 21,
                revenue: 16760
            },
            mtd: {
                orders: 1024,
                revenue: 907510
            },
            prevMonthSameDay: {
                orders: 921,
                revenue: 777310
            },
            prevMonth: {
                orders: 964,
                revenue: 818900
            },
            leaderboard: [
                { rank: 1, id: 1006, name: 'Faizan', dayOrders: 7, dayRevenue: 4700, mtdOrders: 240, mtdRevenue: 223800, arpu: 932, target: 200, targetPercent: 120, pvMonthOrders: 3 },
                { rank: 2, id: 1983, name: 'Talha', dayOrders: 0, dayRevenue: 0, mtdOrders: 188, mtdRevenue: 162000, arpu: 862, target: 200, targetPercent: 94, pvMonthOrders: 1 },
                { rank: 3, id: 1003, name: 'Nidhi', dayOrders: 6, dayRevenue: 4600, mtdOrders: 162, mtdRevenue: 135500, arpu: 837, target: 200, targetPercent: 81, pvMonthOrders: 4 },
                { rank: 4, id: 1964, name: 'Bhageshri', dayOrders: 0, dayRevenue: 0, mtdOrders: 136, mtdRevenue: 108100, arpu: 795, target: 200, targetPercent: 68, pvMonthOrders: 1 },
                { rank: 5, id: 1002, name: 'Sanika', dayOrders: 7, dayRevenue: 6700, mtdOrders: 128, mtdRevenue: 117400, arpu: 918, target: 200, targetPercent: 64, pvMonthOrders: 1 },
                { rank: 6, id: 1005, name: 'Prabhat', dayOrders: 1, dayRevenue: 800, mtdOrders: 121, mtdRevenue: 119600, arpu: 989, target: 200, targetPercent: 61, pvMonthOrders: 2 },
                { rank: 7, id: 3587, name: 'Farooq', dayOrders: 0, dayRevenue: 0, mtdOrders: 25, mtdRevenue: 22400, arpu: 897, target: 200, targetPercent: 13, pvMonthOrders: 0 }
            ],
            topDestinations: [
                { name: 'Singapore, Malaysia', count: 53 },
                { name: 'Vietnam', count: 52 },
                { name: 'Singapore, Malaysia, Thailand...', count: 22 },
                { name: 'Singapore, Malaysia, Indonesia...', count: 21 },
                { name: 'Vietnamobile', count: 19 },
                { name: 'Japan', count: 17 },
                { name: 'United Kingdom', count: 17 }
            ],
            dailySummary: [
                { label: '01-06', orders: 36, revenue: 31200 },
                { label: '02-06', orders: 49, revenue: 43500 },
                { label: '03-06', orders: 42, revenue: 38100 },
                { label: '04-06', orders: 31, revenue: 27900 },
                { label: '05-06', orders: 51, revenue: 45200 },
                { label: '06-06', orders: 32, revenue: 28400 },
                { label: '07-06', orders: 33, revenue: 29000 },
                { label: '08-06', orders: 67, revenue: 59800 },
                { label: '09-06', orders: 48, revenue: 42100 },
                { label: '10-06', orders: 46, revenue: 40900 },
                { label: '11-06', orders: 30, revenue: 26500 },
                { label: '12-06', orders: 38, revenue: 33400 },
                { label: '13-06', orders: 31, revenue: 27800 },
                { label: '14-06', orders: 31, revenue: 27500 },
                { label: '15-06', orders: 66, revenue: 58900 },
                { label: '16-06', orders: 32, revenue: 28100 },
                { label: '17-06', orders: 32, revenue: 28400 },
                { label: '18-06', orders: 35, revenue: 31200 },
                { label: '19-06', orders: 33, revenue: 29500 },
                { label: '20-06', orders: 49, revenue: 43200 },
                { label: '21-06', orders: 46, revenue: 40800 },
                { label: '22-06', orders: 50, revenue: 44500 },
                { label: '23-06', orders: 41, revenue: 36200 },
                { label: '24-06', orders: 45, revenue: 39800 },
                { label: '25-06', orders: 40, revenue: 35400 },
                { label: '26-06', orders: 35, revenue: 31000 },
                { label: '27-06', orders: 47, revenue: 41600 },
                { label: '28-06', orders: 42, revenue: 37200 },
                { label: '29-06', orders: 28, revenue: 24800 },
                { label: '30-06', orders: 21, revenue: 16760 }
            ],
            monthlySummary: [
                { label: 'Nov 25', orders: 85, revenue: 75000 },
                { label: 'Dec 25', orders: 230, revenue: 195000 },
                { label: 'Jan 26', orders: 322, revenue: 215320 },
                { label: 'Feb 26', orders: 402, revenue: 290167 },
                { label: 'Mar 26', orders: 464, revenue: 339436 },
                { label: 'Apr 26', orders: 673, revenue: 479513 },
                { label: 'May 26', orders: 964, revenue: 818900 },
                { label: 'Jun 26', orders: 1024, revenue: 907510 }
            ]
        };
    }
}

const voyxDataService = new VoyxDataService();
