
/**
 * 定投计算器核心逻辑
 * 支持每日、每周、每月定投计算
 * 使用复利公式进行逐年推演
 */

// 全局状态
let currentFrequency = 'monthly'; // daily, weekly, monthly
let chartInstance = null;
let calculationResults = [];

// DOM 元素引用
const elements = {
    form: document.getElementById('calcForm'),
    amount: document.getElementById('amount'),
    years: document.getElementById('years'),
    rate: document.getElementById('rate'),
    initialPrincipal: document.getElementById('initialPrincipal'),
    freqButtons: document.querySelectorAll('[data-freq]'),
    toggleAdvanced: document.getElementById('toggleAdvanced'),
    advancedSettings: document.getElementById('advancedSettings'),
    resetBtn: document.getElementById('resetBtn'),
    exportBtn: document.getElementById('exportBtn'),
    summaryCard: document.getElementById('summaryCard'),
    totalInvestedDisplay: document.getElementById('totalInvestedDisplay'),
    totalInterestDisplay: document.getElementById('totalInterestDisplay'),
    finalAmountDisplay: document.getElementById('finalAmountDisplay'),
    tableBody: document.getElementById('resultTableBody'),
    canvas: document.getElementById('growthChart')
};

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    loadFromLocalStorage();
    setupEventListeners();
    initChart();
});

function setupEventListeners() {
    // 表单提交
    elements.form.addEventListener('submit', (e) => {
        e.preventDefault();
        calculateAndRender();
    });

    // 频率切换
    elements.freqButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            setFrequency(btn.dataset.freq);
        });
    });

    // 高级设置切换
    elements.toggleAdvanced.addEventListener('click', () => {
        elements.advancedSettings.classList.toggle('hidden');
        const icon = elements.toggleAdvanced.querySelector('i');
        if (elements.advancedSettings.classList.contains('hidden')) {
            icon.className = 'fa-solid fa-sliders mr-1';
        } else {
            icon.className = 'fa-solid fa-chevron-up mr-1';
        }
    });

    // 重置
    elements.resetBtn.addEventListener('click', () => {
        elements.form.reset();
        setFrequency('monthly');
        elements.summaryCard.classList.add('hidden');
        elements.tableBody.innerHTML = `<tr><td colspan="5" class="px-6 py-10 text-center text-slate-400">请输入数据并点击“开始计算”</td></tr>`;
        updateChart([], []);
        localStorage.removeItem('dca_settings');
    });

    // 导出
    elements.exportBtn.addEventListener('click', exportToCSV);
}

// 设置定投频率 UI 状态
window.setFrequency = function(freq) {
    currentFrequency = freq;
    elements.freqButtons.forEach(btn => {
        if (btn.dataset.freq === freq) {
            btn.className = 'flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all duration-200 bg-white shadow-sm text-indigo-600';
        } else {
            btn.className = 'flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all duration-200 text-slate-500 hover:text-slate-700';
        }
    });
}

// 核心计算逻辑
function calculateDCA(amount, years, annualRate, frequency, initialPrincipal = 0) {
    const periodsPerYear = frequency === 'daily' ? 365 : (frequency === 'weekly' ? 52 : 12);
    const totalPeriods = years * periodsPerYear;
    const ratePerPeriod = annualRate / 100 / periodsPerYear;
    
    let currentBalance = initialPrincipal;
    let totalInvested = initialPrincipal;
    const yearlyData = [];
    
    // 用于图表的月度快照数据
    const chartLabels = [];
    const chartPrincipalData = [];
    const chartBalanceData = [];

    // 预计算第一年的月份标签
    for(let y = 1; y <= years; y++) {
        let yearStartBalance = currentBalance;
        let yearStartInvested = totalInvested;
        
        // 模拟这一年内的每个周期
        for (let p = 0; p < periodsPerYear; p++) {
            // 先加利息（假设期初投入，期末计息，或者简化为期末投入期末计息，这里采用标准定投逻辑：期末投入，当期不计息或下期计息，通常简化为：余额*(1+r) + 投入）
            // 通用公式：FV = P * (1+r)^n + PMT * (((1+r)^n - 1) / r)
            // 这里我们逐期模拟以便获取更细粒度数据
            
            currentBalance = currentBalance * (1 + ratePerPeriod) + amount;
            totalInvested += amount;
        }

        const yearEndBalance = currentBalance;
        const yearInvested = totalInvested - yearStartInvested;
        const yearInterest = yearEndBalance - yearStartBalance - yearInvested;

        yearlyData.push({
            year: y,
            invested: yearInvested,
            totalInvested: totalInvested,
            interest: yearInterest,
            balance: yearEndBalance
        });

        // 为图表添加数据点 (每年一个点，或者为了平滑可以每季度/每月，这里简化为每年)
        chartLabels.push(`第${y}年`);
        chartPrincipalData.push(totalInvested);
        chartBalanceData.push(yearEndBalance);
    }

    return {
        yearlyData,
        chartLabels,
        chartPrincipalData,
        chartBalanceData,
        finalBalance: currentBalance,
        totalInvested,
        totalInterest: currentBalance - totalInvested
    };
}

function calculateAndRender() {
    const amount = parseFloat(elements.amount.value);
    const years = parseInt(elements.years.value);
    const rate = parseFloat(elements.rate.value);
    const initial = parseFloat(elements.initialPrincipal.value) || 0;

    if (!amount || !years || isNaN(rate)) {
        alert('请填写完整的投资信息');
        return;
    }

    // 执行计算
    const results = calculateDCA(amount, years, rate, currentFrequency, initial);
    calculationResults = results.yearlyData;

    // 保存设置
    saveToLocalStorage();

    // 渲染汇总卡片
    elements.summaryCard.classList.remove('hidden');
    elements.totalInvestedDisplay.textContent = formatCurrency(results.totalInvested);
    elements.totalInterestDisplay.textContent = `+${formatCurrency(results.totalInterest)}`;
    elements.finalAmountDisplay.textContent = formatCurrency(results.finalBalance);

    // 渲染表格
    renderTable(results.yearlyData);

    // 渲染图表
    updateChart(results.chartLabels, results.chartPrincipalData, results.chartBalanceData);
}

function renderTable(data) {
    elements.tableBody.innerHTML = '';
    data.forEach(row => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-slate-50 transition-colors';
        tr.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap text-slate-900 font-medium">第 ${row.year} 年</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-slate-600">${formatCurrency(row.invested)}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-slate-600">${formatCurrency(row.totalInvested)}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-emerald-600 font-medium">+${formatCurrency(row.interest)}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-indigo-600 font-bold">${formatCurrency(row.balance)}</td>
        `;
        elements.tableBody.appendChild(tr);
    });
}

// Chart.js 配置
function initChart() {
    const ctx = elements.canvas.getContext('2d');
    
    // 全局默认字体
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.color = '#64748b';

    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: '总资产',
                    data: [],
                    borderColor: '#4f46e5', // Indigo 600
                    backgroundColor: 'rgba(79, 70, 229, 0.1)',
                    borderWidth: 3,
                    pointRadius: 4,
                    pointBackgroundColor: '#fff',
                    pointBorderColor: '#4f46e5',
                    fill: true,
                    tension: 0.4
                },
                {
                    label: '总本金',
                    data: [],
                    borderColor: '#cbd5e1', // Slate 300
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    fill: false,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false // 自定义图例在 HTML 中
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(255, 255, 255, 0.9)',
                    titleColor: '#1e293b',
                    bodyColor: '#475569',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    padding: 10,
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) {
                                label += ': ';
                            }
                            if (context.parsed.y !== null) {
                                label += formatCurrency(context.parsed.y);
                            }
                            return label;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: '#f1f5f9'
                    },
                    ticks: {
                        callback: function(value) {
                            return '¥' + (value / 10000).toFixed(1) + '万';
                        }
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        }
    });
}

function updateChart(labels, principalData, balanceData) {
    if (!chartInstance) return;
    
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = balanceData;
    chartInstance.data.datasets[1].data = principalData;
    chartInstance.update();
}

// 工具函数
function formatCurrency(num) {
    return new Intl.NumberFormat('zh-CN', {
        style: 'currency',
        currency: 'CNY',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(num);
}

// 本地存储
function saveToLocalStorage() {
    const settings = {
        amount: elements.amount.value,
        years: elements.years.value,
        rate: elements.rate.value,
        initial: elements.initialPrincipal.value,
        freq: currentFrequency
    };
    localStorage.setItem('dca_settings', JSON.stringify(settings));
}

function loadFromLocalStorage() {
    const saved = localStorage.getItem('dca_settings');
    if (saved) {
        try {
            const settings = JSON.parse(saved);
            if(settings.amount) elements.amount.value = settings.amount;
            if(settings.years) elements.years.value = settings.years;
            if(settings.rate) elements.rate.value = settings.rate;
            if(settings.initial) elements.initialPrincipal.value = settings.initial;
            if(settings.freq) setFrequency(settings.freq);
        } catch (e) {
            console.error('Failed to load settings', e);
        }
    }
}

// 导出 CSV
function exportToCSV() {
    if (calculationResults.length === 0) return;

    let csvContent = "data:text/csv;charset=utf-8,\uFEFF"; // BOM for Excel
    csvContent += "年份,当年投入,累计本金,当年收益,期末总资产\n";

    calculationResults.forEach(row => {
        const rowStr = `${row.year},${row.invested.toFixed(2)},${row.totalInvested.toFixed(2)},${row.interest.toFixed(2)},${row.balance.toFixed(2)}`;
        csvContent += rowStr + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "定投计划明细.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
