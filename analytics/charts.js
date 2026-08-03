/* ════════════════════════════════════════════
   SMART PARKING DATA DASHBOARD — CHARTS
   All 5 Sections powered by Chart.js
   ════════════════════════════════════════════ */

// ─── GLOBAL CHART.JS CONFIG ───
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = 'rgba(255,255,255,0.04)';

// Color palette
const COLORS = {
  indigo: '#6366f1',
  violet: '#8b5cf6',
  cyan: '#06b6d4',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#ef4444',
  sky: '#38bdf8',
  lime: '#84cc16',
  pink: '#ec4899',
  orange: '#f97316',
};

// Gradient helper
function createGradient(ctx, color1, color2, alpha1 = 0.4, alpha2 = 0) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 400);
  gradient.addColorStop(0, hexToRGBA(color1, alpha1));
  gradient.addColorStop(1, hexToRGBA(color2, alpha2));
  return gradient;
}

function hexToRGBA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function createBarGradient(ctx, color) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 400);
  gradient.addColorStop(0, hexToRGBA(color, 0.85));
  gradient.addColorStop(1, hexToRGBA(color, 0.35));
  return gradient;
}


/* ═══════════════════════════════════════════════════
   CHART 1 — Time-Series: Slot Availability vs 
   Booking Requests (MG Road, Bangalore — 24-hour cycle)
   ═══════════════════════════════════════════════════ */

(function () {
  const ctx = document.getElementById('chart1').getContext('2d');

  // 24-hour labels (every 30 min for dense data)
  const labels = [];
  for (let h = 0; h < 24; h++) {
    labels.push(`${h.toString().padStart(2, '0')}:00`);
    labels.push(`${h.toString().padStart(2, '0')}:30`);
  }

  // Realistic slot availability data (out of 200 slots) — Bangalore MG Road pattern
  // Low at night, fills up morning rush, slight dip lunch, peaks evening, drops late night
  const slotAvailability = [
    185, 188, 190, 192, 193, 194, 195, 195, // 00:00–03:30 (very few cars parked)
    194, 192, 188, 182, 170, 155, 135, 110,  // 04:00–07:30 (early commuters arriving)
    85, 60, 38, 22, 15, 12, 10, 12,          // 08:00–11:30 (morning peak — 94% full!)
    18, 28, 42, 55, 48, 35, 22, 15,          // 12:00–15:30 (lunch turnover then refill)
    10, 8, 6, 8, 12, 18, 28, 42,             // 16:00–19:30 (evening peak then drain)
    65, 88, 115, 140, 158, 170, 178, 183     // 20:00–23:30 (night — cars leaving) 
  ];

  // Booking requests (spike when slots are scarce)
  const bookingRequests = [
    2, 1, 1, 0, 1, 0, 1, 2,
    3, 5, 8, 14, 22, 35, 48, 62,
    78, 95, 110, 118, 105, 88, 72, 58,       // peak requests during morning rush
    45, 38, 32, 28, 35, 45, 58, 68,
    82, 92, 98, 88, 72, 55, 38, 25,          // evening surge
    15, 10, 6, 4, 3, 2, 2, 1
  ];

  // How long drivers circle looking for parking (minutes) — WITHOUT smart parking
  const cruisingWithout = [
    1, 1, 0, 0, 0, 0, 0, 0,
    1, 2, 3, 5, 8, 12, 16, 20,
    24, 28, 32, 35, 33, 30, 27, 24,
    20, 16, 14, 12, 14, 18, 22, 26,
    30, 33, 35, 32, 27, 20, 14, 10,
    6, 4, 2, 1, 1, 1, 0, 0
  ];

  // How long drivers circle — WITH smart parking (hugely reduced)
  const cruisingWith = [
    0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 1, 1, 1, 2, 2,
    3, 3, 4, 5, 4, 4, 3, 3,
    2, 2, 2, 1, 2, 2, 3, 3,
    4, 4, 5, 4, 3, 3, 2, 1,
    1, 0, 0, 0, 0, 0, 0, 0
  ];

  new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Available Parking Slots (out of 200)',
          data: slotAvailability,
          borderColor: COLORS.cyan,
          backgroundColor: createGradient(ctx, COLORS.cyan, COLORS.cyan, 0.15, 0),
          fill: true,
          tension: 0.4,
          borderWidth: 2.5,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: COLORS.cyan,
          yAxisID: 'y',
          order: 2,
        },
        {
          label: 'Booking Requests (people searching on app)',
          data: bookingRequests,
          borderColor: COLORS.indigo,
          backgroundColor: createGradient(ctx, COLORS.indigo, COLORS.indigo, 0.12, 0),
          fill: true,
          tension: 0.4,
          borderWidth: 2.5,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: COLORS.indigo,
          yAxisID: 'y1',
          order: 1,
        },
        {
          label: 'Time Searching For Parking — No Smart System (minutes)',
          data: cruisingWithout,
          borderColor: COLORS.rose,
          borderWidth: 2,
          borderDash: [6, 4],
          pointRadius: 0,
          pointHoverRadius: 4,
          tension: 0.4,
          fill: false,
          yAxisID: 'y2',
          order: 3,
        },
        {
          label: 'Time Searching For Parking — With Smart System (minutes)',
          data: cruisingWith,
          borderColor: COLORS.emerald,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 4,
          tension: 0.4,
          fill: false,
          yAxisID: 'y2',
          order: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 20,
            font: { size: 11, weight: '500' },
          },
        },
        tooltip: {
          backgroundColor: '#1a1f35',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(99,102,241,0.3)',
          borderWidth: 1,
          padding: 14,
          cornerRadius: 10,
          titleFont: { size: 13, weight: '600' },
          bodyFont: { size: 12 },
          callbacks: {
            title: (items) => `⏰ ${items[0].label} — MG Road, Bengaluru`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { maxTicksLimit: 12, font: { size: 10 } },
          title: {
            display: true,
            text: 'Time of Day (24-hour format)',
            font: { size: 11, weight: '600' },
            color: '#64748b',
          },
        },
        y: {
          position: 'left',
          min: 0,
          max: 200,
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { font: { size: 10 } },
          title: {
            display: true,
            text: 'Empty Parking Slots',
            font: { size: 11, weight: '600' },
            color: COLORS.cyan,
          },
        },
        y1: {
          position: 'right',
          min: 0,
          max: 130,
          grid: { display: false },
          ticks: { font: { size: 10 } },
          title: {
            display: true,
            text: 'Booking Requests',
            font: { size: 11, weight: '600' },
            color: COLORS.indigo,
          },
        },
        y2: {
          display: false,
          min: 0,
          max: 40,
        },
      },
    },
  });
})();


/* ═══════════════════════════════════════════════════
   CHART 2 — Grouped Bar: Resident Identified vs 
   Stranger Blocked across 12 Apartment Complexes
   ═══════════════════════════════════════════════════ */

(function () {
  const ctx = document.getElementById('chart2').getContext('2d');

  const complexes = [
    'Prestige Shantiniketan',
    'Sobha Dream Acres', 
    'Brigade Gateway',
    'Salarpuria Sattva',
    'Mantri Espana',
    'Purva Panorama',
    'Adarsh Palm Retreat',
    'Embassy Springs',
    'Godrej Woodsman',
    'Total Environment',
    'RMZ Galleria Mall',
    'Phoenix Marketcity'
  ];

  // How often the system correctly identifies a resident (%)
  const residentRecognized = [99.1, 98.2, 99.4, 97.8, 98.6, 99.0, 97.5, 98.9, 98.3, 99.2, 97.1, 98.8];
  // How often the system blocks an unauthorized person (%)
  const strangerBlocked = [97.2, 95.8, 98.1, 94.6, 96.5, 97.0, 93.8, 96.8, 95.2, 97.5, 94.2, 96.0];
  // Number of times someone parked in wrong spot per month — BEFORE smart system
  const incidentsBefore = [52, 68, 41, 73, 55, 48, 78, 45, 62, 38, 85, 72];
  // Number of times someone parked in wrong spot per month — AFTER smart system
  const incidentsAfter = [6, 11, 4, 14, 8, 5, 16, 6, 10, 3, 18, 10];

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: complexes,
      datasets: [
        {
          label: 'Resident Correctly Identified (%)',
          data: residentRecognized,
          backgroundColor: hexToRGBA(COLORS.emerald, 0.75),
          borderColor: COLORS.emerald,
          borderWidth: 1.5,
          borderRadius: 6,
          barPercentage: 0.35,
          categoryPercentage: 0.8,
        },
        {
          label: 'Stranger Successfully Blocked (%)',
          data: strangerBlocked,
          backgroundColor: hexToRGBA(COLORS.indigo, 0.75),
          borderColor: COLORS.indigo,
          borderWidth: 1.5,
          borderRadius: 6,
          barPercentage: 0.35,
          categoryPercentage: 0.8,
        },
        {
          label: 'Wrong-Spot Parking Before Smart System (per month)',
          data: incidentsBefore,
          type: 'line',
          borderColor: COLORS.rose,
          backgroundColor: hexToRGBA(COLORS.rose, 0.1),
          borderWidth: 2,
          borderDash: [5, 3],
          pointRadius: 4,
          pointBackgroundColor: COLORS.rose,
          tension: 0.3,
          yAxisID: 'y1',
          fill: false,
          order: 0,
        },
        {
          label: 'Wrong-Spot Parking After Smart System (per month)',
          data: incidentsAfter,
          type: 'line',
          borderColor: COLORS.amber,
          backgroundColor: hexToRGBA(COLORS.amber, 0.1),
          borderWidth: 2,
          pointRadius: 4,
          pointBackgroundColor: COLORS.amber,
          tension: 0.3,
          yAxisID: 'y1',
          fill: false,
          order: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 16,
            font: { size: 11, weight: '500' },
          },
        },
        tooltip: {
          backgroundColor: '#1a1f35',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(99,102,241,0.3)',
          borderWidth: 1,
          padding: 14,
          cornerRadius: 10,
          callbacks: {
            title: (items) => `🏢 ${items[0].label}`,
            afterBody: (items) => {
              const idx = items[0].dataIndex;
              const reduction = ((1 - incidentsAfter[idx] / incidentsBefore[idx]) * 100).toFixed(0);
              return `\n🔒 Unauthorized Parking Reduction: ${reduction}%`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { size: 9 }, maxRotation: 45, minRotation: 35 },
        },
        y: {
          min: 88,
          max: 100,
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { font: { size: 10 }, callback: (v) => v + '%' },
          title: {
            display: true,
            text: 'Identification / Block Success Rate (%)',
            font: { size: 11, weight: '600' },
            color: '#64748b',
          },
        },
        y1: {
          position: 'right',
          min: 0,
          max: 100,
          grid: { display: false },
          ticks: { font: { size: 10 } },
          title: {
            display: true,
            text: 'Wrong-Spot Parking Incidents / Month',
            font: { size: 11, weight: '600' },
            color: COLORS.rose,
          },
        },
      },
    },
  });
})();


/* ═══════════════════════════════════════════════════
   CHART 3 — Grouped Bar: Entry Flow Rate 
   Manual vs Smart (Cars/min) at 6 Event Venues
   ═══════════════════════════════════════════════════ */

(function () {
  const ctx = document.getElementById('chart3').getContext('2d');

  const events = [
    'Chinnaswamy\n(IPL Cricket)',
    'Palace Grounds\n(Exhibition)',
    'NICE Road\n(Convention)',
    'Koramangala\n(Indoor Stadium)',
    'Kanteerava\n(Stadium)',
    'Whitefield\n(Tech Park)',
  ];

  // Cars entering per minute — old manual paper system
  const manualFlow = [3.8, 4.2, 3.5, 4.0, 3.6, 4.5];
  // Cars entering per minute — app / QR code scan system  
  const appFlow = [8.5, 9.2, 7.8, 8.8, 8.2, 9.5];
  // Cars entering per minute — FASTag (Radio ID sticker, zero-stop entry)
  const fastagFlow = [14.2, 13.8, 12.5, 13.5, 14.0, 15.2];

  // Time taken per car (seconds)
  const manualTime = [58, 52, 65, 55, 60, 48];
  const appTime = [18, 16, 22, 17, 19, 15];
  const fastagTime = [4, 4.5, 5, 4.2, 4, 3.8];

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: events,
      datasets: [
        {
          label: 'Manual Paper Receipt (Old Way)',
          data: manualFlow,
          backgroundColor: createBarGradient(ctx, COLORS.rose),
          borderColor: COLORS.rose,
          borderWidth: 1.5,
          borderRadius: 8,
          barPercentage: 0.28,
          categoryPercentage: 0.85,
        },
        {
          label: 'App / QR Code Scan',
          data: appFlow,
          backgroundColor: createBarGradient(ctx, COLORS.indigo),
          borderColor: COLORS.indigo,
          borderWidth: 1.5,
          borderRadius: 8,
          barPercentage: 0.28,
          categoryPercentage: 0.85,
        },
        {
          label: 'FASTag — Radio ID Sticker (Zero-Stop Entry)',
          data: fastagFlow,
          backgroundColor: createBarGradient(ctx, COLORS.emerald),
          borderColor: COLORS.emerald,
          borderWidth: 1.5,
          borderRadius: 8,
          barPercentage: 0.28,
          categoryPercentage: 0.85,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 20,
            font: { size: 12, weight: '500' },
          },
        },
        tooltip: {
          backgroundColor: '#1a1f35',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(99,102,241,0.3)',
          borderWidth: 1,
          padding: 14,
          cornerRadius: 10,
          callbacks: {
            title: (items) => `🏟️ ${items[0].label.replace('\n', ' ')}`,
            label: (item) => {
              const idx = item.dataIndex;
              let time;
              if (item.datasetIndex === 0) time = manualTime[idx];
              else if (item.datasetIndex === 1) time = appTime[idx];
              else time = fastagTime[idx];
              return `${item.dataset.label}: ${item.raw} cars/min (${time} seconds per car)`;
            },
            afterBody: (items) => {
              const idx = items[0].dataIndex;
              const speedup = (fastagFlow[idx] / manualFlow[idx]).toFixed(1);
              return `\n⚡ FASTag is ${speedup}× faster than paper receipt`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { size: 10 }, maxRotation: 0 },
        },
        y: {
          min: 0,
          max: 18,
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { font: { size: 10 }, callback: (v) => v + ' cars/min' },
          title: {
            display: true,
            text: 'Entry Flow Rate (Cars Entering Per Minute)',
            font: { size: 11, weight: '600' },
            color: '#64748b',
          },
        },
      },
    },
  });
})();


/* ═══════════════════════════════════════════════════
   CHART 4a — Donut: Time Distribution 
   (Power-Saving Mode vs Active Mode vs Transition)
   CHART 4b — Donut: Energy Consumption Breakdown
   ═══════════════════════════════════════════════════ */

(function () {
  const ctx4a = document.getElementById('chart4a').getContext('2d');
  const ctx4b = document.getElementById('chart4b').getContext('2d');

  // Chart 4a: How the chip spends its time (%)
  new Chart(ctx4a, {
    type: 'doughnut',
    data: {
      labels: [
        'Deep Sleep — Power Saving (clock only)',
        'Sensor Wake Up + Reading',
        'Wi-Fi Connect + Send Data',
        'Light Sleep — Transitioning'
      ],
      datasets: [{
        data: [96.7, 0.8, 1.8, 0.7],
        backgroundColor: [
          hexToRGBA(COLORS.indigo, 0.85),
          hexToRGBA(COLORS.cyan, 0.85),
          hexToRGBA(COLORS.amber, 0.85),
          hexToRGBA(COLORS.violet, 0.85),
        ],
        borderColor: '#1a1f35',
        borderWidth: 3,
        hoverOffset: 12,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '62%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 14,
            font: { size: 10.5, weight: '500' },
            generateLabels: (chart) => {
              const data = chart.data;
              return data.labels.map((label, i) => ({
                text: `${label}: ${data.datasets[0].data[i]}%`,
                fillStyle: data.datasets[0].backgroundColor[i],
                strokeStyle: data.datasets[0].backgroundColor[i],
                pointStyle: 'circle',
                hidden: false,
                index: i,
              }));
            },
          },
        },
        tooltip: {
          backgroundColor: '#1a1f35',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(99,102,241,0.3)',
          borderWidth: 1,
          padding: 14,
          cornerRadius: 10,
          callbacks: {
            label: (item) => {
              const powers = [
                '0.033 milliwatts (10 microamps) — almost nothing',
                '165 milliwatts (50 milliamps) — reading sensor',
                '792 milliwatts (240 milliamps) — sending Wi-Fi data',
                '3.3 milliwatts (1 milliamp) — waking up'
              ];
              return `${item.label}: ${item.raw}% of time — ${powers[item.dataIndex]}`;
            },
          },
        },
      },
    },
    plugins: [{
      id: 'centerText',
      afterDraw(chart) {
        const { ctx: c } = chart;
        const centerX = chart.width / 2;
        const top = chart.chartArea.top;
        const bottom = chart.chartArea.bottom;
        const centerY = (top + bottom) / 2;
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '800 22px Inter';
        c.fillStyle = '#f1f5f9';
        c.fillText('97.1%', centerX, centerY - 10);
        c.font = '500 10px Inter';
        c.fillStyle = '#64748b';
        c.fillText('TIME SLEEPING', centerX, centerY + 12);
        c.restore();
      },
    }],
  });

  // Chart 4b: Where the energy actually goes
  new Chart(ctx4b, {
    type: 'doughnut',
    data: {
      labels: [
        'Deep Sleep — Almost Zero Power',
        'Sensor Reading',
        'Wi-Fi Transmission (biggest drain)',
        'Light Sleep — Transitioning'
      ],
      datasets: [{
        data: [0.02, 8.8, 85.6, 5.6],  // % of total energy used
        backgroundColor: [
          hexToRGBA(COLORS.indigo, 0.85),
          hexToRGBA(COLORS.cyan, 0.85),
          hexToRGBA(COLORS.amber, 0.85),
          hexToRGBA(COLORS.violet, 0.85),
        ],
        borderColor: '#1a1f35',
        borderWidth: 3,
        hoverOffset: 12,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '62%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 14,
            font: { size: 10.5, weight: '500' },
            generateLabels: (chart) => {
              const data = chart.data;
              return data.labels.map((label, i) => ({
                text: `${label}: ${data.datasets[0].data[i]}%`,
                fillStyle: data.datasets[0].backgroundColor[i],
                strokeStyle: data.datasets[0].backgroundColor[i],
                pointStyle: 'circle',
                hidden: false,
                index: i,
              }));
            },
          },
        },
        tooltip: {
          backgroundColor: '#1a1f35',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(99,102,241,0.3)',
          borderWidth: 1,
          padding: 14,
          cornerRadius: 10,
          callbacks: {
            label: (item) => {
              const mw = [
                '0.033 milliwatts — negligible',
                '165 milliwatts — moderate',
                '792 milliwatts — the power hog',
                '3.3 milliwatts — minimal'
              ];
              return `${item.label}: ${item.raw}% of total energy — ${mw[item.dataIndex]}`;
            },
          },
        },
      },
    },
    plugins: [{
      id: 'centerText2',
      afterDraw(chart) {
        const { ctx: c } = chart;
        const centerX = chart.width / 2;
        const top = chart.chartArea.top;
        const bottom = chart.chartArea.bottom;
        const centerY = (top + bottom) / 2;
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '800 18px Inter';
        c.fillStyle = '#f59e0b';
        c.fillText('85.6%', centerX, centerY - 10);
        c.font = '500 9px Inter';
        c.fillStyle = '#64748b';
        c.fillText('ENERGY → Wi-Fi', centerX, centerY + 12);
        c.restore();
      },
    }],
  });
})();


/* ═══════════════════════════════════════════════════
   CHART 5 — MYSURU DASARA FESTIVAL 2024
   5a: Daily Visitor Footfall Bar + Vehicle Estimate Line
   5b: Parking Pain Points Radar
   5c: Smart vs Manual Parking Comparison (Horizontal Bar)
   ═══════════════════════════════════════════════════ */

(function () {
  // ─── CHART 5a: Daily footfall & vehicle estimates ───
  const ctx5a = document.getElementById('chart5a').getContext('2d');

  const dasaraDays = [
    'Day 1\nOct 3',
    'Day 2\nOct 4',
    'Day 3\nOct 5',
    'Day 4\nOct 6',
    'Day 5\nOct 7',
    'Day 6\nOct 8',
    'Day 7\nOct 9',
    'Day 8\nOct 10',
    'Day 9\nOct 11',
    'Day 10\nOct 12\n(Final Day)'
  ];

  // Estimated daily visitors to Palace area + surrounding attractions (in thousands)
  // Based on 1.8L palace tickets over 14 days, 1.8L zoo visitors over 10 days,
  // 5L+ watching procession on final day, 10L+ railway passengers over 12 days
  const dailyVisitors = [45, 52, 78, 95, 65, 58, 72, 88, 120, 280];

  // Estimated vehicles entering city core daily (in thousands)
  // Derived from visitor numbers, avg 3 persons/vehicle + bus passengers
  const dailyVehicles = [12, 14, 22, 28, 18, 16, 20, 25, 35, 82];

  // Available parking capacity (in thousands of spots) — remains constant
  const parkingCapacity = Array(10).fill(8);

  new Chart(ctx5a, {
    type: 'bar',
    data: {
      labels: dasaraDays,
      datasets: [
        {
          label: 'Daily Visitors to Festival Area (thousands)',
          data: dailyVisitors,
          backgroundColor: createBarGradient(ctx5a, COLORS.amber),
          borderColor: COLORS.amber,
          borderWidth: 1.5,
          borderRadius: 8,
          barPercentage: 0.5,
          categoryPercentage: 0.7,
          yAxisID: 'y',
        },
        {
          label: 'Vehicles Entering City Core (thousands)',
          data: dailyVehicles,
          type: 'line',
          borderColor: COLORS.rose,
          backgroundColor: createGradient(ctx5a, COLORS.rose, COLORS.rose, 0.15, 0),
          fill: true,
          borderWidth: 2.5,
          pointRadius: 5,
          pointBackgroundColor: COLORS.rose,
          pointBorderColor: '#1a1f35',
          pointBorderWidth: 2,
          tension: 0.3,
          yAxisID: 'y1',
          order: 0,
        },
        {
          label: 'Total Parking Capacity Available (thousands)',
          data: parkingCapacity,
          type: 'line',
          borderColor: COLORS.emerald,
          borderWidth: 2,
          borderDash: [8, 4],
          pointRadius: 0,
          fill: false,
          yAxisID: 'y1',
          order: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 18,
            font: { size: 11, weight: '500' },
          },
        },
        tooltip: {
          backgroundColor: '#1a1f35',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(239,68,68,0.3)',
          borderWidth: 1,
          padding: 14,
          cornerRadius: 10,
          callbacks: {
            title: (items) => `🎪 Mysuru Dasara 2024 — ${items[0].label.replace(/\n/g, ' ')}`,
            afterBody: (items) => {
              const idx = items[0].dataIndex;
              const overflow = dailyVehicles[idx] - 8;
              if (overflow > 0) {
                return `\n🚨 ${overflow},000 vehicles OVER parking capacity!\n   These cars have NOWHERE to park.`;
              }
              return '';
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { size: 10 }, maxRotation: 0 },
        },
        y: {
          position: 'left',
          min: 0,
          max: 320,
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { font: { size: 10 }, callback: (v) => v + 'K' },
          title: {
            display: true,
            text: 'Daily Visitors (thousands)',
            font: { size: 11, weight: '600' },
            color: COLORS.amber,
          },
        },
        y1: {
          position: 'right',
          min: 0,
          max: 100,
          grid: { display: false },
          ticks: { font: { size: 10 }, callback: (v) => v + 'K' },
          title: {
            display: true,
            text: 'Vehicles (thousands)',
            font: { size: 11, weight: '600' },
            color: COLORS.rose,
          },
        },
      },
    },
  });

  // ─── CHART 5b: Parking Pain Points — Radar Chart ───
  const ctx5b = document.getElementById('chart5b').getContext('2d');

  new Chart(ctx5b, {
    type: 'radar',
    data: {
      labels: [
        'Illegal On-Road Parking',
        'Traffic Jams Near Venue',
        'Drivers Searching for Spots',
        'Residential Lane Blocking',
        'Auto/Taxi Overcharging',
        'Pedestrian-Vehicle Conflicts',
        'Emergency Vehicle Delays',
        'Visitor Frustration/Complaints'
      ],
      datasets: [
        {
          label: 'Without Smart Parking (Severity 1–10)',
          data: [9.5, 9.2, 8.8, 8.5, 7.8, 8.0, 7.5, 9.0],
          borderColor: COLORS.rose,
          backgroundColor: hexToRGBA(COLORS.rose, 0.15),
          borderWidth: 2,
          pointRadius: 4,
          pointBackgroundColor: COLORS.rose,
        },
        {
          label: 'With Smart Parking (Severity 1–10)',
          data: [3.2, 4.0, 2.5, 3.0, 4.5, 3.5, 2.8, 3.0],
          borderColor: COLORS.emerald,
          backgroundColor: hexToRGBA(COLORS.emerald, 0.15),
          borderWidth: 2,
          pointRadius: 4,
          pointBackgroundColor: COLORS.emerald,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 16,
            font: { size: 11, weight: '500' },
          },
        },
        tooltip: {
          backgroundColor: '#1a1f35',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(99,102,241,0.3)',
          borderWidth: 1,
          padding: 14,
          cornerRadius: 10,
        },
      },
      scales: {
        r: {
          min: 0,
          max: 10,
          ticks: {
            stepSize: 2,
            color: '#64748b',
            backdropColor: 'transparent',
            font: { size: 9 },
          },
          grid: { color: 'rgba(255,255,255,0.06)' },
          pointLabels: {
            color: '#94a3b8',
            font: { size: 10, weight: '500' },
          },
          angleLines: { color: 'rgba(255,255,255,0.06)' },
        },
      },
    },
  });

  // ─── CHART 5c: What Smart Parking Can Fix — Horizontal Bar ───
  const ctx5c = document.getElementById('chart5c').getContext('2d');

  const metrics = [
    'Average Parking Search Time',
    'Gate Entry Time Per Vehicle',
    'Illegal Parking Incidents',
    'Traffic Jam Duration (Peak)',
    'Police Personnel Needed',
    'Visitor Satisfaction Score',
  ];

  const withoutSmart = [35, 58, 100, 100, 100, 35];  // baseline = 100% for most
  const withSmart = [5, 12, 22, 40, 55, 88];

  new Chart(ctx5c, {
    type: 'bar',
    data: {
      labels: metrics,
      datasets: [
        {
          label: 'Without Smart Parking',
          data: withoutSmart,
          backgroundColor: hexToRGBA(COLORS.rose, 0.7),
          borderColor: COLORS.rose,
          borderWidth: 1.5,
          borderRadius: 6,
          barPercentage: 0.4,
          categoryPercentage: 0.7,
        },
        {
          label: 'With Smart Parking',
          data: withSmart,
          backgroundColor: hexToRGBA(COLORS.emerald, 0.7),
          borderColor: COLORS.emerald,
          borderWidth: 1.5,
          borderRadius: 6,
          barPercentage: 0.4,
          categoryPercentage: 0.7,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 16,
            font: { size: 11, weight: '500' },
          },
        },
        tooltip: {
          backgroundColor: '#1a1f35',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(99,102,241,0.3)',
          borderWidth: 1,
          padding: 14,
          cornerRadius: 10,
          callbacks: {
            label: (item) => {
              const units = ['minutes', 'seconds', '% of incidents', '% of duration', '% of force', '% satisfaction'];
              return `${item.dataset.label}: ${item.raw} ${units[item.dataIndex]}`;
            },
          },
        },
      },
      scales: {
        x: {
          min: 0,
          max: 110,
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { font: { size: 10 } },
          title: {
            display: true,
            text: 'Value (lower = better, except Satisfaction where higher = better)',
            font: { size: 10, weight: '500' },
            color: '#64748b',
          },
        },
        y: {
          grid: { display: false },
          ticks: { font: { size: 10 } },
        },
      },
    },
  });
})();
