import { db } from './db.js';
import { localIsoDate } from './validation.js';

function round(value, decimals = 1) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) || 0) * factor) / factor;
}

function formatInr(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function getFinancialSummary(userId) {
  const row = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'revenue' THEN amount ELSE 0 END), 0) AS totalRevenue,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpenses,
        COALESCE(SUM(CASE WHEN type = 'revenue' THEN gst_amount ELSE 0 END), 0) AS gstCollected,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN gst_amount ELSE 0 END), 0) AS gstPaid
      FROM transactions
      WHERE user_id = ?
    `)
    .get(userId);

  const currentMonth = localIsoDate().slice(0, 7);
  const monthRow = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'revenue' THEN amount ELSE 0 END), 0) AS monthRevenue,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS monthExpenses
      FROM transactions
      WHERE user_id = ? AND substr(date, 1, 7) = ?
    `)
    .get(userId, currentMonth);

  const totalRevenue = round(row.totalRevenue, 2);
  const totalExpenses = round(row.totalExpenses, 2);
  const gstCollected = round(row.gstCollected, 2);
  const gstPaid = round(row.gstPaid, 2);
  const netGstPayable = round(gstCollected - gstPaid, 2);

  const netProfit = round(totalRevenue - totalExpenses, 2);
  const netProfitAfterGst = round(netProfit - netGstPayable, 2);
  const profitMargin =
    totalRevenue > 0
      ? round((netProfit / totalRevenue) * 100, 1)
      : totalExpenses > 0
        ? -100
        : 0;

  const currentMonthNetProfit = round(
    (Number(monthRow.monthRevenue) || 0) - (Number(monthRow.monthExpenses) || 0),
    2
  );

  return {
    totalRevenue,
    totalExpenses,
    netProfit,
    netProfitAfterGst,
    profitMargin,
    currentMonthNetProfit,
    gstCollected,
    gstPaid,
    netGstPayable,
  };
}

function getTaskSummary(userId) {
  const row = db
    .prepare(`
      SELECT
        COUNT(*) AS tasksTotal,
        COALESCE(SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END), 0) AS tasksDone,
        COALESCE(SUM(CASE WHEN status != 'done' AND priority = 'high' THEN 1 ELSE 0 END), 0) AS openHighPriority,
        COALESCE(SUM(CASE WHEN status != 'done' THEN 1 ELSE 0 END), 0) AS tasksOpen
      FROM tasks
      WHERE user_id = ?
    `)
    .get(userId);

  const tasksTotal = row.tasksTotal || 0;
  const tasksDone = row.tasksDone || 0;
  const completionRate = tasksTotal > 0 ? round((tasksDone / tasksTotal) * 100, 1) : 0;

  return {
    tasksTotal,
    tasksDone,
    tasksOpen: row.tasksOpen || 0,
    openHighPriority: row.openHighPriority || 0,
    completionRate,
  };
}

function computeSdg8Metrics(userId, profitMargin, hasFinancialActivity) {
  const members = db
    .prepare('SELECT * FROM team_members WHERE user_id = ? ORDER BY id ASC')
    .all(userId);

  let totalMonthlyPayroll = 0;
  let activeEmployeeCount = 0;

  const team = members.map((member) => {
    const capacity = Number(member.weekly_capacity_hours) || 0;
    const logged = Number(member.hours_logged) || 0;
    const utilizationPct = capacity > 0 ? round((logged / capacity) * 100, 1) : 0;
    const salary = round(member.monthly_salary, 2);
    const empStatus = member.status || 'Active';

    if (empStatus === 'Active') {
      activeEmployeeCount += 1;
      totalMonthlyPayroll = round(totalMonthlyPayroll + salary, 2);
    }

    let workloadStatus = 'Balanced';
    if (empStatus !== 'Active') {
      workloadStatus = empStatus;
    } else if (utilizationPct > 100) {
      workloadStatus = 'Overworked';
    } else if (utilizationPct < 60) {
      workloadStatus = 'Light Load';
    }

    return {
      ...member,
      monthly_salary: salary,
      utilizationPct,
      workloadStatus,
    };
  });

  const activeTeam = team.filter((m) => (m.status || 'Active') === 'Active');

  let workloadBalanceScore = 0;
  let upskillingScore = 0;
  let totalTrainingHours = 0;
  let avgUtilization = 0;

  if (activeTeam.length > 0) {
    const memberScores = activeTeam.map((m) => {
      if (m.utilizationPct >= 60 && m.utilizationPct <= 100) return 1;
      if (m.utilizationPct > 100) return Math.max(0, 0.7 - (m.utilizationPct - 100) / 50);
      return Math.max(0, (m.utilizationPct / 60) * 0.85);
    });

    const avgMemberScore = memberScores.reduce((acc, s) => acc + s, 0) / activeTeam.length;
    workloadBalanceScore = Math.round(avgMemberScore * 40);

    totalTrainingHours = round(
      activeTeam.reduce((acc, m) => acc + (Number(m.training_hours) || 0), 0),
      1
    );
    const avgTraining = totalTrainingHours / activeTeam.length;
    avgUtilization = round(
      activeTeam.reduce((acc, m) => acc + m.utilizationPct, 0) / activeTeam.length,
      1
    );

    upskillingScore = Math.round(Math.min(1, avgTraining / 4) * 30);
  }

  let sustainabilityScore = 0;
  if (!hasFinancialActivity) {
    sustainabilityScore = 0;
  } else if (profitMargin < 0) {
    sustainabilityScore = 0;
  } else if (profitMargin >= 20) {
    sustainabilityScore = 30;
  } else {
    sustainabilityScore = Math.round(5 + (profitMargin / 20) * 25);
  }

  const score = Math.max(
    0,
    Math.min(100, workloadBalanceScore + upskillingScore + sustainabilityScore)
  );

  return {
    score,
    components: {
      workloadBalanceScore,
      upskillingScore,
      sustainabilityScore,
    },
    team,
    totalTrainingHours,
    avgUtilization,
    totalMonthlyPayroll,
    activeEmployeeCount,
  };
}

export function getDepartmentsSummary(userId) {
  const currentMonth = localIsoDate().slice(0, 7);
  const depts = db
    .prepare('SELECT * FROM departments WHERE user_id = ? ORDER BY name ASC')
    .all(userId);

  const txByDept = db
    .prepare(`
      SELECT
        LOWER(COALESCE(NULLIF(TRIM(department), ''), 'Company Wide')) AS deptKey,
        MAX(COALESCE(NULLIF(TRIM(department), ''), 'Company Wide')) AS deptLabel,
        COALESCE(SUM(CASE WHEN type = 'revenue' THEN amount ELSE 0 END), 0) AS revenue,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expenses,
        COALESCE(SUM(CASE WHEN type = 'expense' AND substr(date, 1, 7) = ? THEN amount ELSE 0 END), 0) AS monthExpenses
      FROM transactions
      WHERE user_id = ?
      GROUP BY deptKey
    `)
    .all(currentMonth, userId);

  const teamByDept = db
    .prepare(`
      SELECT
        LOWER(COALESCE(NULLIF(TRIM(department), ''), 'General')) AS deptKey,
        SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS employeeCount,
        COALESCE(SUM(CASE WHEN status = 'Active' THEN monthly_salary ELSE 0 END), 0) AS payroll,
        AVG(CASE WHEN status = 'Active' AND weekly_capacity_hours > 0 THEN (hours_logged / weekly_capacity_hours) * 100 ELSE NULL END) AS avgUtil
      FROM team_members
      WHERE user_id = ? AND status != 'Exited'
      GROUP BY deptKey
    `)
    .all(userId);

  const tasksByDept = db
    .prepare(`
      SELECT
        LOWER(COALESCE(NULLIF(TRIM(department), ''), 'General')) AS deptKey,
        COALESCE(SUM(CASE WHEN status != 'done' THEN 1 ELSE 0 END), 0) AS openTasks
      FROM tasks
      WHERE user_id = ?
      GROUP BY deptKey
    `)
    .all(userId);

  const txMap = new Map(txByDept.map((r) => [r.deptKey, r]));
  const teamMap = new Map(teamByDept.map((r) => [r.deptKey, r]));
  const taskMap = new Map(tasksByDept.map((r) => [r.deptKey, r]));

  const allEmployeeRows = db
    .prepare(
      `SELECT id, name, role, department, employment_type, monthly_salary, status
       FROM team_members
       WHERE user_id = ? AND status != 'Exited'
       ORDER BY id ASC`
    )
    .all(userId);

  const employeesByDept = new Map();
  for (const emp of allEmployeeRows) {
    const key = (emp.department || 'General').trim().toLowerCase();
    if (!employeesByDept.has(key)) employeesByDept.set(key, []);
    employeesByDept.get(key).push({
      ...emp,
      monthly_salary: round(emp.monthly_salary, 2),
    });
  }

  const createdDeptKeys = new Set(depts.map((d) => d.name.trim().toLowerCase()));
  const unassignedEmployees = allEmployeeRows
    .filter((emp) => !createdDeptKeys.has((emp.department || 'General').trim().toLowerCase()))
    .map((emp) => ({
      ...emp,
      monthly_salary: round(emp.monthly_salary, 2),
    }));

  let totalBudget = 0;
  let totalPayroll = 0;
  let totalDeptSpend = 0;
  let overBudgetCount = 0;

  const departments = depts.map((d) => {
    const key = d.name.trim().toLowerCase();
    const tx = txMap.get(key) || { revenue: 0, expenses: 0, monthExpenses: 0 };
    const tm = teamMap.get(key) || { employeeCount: 0, payroll: 0, avgUtil: 0 };
    const tk = taskMap.get(key) || { openTasks: 0 };

    const budget = round(d.monthly_budget, 2);
    const revenue = round(tx.revenue, 2);
    const expenses = round(tx.expenses, 2);
    const monthExpenses = round(tx.monthExpenses, 2);
    const payroll = round(tm.payroll, 2);
    const budgetUsedPct = budget > 0 ? round((monthExpenses / budget) * 100, 1) : 0;
    const overBudget = budget > 0 && monthExpenses > budget;

    totalBudget = round(totalBudget + budget, 2);
    totalPayroll = round(totalPayroll + payroll, 2);
    totalDeptSpend = round(totalDeptSpend + monthExpenses, 2);
    if (overBudget) overBudgetCount += 1;

    return {
      ...d,
      monthly_budget: budget,
      employeeCount: tm.employeeCount || 0,
      employees: employeesByDept.get(key) || [],
      monthlyPayroll: payroll,
      avgUtilization: round(tm.avgUtil || 0, 1),
      totalRevenue: revenue,
      totalExpenses: expenses,
      currentMonthExpenses: monthExpenses,
      netContribution: round(revenue - expenses, 2),
      budgetUsedPct,
      overBudget,
      openTasksCount: tk.openTasks || 0,
    };
  });

  const financialBreakdown = txByDept.map((row) => ({
    department: row.deptLabel,
    revenue: round(row.revenue, 2),
    expenses: round(row.expenses, 2),
    net: round(row.revenue - row.expenses, 2),
  }));

  return {
    departments,
    unassignedEmployees,
    allEmployees: allEmployeeRows.map((emp) => ({
      ...emp,
      monthly_salary: round(emp.monthly_salary, 2),
    })),
    financialBreakdown,
    currentMonth,
    summary: {
      departmentCount: departments.length,
      totalBudget,
      totalPayroll,
      totalDeptSpend,
      overBudgetCount,
      unassignedCount: unassignedEmployees.length,
    },
  };
}

function getGrowthBreakdown(userId, totalRevenue, totalExpenses) {
  const categoryRows = db
    .prepare(`
      SELECT
        LOWER(TRIM(category)) AS catKey,
        MAX(TRIM(category)) AS category,
        type,
        SUM(amount) AS total
      FROM transactions
      WHERE user_id = ?
      GROUP BY type, catKey
      ORDER BY type ASC, total DESC
    `)
    .all(userId);

  const categoryBreakdown = categoryRows.map((row) => {
    const total = round(row.total, 2);
    const base = row.type === 'revenue' ? totalRevenue : totalExpenses;
    const sharePct = base > 0 ? round((total / base) * 100, 1) : 0;
    return {
      category: row.category,
      type: row.type,
      total,
      sharePct,
    };
  });

  const revenueCats = categoryBreakdown.filter((c) => c.type === 'revenue');
  const expenseCats = categoryBreakdown.filter((c) => c.type === 'expense');

  const topChannelRow = db
    .prepare(`
      SELECT LOWER(COALESCE(NULLIF(TRIM(channel), ''), 'Direct')) AS chanKey,
             MAX(COALESCE(NULLIF(TRIM(channel), ''), 'Direct')) AS channel,
             SUM(amount) AS total
      FROM transactions
      WHERE user_id = ? AND type = 'revenue'
      GROUP BY chanKey
      ORDER BY total DESC
      LIMIT 1
    `)
    .get(userId);

  return {
    topCategory: revenueCats[0]?.category ?? 'N/A',
    topCategoryTotal: revenueCats[0]?.total ?? 0,
    topCategoryShare: revenueCats[0]?.sharePct ?? 0,
    topChannel: topChannelRow?.channel ?? 'N/A',
    topExpenseCategory: expenseCats[0]?.category ?? 'N/A',
    topExpenseTotal: expenseCats[0]?.total ?? 0,
    topExpenseShare: expenseCats[0]?.sharePct ?? 0,
    categoryBreakdown,
  };
}

export function getOwnersSummary(userId) {
  const financials = getFinancialSummary(userId);
  const rows = db
    .prepare('SELECT * FROM owners WHERE user_id = ? ORDER BY equity_pct DESC, id ASC')
    .all(userId);

  let totalEquity = 0;
  let totalCapital = 0;
  let totalMonthlyDraw = 0;

  const owners = rows.map((owner) => {
    const equity = round(owner.equity_pct, 2);
    const capital = round(owner.capital_invested, 2);
    const draw = round(owner.monthly_draw, 2);
    totalEquity = round(totalEquity + equity, 2);
    totalCapital = round(totalCapital + capital, 2);
    totalMonthlyDraw = round(totalMonthlyDraw + draw, 2);

    const profitShare = round(financials.netProfit * (equity / 100), 2);
    return {
      ...owner,
      equity_pct: equity,
      capital_invested: capital,
      monthly_draw: draw,
      profitShare,
    };
  });

  return {
    owners,
    totalEquity,
    totalCapital,
    totalMonthlyDraw,
    netProfit: financials.netProfit,
    isBalanced: owners.length > 0 && Math.abs(totalEquity - 100) < 0.05,
  };
}

export function getDecisionsSummary(userId) {
  const financials = getFinancialSummary(userId);
  const taskSummary = getTaskSummary(userId);
  const hasFinancialActivity = financials.totalRevenue > 0 || financials.totalExpenses > 0;
  const sdg8 = computeSdg8Metrics(userId, financials.profitMargin, hasFinancialActivity);
  const growth = getGrowthBreakdown(userId, financials.totalRevenue, financials.totalExpenses);
  const ownersData = getOwnersSummary(userId);
  const deptData = getDepartmentsSummary(userId);

  const decisions = db
    .prepare(
      "SELECT * FROM decisions WHERE user_id = ? ORDER BY CASE status WHEN 'pending' THEN 1 WHEN 'approved' THEN 2 ELSE 3 END, id DESC"
    )
    .all(userId);

  const overloaded = sdg8.team.filter(
    (m) => (m.status || 'Active') === 'Active' && m.workloadStatus === 'Overworked'
  );
  const overBudgetDepts = deptData.departments.filter((d) => d.overBudget);
  const budgetedDepts = deptData.departments.filter((d) => d.monthly_budget > 0);
  const unbudgetedSpend = deptData.departments.filter(
    (d) => d.monthly_budget === 0 && d.currentMonthExpenses > 0
  );

  const advisor = [
    {
      question: 'Are we making money?',
      answer: !hasFinancialActivity
        ? 'No money entries yet. Add your sales and expenses in Money to see profit.'
        : financials.netProfit > 0
          ? `Yes. Net profit is ${formatInr(financials.netProfit)} (${financials.profitMargin}% margin).`
          : financials.netProfit === 0
            ? 'Break even. Income matches expenses (₹0 net profit).'
            : `Expenses exceed income by ${formatInr(Math.abs(financials.netProfit))}. Review top costs.`,
      tone: !hasFinancialActivity ? 'neutral' : financials.netProfit > 0 ? 'good' : 'warn',
    },
    {
      question: 'Are departments within budget?',
      answer:
        deptData.departments.length === 0
          ? 'No departments added yet. Set up departments and monthly budgets in Departments.'
          : overBudgetDepts.length > 0
            ? `${overBudgetDepts.map((d) => `${d.name} (${d.budgetUsedPct}%)`).join(', ')} exceeded monthly budget.`
            : unbudgetedSpend.length > 0 && budgetedDepts.length === 0
              ? `${unbudgetedSpend.map((d) => d.name).join(', ')} has spending this month with no budget set.`
              : `All ${deptData.departments.length} department(s) are within budget (${formatInr(deptData.summary.totalDeptSpend)} of ${formatInr(deptData.summary.totalBudget)}).`,
      tone:
        deptData.departments.length === 0
          ? 'neutral'
          : overBudgetDepts.length > 0
            ? 'warn'
            : 'good',
    },
    {
      question: 'What is our monthly payroll?',
      answer:
        sdg8.activeEmployeeCount === 0
          ? 'No active employees added yet. Add employees to track monthly salary obligations.'
          : `${formatInr(sdg8.totalMonthlyPayroll)} per month across ${sdg8.activeEmployeeCount} active employee(s).`,
      tone: 'neutral',
    },
    {
      question: 'What brings in the most money?',
      answer:
        growth.topCategory !== 'N/A'
          ? `${growth.topCategory} leads with ${formatInr(growth.topCategoryTotal)} (${growth.topCategoryShare}% of revenue) via ${growth.topChannel}.`
          : 'Add revenue entries to find your strongest product or service.',
      tone: growth.topCategory !== 'N/A' ? 'good' : 'neutral',
    },
    {
      question: 'Is equity properly split?',
      answer:
        ownersData.owners.length === 0
          ? 'No owners added yet. Add founders and partners in Owners and Equity.'
          : ownersData.isBalanced
            ? `Yes. 100% allocated across ${ownersData.owners.length} owner(s), ${formatInr(ownersData.totalCapital)} capital invested.`
            : `Currently ${ownersData.totalEquity}% allocated (should equal 100%). Adjust or click Auto split by capital.`,
      tone:
        ownersData.owners.length === 0
          ? 'neutral'
          : ownersData.isBalanced
            ? 'good'
            : 'warn',
    },
    {
      question: 'Is team workload balanced?',
      answer:
        sdg8.activeEmployeeCount === 0
          ? 'No active team members added yet. Add employees to track weekly working hours.'
          : overloaded.length > 0
            ? `${overloaded.map((m) => `${m.name} (${m.department})`).join(', ')} above 100% weekly hours. Rebalance tasks.`
            : `Balanced at ${sdg8.avgUtilization}% average capacity with ${sdg8.totalTrainingHours}h training logged.`,
      tone: sdg8.activeEmployeeCount === 0 ? 'neutral' : overloaded.length > 0 ? 'warn' : 'good',
    },
  ];

  return {
    decisions,
    advisor,
    pendingCount: decisions.filter((d) => d.status === 'pending').length,
    openTasksCount: taskSummary.tasksOpen,
  };
}

export function getOverviewData(userId) {
  const today = localIsoDate();
  const financials = getFinancialSummary(userId);
  const taskSummary = getTaskSummary(userId);
  const hasFinancialActivity = financials.totalRevenue > 0 || financials.totalExpenses > 0;
  const sdg8 = computeSdg8Metrics(userId, financials.profitMargin, hasFinancialActivity);
  const ownersData = getOwnersSummary(userId);
  const deptData = getDepartmentsSummary(userId);
  const recentDecisions = db
    .prepare('SELECT * FROM decisions WHERE user_id = ? ORDER BY id DESC LIMIT 4')
    .all(userId);

  const trendRows = db
    .prepare(`
      SELECT
        substr(date, 1, 7) AS month,
        COALESCE(SUM(CASE WHEN type = 'revenue' THEN amount ELSE 0 END), 0) AS revenue,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expenses
      FROM transactions
      WHERE user_id = ?
      GROUP BY substr(date, 1, 7)
      ORDER BY month ASC
    `)
    .all(userId);

  const monthlyTrend = trendRows.map((row) => {
    const revenue = round(row.revenue, 2);
    const expenses = round(row.expenses, 2);
    return {
      month: row.month,
      revenue,
      expenses,
      profit: round(revenue - expenses, 2),
    };
  });

  const goals = db.prepare('SELECT * FROM goals WHERE user_id = ? ORDER BY id ASC').all(userId);
  const pendingRow = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN direction = 'receive' AND status = 'pending' THEN amount ELSE 0 END), 0) AS toReceive,
        COALESCE(SUM(CASE WHEN direction = 'pay' AND status = 'pending' THEN amount ELSE 0 END), 0) AS toPay,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pendingCount,
        COALESCE(SUM(CASE WHEN status = 'pending' AND due_date IS NOT NULL AND due_date != '' AND due_date < ? THEN 1 ELSE 0 END), 0) AS overdueCount
      FROM pending_payments
      WHERE user_id = ?
    `)
    .get(today, userId);

  const txCountRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM transactions WHERE user_id = ?')
    .get(userId);
  const decisionsCountRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM decisions WHERE user_id = ?')
    .get(userId);

  return {
    kpis: {
      totalRevenue: financials.totalRevenue,
      totalExpenses: financials.totalExpenses,
      netProfit: financials.netProfit,
      netProfitAfterGst: financials.netProfitAfterGst,
      profitMargin: financials.profitMargin,
      currentMonthNetProfit: financials.currentMonthNetProfit,
      gstCollected: financials.gstCollected,
      gstPaid: financials.gstPaid,
      netGstPayable: financials.netGstPayable,
      tasksTotal: taskSummary.tasksTotal,
      tasksDone: taskSummary.tasksDone,
      completionRate: taskSummary.completionRate,
      sdg8Score: sdg8.score,
      monthlyPayroll: sdg8.totalMonthlyPayroll,
      activeEmployees: sdg8.activeEmployeeCount,
      departmentCount: deptData.summary.departmentCount,
    },
    monthlyTrend,
    goals,
    departmentsPreview: deptData.departments.slice(0, 5),
    pendingSummary: {
      toReceive: round(pendingRow.toReceive, 2),
      toPay: round(pendingRow.toPay, 2),
      pendingCount: pendingRow.pendingCount || 0,
      overdueCount: pendingRow.overdueCount || 0,
    },
    setupProgress: {
      hasDepartments: deptData.departments.length > 0,
      hasOwners: ownersData.owners.length > 0,
      hasMoney: (txCountRow.cnt || 0) > 0,
      hasWork: taskSummary.tasksTotal > 0 || sdg8.team.length > 0,
      hasDecisionsOrGoals: (decisionsCountRow.cnt || 0) > 0 || goals.length > 0,
    },
    ownersSummary: {
      count: ownersData.owners.length,
      totalEquity: ownersData.totalEquity,
      isBalanced: ownersData.isBalanced,
      owners: ownersData.owners.slice(0, 4),
    },
    recentDecisions,
  };
}

export function getInsightsData(userId) {
  const financials = getFinancialSummary(userId);
  const hasFinancialActivity = financials.totalRevenue > 0 || financials.totalExpenses > 0;
  const sdg8 = computeSdg8Metrics(userId, financials.profitMargin, hasFinancialActivity);
  const growthBase = getGrowthBreakdown(userId, financials.totalRevenue, financials.totalExpenses);
  const deptData = getDepartmentsSummary(userId);

  const modeRows = db
    .prepare(`
      SELECT
        COALESCE(NULLIF(TRIM(payment_mode), ''), 'Bank Transfer') AS mode,
        COALESCE(SUM(CASE WHEN type = 'revenue' THEN amount ELSE 0 END), 0) AS revenue,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expenses,
        COUNT(*) AS count
      FROM transactions
      WHERE user_id = ?
      GROUP BY mode
      ORDER BY (revenue + expenses) DESC
    `)
    .all(userId);

  const paymentModeBreakdown = modeRows.map((row) => {
    const revenue = round(row.revenue, 2);
    const expenses = round(row.expenses, 2);
    return {
      mode: row.mode,
      revenue,
      expenses,
      net: round(revenue - expenses, 2),
      count: row.count || 0,
    };
  });

  return {
    growth: growthBase,
    sdg8,
    financials,
    departmentFinancials: deptData.financialBreakdown,
    paymentModeBreakdown,
  };
}
