/* Calculators */
(function () {
  'use strict';
  var tool = window.ToolHub.tool;

  function money(n, sym) {
    if (!isFinite(n)) return '-';
    return (sym || '') + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function r(n, d) { var m = Math.pow(10, d == null ? 2 : d); return Math.round((n + Number.EPSILON) * m) / m; }
  function pct(n) { return (isFinite(n) ? r(n, 2) : '-') + '%'; }
  function needNums(v, keys) { for (var i = 0; i < keys.length; i++) if (isNaN(v[keys[i]])) return false; return true; }
  var CUR = { id: 'cur', type: 'text', label: 'Currency symbol (optional)', value: '', placeholder: 'e.g. $, Rs, £', maxlength: 4 };
  function pd(s) { /* yyyy-mm-dd -> UTC date or null */
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return null;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return isNaN(d) ? null : d;
  }
  function fmtDate(d, withDow) {
    return d.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric', weekday: withDow === false ? undefined : 'long' });
  }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function ymd(a, b) { /* a <= b, UTC dates */
    var y = b.getUTCFullYear() - a.getUTCFullYear(), m = b.getUTCMonth() - a.getUTCMonth(), d = b.getUTCDate() - a.getUTCDate();
    if (d < 0) { m--; d += new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)).getUTCDate(); }
    if (m < 0) { y--; m += 12; }
    return { y: y, m: m, d: d };
  }
  var DAY = 86400000;

  /* ---------- BMI ---------- */
  tool({
    id: 'bmi-calculator', cat: 'calc', featured: true,
    name: 'BMI Calculator',
    desc: 'Calculate your body mass index from height and weight in metric or imperial units and see your WHO category.',
    kw: ['bmi', 'body mass index', 'healthy weight', 'bmi chart'],
    about: 'Body mass index is weight in kilograms divided by height in meters squared. The World Health Organization groups adult results into underweight (below 18.5), normal (18.5 to 24.9), overweight (25 to 29.9) and obese (30 and above). BMI is a quick screening number for populations; it does not measure body fat or muscle, so athletes and older adults can get misleading results. This tool is for adults aged 20 and over.',
    howto: ['Choose metric or imperial units.', 'Enter your height and weight.', 'Read your BMI, category and the weight range that would count as normal for your height.'],
    faq: [{ q: 'Is BMI accurate for everyone?', a: 'No. It ignores muscle mass, bone density, age and sex, so treat it as a rough screening value and talk to a doctor about your health.' }, { q: 'What BMI is considered healthy?', a: 'The WHO normal range for adults is 18.5 to 24.9. Some Asian populations are advised lower cut-offs such as 23 for overweight risk.' }],
    fields: [
      { id: 'u', type: 'radio', label: 'Units', options: [['m', 'Metric (cm, kg)'], ['i', 'Imperial (ft, in, lb)']], value: 'm' },
      { id: 'cm', type: 'number', label: 'Height', unit: 'cm', min: 50, max: 272, value: 170, show: function (v) { return v.u === 'm'; } },
      { id: 'kg', type: 'number', label: 'Weight', unit: 'kg', min: 10, max: 600, value: 70, show: function (v) { return v.u === 'm'; } },
      { id: 'ft', type: 'number', label: 'Height (feet)', unit: 'ft', min: 1, max: 8, value: 5, show: function (v) { return v.u === 'i'; } },
      { id: 'inch', type: 'number', label: 'Height (inches)', unit: 'in', min: 0, max: 11.99, value: 7, show: function (v) { return v.u === 'i'; } },
      { id: 'lb', type: 'number', label: 'Weight', unit: 'lb', min: 20, max: 1300, value: 154, show: function (v) { return v.u === 'i'; } }
    ],
    run: function (v) {
      var m, kg;
      if (v.u === 'm') { if (isNaN(v.cm) || isNaN(v.kg)) return null; m = v.cm / 100; kg = v.kg; }
      else { if (isNaN(v.ft) || isNaN(v.lb)) return null; m = (v.ft * 12 + (isNaN(v.inch) ? 0 : v.inch)) * 0.0254; kg = v.lb * 0.45359237; }
      if (!(m >= 0.5 && m <= 2.72) || !(kg >= 10)) return { error: 'Please enter a realistic height and weight.' };
      var bmi = kg / (m * m);
      var cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal weight' : bmi < 30 ? 'Overweight' : 'Obese';
      var lo = 18.5 * m * m, hi = 24.9 * m * m;
      var range = v.u === 'm' ? r(lo, 1) + ' – ' + r(hi, 1) + ' kg' : r(lo / 0.45359237, 1) + ' – ' + r(hi / 0.45359237, 1) + ' lb';
      return { stats: [['Your BMI', r(bmi, 1)], ['Category', cat], ['Normal range for your height', range]] };
    }
  });

  /* ---------- Age ---------- */
  tool({
    id: 'age-calculator', cat: 'calc',
    name: 'Age Calculator',
    desc: 'Find your exact age in years, months and days, plus total days lived and the countdown to your next birthday.',
    kw: ['calculate age', 'age from date of birth', 'how old am i', 'birthday countdown'],
    about: 'Enter a date of birth and this tool counts the calendar years, months and days that have passed, using the real length of each month. It also reports the total number of days, weeks and hours lived and how many days remain until the next birthday. You can change the second date to find someone’s age on a specific day in the past or future.',
    howto: ['Pick the date of birth.', 'Leave the second date as today, or change it to any date.', 'Read the exact age and the days until the next birthday.'],
    faq: [{ q: 'How is the age counted when the birth day does not exist in a month?', a: 'The tool counts whole calendar months, borrowing the length of the previous month when needed, which is the same method most legal forms use.' }, { q: 'Does it work for someone born on 29 February?', a: 'Yes. In non-leap years the next birthday is shown as 1 March.' }],
    fields: [
      { id: 'dob', type: 'date', label: 'Date of birth', value: '' },
      { id: 'on', type: 'date', label: 'Age at the date of', value: todayStr() }
    ],
    run: function (v) {
      var a = pd(v.dob), b = pd(v.on);
      if (!a || !b) return null;
      if (a > b) return { error: 'The date of birth must be before the second date.' };
      var x = ymd(a, b), days = Math.round((b - a) / DAY);
      var nb = new Date(Date.UTC(b.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate()));
      if (nb < b) nb = new Date(Date.UTC(b.getUTCFullYear() + 1, a.getUTCMonth(), a.getUTCDate()));
      var left = Math.round((nb - b) / DAY);
      return { stats: [['Age', x.y + ' years, ' + x.m + ' months, ' + x.d + ' days'], ['Total months', x.y * 12 + x.m], ['Total weeks', Math.floor(days / 7).toLocaleString('en-US')], ['Total days', days.toLocaleString('en-US')], ['Total hours', (days * 24).toLocaleString('en-US')], ['Next birthday', left === 0 ? 'Today!' : 'in ' + left + ' days (' + fmtDate(nb) + ')']] };
    }
  });

  /* ---------- Percentage ---------- */
  tool({
    id: 'percentage-calculator', cat: 'calc', featured: true,
    name: 'Percentage Calculator',
    desc: 'Work out percentages three ways: X percent of a number, what percent one number is of another, and percent change.',
    kw: ['percent of', 'percentage change', 'what percent is', 'calculate percentage', 'increase by percent'],
    about: 'Three questions cover almost every percentage problem. What is 15 percent of 240? Is a result of 36 out of 240 a bigger or smaller share? And by what percent did a value go up or down between two numbers? Each section shows the answer and the formula so you can check the working or learn the method.',
    howto: ['Find the section that matches your question.', 'Fill in the two numbers.', 'The answer and the formula appear immediately.'],
    faq: [{ q: 'How do I calculate X percent of a number?', a: 'Multiply the number by X and divide by 100. 15 percent of 240 is 240 x 15 / 100 = 36.' }, { q: 'How is percent change calculated?', a: '(new - old) / old x 100. Going from 80 to 100 is a 25 percent increase, but going from 100 back to 80 is a 20 percent decrease.' }],
    fields: [
      { id: 'a1', type: 'number', label: 'What is', unit: '%', value: 15 }, { id: 'b1', type: 'number', label: 'of', value: 240 },
      { id: 'a2', type: 'number', label: 'Number', value: 36 }, { id: 'b2', type: 'number', label: 'is what % of', value: 240 },
      { id: 'a3', type: 'number', label: 'Change from', value: 80 }, { id: 'b3', type: 'number', label: 'to', value: 100 }
    ],
    run: function (v) {
      var parts = [];
      if (needNums(v, ['a1', 'b1'])) parts.push({ title: v.a1 + '% of ' + v.b1, stats: [['Result', r(v.b1 * v.a1 / 100, 6)]] });
      if (needNums(v, ['a2', 'b2'])) parts.push(v.b2 === 0 ? { error: 'Cannot divide by zero in the second question.' } : { title: v.a2 + ' is what % of ' + v.b2, stats: [['Result', pct(v.a2 / v.b2 * 100)]] });
      if (needNums(v, ['a3', 'b3'])) parts.push(v.a3 === 0 ? { error: 'Percent change from 0 is undefined.' } : { title: 'Change from ' + v.a3 + ' to ' + v.b3, stats: [[v.b3 >= v.a3 ? 'Increase' : 'Decrease', pct(Math.abs((v.b3 - v.a3) / Math.abs(v.a3) * 100))], ['Difference', r(v.b3 - v.a3, 6)]] });
      return { parts: parts };
    }
  });

  tool({
    id: 'percentage-change-calculator', cat: 'calc',
    name: 'Percentage Change Calculator',
    desc: 'Calculate the percent increase or decrease between an old value and a new value, or apply a percent change to a number.',
    kw: ['percent increase', 'percent decrease', 'percentage difference', 'growth rate'],
    about: 'Percentage change compares a new value to an old one relative to the old value. It is used for price moves, salary raises, growth in traffic and exam score changes. The second mode goes the other way: give a starting number and a percent and it returns the new value after an increase or a decrease.',
    howto: ['Choose whether you know the two values or the percent.', 'Enter the numbers.', 'Read the percent change or the new value.'],
    faq: [{ q: 'Why is a 50 percent drop not undone by a 50 percent rise?', a: 'The base changes. 100 down 50 percent is 50, and 50 up 50 percent is only 75. You need a 100 percent rise to get back.' }, { q: 'What if the old value is negative?', a: 'The tool divides by the absolute old value so a rise from -50 to -25 shows as an increase of 50 percent.' }],
    fields: [
      { id: 'mode', type: 'radio', label: 'I want to', options: [['pc', 'Find the % change'], ['ap', 'Apply a % change']], value: 'pc' },
      { id: 'old', type: 'number', label: 'Old value', value: 200, show: function (v) { return v.mode === 'pc'; } },
      { id: 'nw', type: 'number', label: 'New value', value: 250, show: function (v) { return v.mode === 'pc'; } },
      { id: 'base', type: 'number', label: 'Starting number', value: 200, show: function (v) { return v.mode === 'ap'; } },
      { id: 'p', type: 'number', label: 'Percent (use minus for decrease)', value: 25, unit: '%', show: function (v) { return v.mode === 'ap'; } }
    ],
    run: function (v) {
      if (v.mode === 'pc') {
        if (!needNums(v, ['old', 'nw'])) return null;
        if (v.old === 0) return { error: 'Percent change from 0 is undefined.' };
        var c = (v.nw - v.old) / Math.abs(v.old) * 100;
        return { stats: [[c >= 0 ? 'Increase' : 'Decrease', pct(Math.abs(c))], ['Absolute change', r(v.nw - v.old, 6)], ['Ratio new / old', r(v.nw / v.old, 4)]] };
      }
      if (!needNums(v, ['base', 'p'])) return null;
      return { stats: [['New value', r(v.base * (1 + v.p / 100), 6)], ['Amount changed', r(v.base * v.p / 100, 6)]] };
    }
  });

  /* ---------- Discount ---------- */
  tool({
    id: 'discount-calculator', cat: 'calc',
    name: 'Discount Calculator',
    desc: 'Find the sale price and the amount you save after a percentage discount, with an optional second discount and sales tax.',
    kw: ['sale price', 'percent off', 'discount price', 'coupon calculator', 'double discount'],
    about: 'Enter the original price and the percent off to see the final price and your savings. A second discount, for example a coupon on top of a sale, is applied to the already reduced price, not added to the first percentage, which is why 20 percent off plus 10 percent off equals 28 percent in total. Optional sales tax is added after discounts.',
    howto: ['Enter the original price and the discount percent.', 'Add a second discount or sales tax if they apply.', 'Read the final price and the total saved.'],
    faq: [{ q: 'Are two discounts added together?', a: 'No, they compound. 20 percent then 10 percent leaves 100 x 0.8 x 0.9 = 72, so the total discount is 28 percent.' }, { q: 'Is tax applied before or after the discount?', a: 'Most shops apply tax to the discounted price, which is what this tool does.' }],
    fields: [CUR, { id: 'price', type: 'number', label: 'Original price', value: 1999, min: 0 }, { id: 'd1', type: 'number', label: 'Discount', unit: '%', value: 20, min: 0, max: 100 }, { id: 'd2', type: 'number', label: 'Extra discount (optional)', unit: '%', min: 0, max: 100 }, { id: 'tax', type: 'number', label: 'Sales tax (optional)', unit: '%', min: 0 }],
    run: function (v) {
      if (!needNums(v, ['price', 'd1'])) return null;
      if (v.price < 0 || v.d1 < 0 || v.d1 > 100 || v.d2 < 0 || v.d2 > 100) return { error: 'Prices cannot be negative and discounts must be between 0 and 100 percent.' };
      var d2 = isNaN(v.d2) ? 0 : v.d2, tax = isNaN(v.tax) ? 0 : v.tax;
      var after = v.price * (1 - v.d1 / 100) * (1 - d2 / 100), total = after * (1 + tax / 100);
      var rows = [['Original price', money(v.price, v.cur)], ['Price after discount', money(after, v.cur)]];
      if (tax) rows.push(['Tax', money(after * tax / 100, v.cur)]);
      return { parts: [{ stats: [['You pay', money(total, v.cur)], ['You save', money(v.price - after, v.cur)], ['Total discount', pct((1 - after / (v.price || 1)) * 100)]] }, { table: { head: ['Item', 'Amount'], rows: rows } }] };
    }
  });

  /* ---------- Loan EMI ---------- */
  function emiOf(P, rate, n) {
    var i = rate / 1200;
    return i === 0 ? P / n : P * i * Math.pow(1 + i, n) / (Math.pow(1 + i, n) - 1);
  }
  tool({
    id: 'loan-emi-calculator', cat: 'calc', featured: true,
    name: 'Loan EMI Calculator',
    desc: 'Calculate the monthly installment, total interest and total repayment on a loan, with a full amortization schedule.',
    kw: ['emi calculator', 'loan calculator', 'monthly payment', 'mortgage calculator', 'car loan', 'amortization schedule'],
    about: 'The equated monthly installment is P x r x (1+r)^n / ((1+r)^n - 1), where P is the loan, r is the monthly rate (annual rate divided by 12) and n is the number of months. Every payment is the same, but early installments are mostly interest and later ones mostly principal. The schedule below shows that split month by month so you can see how fast the balance falls and what a longer term costs in extra interest.',
    howto: ['Enter the loan amount, annual interest rate and the term.', 'Choose whether the term is in years or months.', 'Read the EMI and open the schedule to see principal and interest for each month.'],
    faq: [{ q: 'Is this a reducing balance calculation?', a: 'Yes. Interest each month is charged on the remaining balance, which is how most bank loans and mortgages work. Flat-rate loans are priced differently and will cost more than shown here.' }, { q: 'Does it include fees or insurance?', a: 'No. Processing fees, insurance and taxes are not included, so your lender’s figure may be slightly higher.' }],
    fields: [CUR, { id: 'P', type: 'number', label: 'Loan amount', value: 100000, min: 1 }, { id: 'rate', type: 'number', label: 'Annual interest rate', unit: '%', value: 12, min: 0, max: 100, step: 0.01 }, { id: 'term', type: 'number', label: 'Loan term', value: 12, min: 1 }, { id: 'tu', type: 'radio', label: 'Term unit', options: [['m', 'Months'], ['y', 'Years']], value: 'm' }],
    run: function (v) {
      if (!needNums(v, ['P', 'rate', 'term'])) return null;
      var n = Math.round(v.tu === 'y' ? v.term * 12 : v.term);
      if (v.P <= 0 || n < 1 || n > 1200 || v.rate < 0) return { error: 'Enter a positive loan amount, a rate of 0 or more and a term between 1 and 1200 months.' };
      var emi = emiOf(v.P, v.rate, n), i = v.rate / 1200, bal = v.P, rows = [], yearly = {}, ti = 0;
      for (var k = 1; k <= n; k++) {
        var interest = bal * i, princ = emi - interest;
        if (k === n) { princ = bal; }
        bal = Math.max(0, bal - princ); ti += interest;
        var yr = Math.ceil(k / 12); yearly[yr] = yearly[yr] || { p: 0, i: 0, b: 0 }; yearly[yr].p += princ; yearly[yr].i += interest; yearly[yr].b = bal;
        if (k <= 360) rows.push([k, money(emi), money(princ), money(interest), money(bal)]);
      }
      var yrows = Object.keys(yearly).map(function (y) { return ['Year ' + y, money(yearly[y].p), money(yearly[y].i), money(yearly[y].b)]; });
      var total = emi * n;
      return { parts: [
        { stats: [['Monthly EMI', money(emi, v.cur)], ['Total interest', money(total - v.P, v.cur)], ['Total payment', money(total, v.cur)], ['Interest share', pct((total - v.P) / total * 100)]] },
        n > 12 ? { title: 'Yearly summary', table: { head: ['Year', 'Principal paid', 'Interest paid', 'Balance'], rows: yrows } } : null,
        { title: 'Monthly schedule' + (n > 360 ? ' (first 360 months)' : ''), table: { head: ['Month', 'EMI', 'Principal', 'Interest', 'Balance'], rows: rows } }
      ] };
    }
  });

  /* ---------- Compound / simple interest ---------- */
  tool({
    id: 'compound-interest-calculator', cat: 'calc',
    name: 'Compound Interest Calculator',
    desc: 'See how savings grow with compound interest, regular monthly deposits and different compounding frequencies.',
    kw: ['compound interest', 'savings growth', 'investment calculator', 'interest on interest'],
    about: 'Compound interest earns interest on earlier interest. The balance after t years is P(1 + r/n)^(nt) for a lump sum, and each monthly deposit grows on its own schedule. Compounding more often helps slightly, but the rate and the time horizon matter far more. The year-by-year table separates what you deposited from what the interest added.',
    howto: ['Enter the starting amount, the yearly rate and the number of years.', 'Choose the compounding frequency and any monthly deposit.', 'Read the final balance and the growth table.'],
    faq: [{ q: 'What is the difference between APR and APY?', a: 'APR is the stated yearly rate. APY includes the effect of compounding, so it is slightly higher. Enter the APR here and choose how often it compounds.' }, { q: 'Are deposits made at the start or end of the month?', a: 'At the end of each month, after interest for that month is added when compounding monthly.' }],
    fields: [CUR, { id: 'P', type: 'number', label: 'Starting amount', value: 10000, min: 0 }, { id: 'rate', type: 'number', label: 'Annual interest rate', unit: '%', value: 8, min: 0, max: 100, step: 0.01 }, { id: 'yrs', type: 'number', label: 'Years', value: 10, min: 1, max: 100 }, { id: 'n', type: 'select', label: 'Compounded', options: [['1', 'Yearly'], ['2', 'Half-yearly'], ['4', 'Quarterly'], ['12', 'Monthly'], ['365', 'Daily']], value: '12' }, { id: 'dep', type: 'number', label: 'Monthly deposit (optional)', min: 0 }],
    run: function (v) {
      if (!needNums(v, ['P', 'rate', 'yrs'])) return null;
      if (v.P < 0 || v.rate < 0 || v.yrs < 1 || v.yrs > 100) return { error: 'Enter non-negative amounts and 1 to 100 years.' };
      var n = +v.n, dep = isNaN(v.dep) ? 0 : v.dep, rate = v.rate / 100, rows = [], bal = v.P, contrib = v.P, months = Math.round(v.yrs * 12);
      var mi = Math.pow(1 + rate / n, n / 12) - 1; /* effective monthly rate */
      for (var m = 1; m <= months; m++) {
        bal = bal * (1 + mi) + dep; contrib += dep;
        if (m % 12 === 0 || m === months) rows.push([m % 12 === 0 ? 'Year ' + m / 12 : 'Month ' + m, money(contrib), money(bal - contrib), money(bal)]);
      }
      return { parts: [{ stats: [['Final balance', money(bal, v.cur)], ['Total deposited', money(contrib, v.cur)], ['Interest earned', money(bal - contrib, v.cur)]] }, { table: { head: ['Period', 'Deposited', 'Interest', 'Balance'], rows: rows } }] };
    }
  });
  tool({
    id: 'simple-interest-calculator', cat: 'calc',
    name: 'Simple Interest Calculator',
    desc: 'Calculate simple interest and the total amount from principal, rate and time in years, months or days.',
    kw: ['simple interest', 'si formula', 'interest calculator', 'principal rate time'],
    about: 'Simple interest is charged only on the original principal: I = P x R x T / 100, where R is the yearly percent and T is time in years. It is common for short personal loans, some bonds and school math. Unlike compound interest, the interest does not grow on itself, so the total grows in a straight line with time.',
    howto: ['Enter the principal and the yearly rate.', 'Enter the time and choose years, months or days.', 'Read the interest and the final amount.'],
    faq: [{ q: 'What is the formula?', a: 'Interest = Principal x Rate x Time / 100, with time in years. Amount = Principal + Interest.' }, { q: 'How are days converted to years?', a: 'Days are divided by 365.' }],
    fields: [CUR, { id: 'P', type: 'number', label: 'Principal', value: 50000, min: 0 }, { id: 'R', type: 'number', label: 'Annual rate', unit: '%', value: 7.5, min: 0, step: 0.01 }, { id: 'T', type: 'number', label: 'Time', value: 3, min: 0 }, { id: 'tu', type: 'select', label: 'Time unit', options: [['y', 'Years'], ['m', 'Months'], ['d', 'Days']], value: 'y' }],
    run: function (v) {
      if (!needNums(v, ['P', 'R', 'T'])) return null;
      if (v.P < 0 || v.R < 0 || v.T < 0) return { error: 'Values cannot be negative.' };
      var t = v.tu === 'y' ? v.T : v.tu === 'm' ? v.T / 12 : v.T / 365, I = v.P * v.R * t / 100;
      return { stats: [['Interest', money(I, v.cur)], ['Total amount', money(v.P + I, v.cur)], ['Time in years', r(t, 4)]] };
    }
  });

  /* ---------- Tip ---------- */
  tool({
    id: 'tip-calculator', cat: 'calc',
    name: 'Tip Calculator',
    desc: 'Work out the tip, the total bill and each person’s share when splitting a restaurant check.',
    kw: ['tip', 'split bill', 'gratuity', 'restaurant tip'],
    about: 'Enter the bill, choose a tip percentage and the number of people. The tool shows the tip, the total and what each person pays. You can round each share up to a whole number to make paying easier, and the tip is calculated on the bill before any tax you include in the amount.',
    howto: ['Enter the bill amount.', 'Pick a tip percentage and the number of people sharing.', 'Read the per-person amount, with optional rounding up.'],
    faq: [{ q: 'What tip is normal?', a: 'In the United States 15 to 20 percent is typical in restaurants. Many countries include service in the bill, so check before adding more.' }, { q: 'Should I tip on the pre-tax amount?', a: 'Many people do. Enter the pre-tax subtotal as the bill if you want that.' }],
    fields: [CUR, { id: 'bill', type: 'number', label: 'Bill amount', value: 84.5, min: 0 }, { id: 'tip', type: 'range', label: 'Tip', min: 0, max: 40, step: 1, value: 15, unit: '%' }, { id: 'n', type: 'number', label: 'People', value: 2, min: 1, max: 100, step: 1 }, { id: 'up', type: 'checkbox', label: 'Round each share up to a whole number' }],
    run: function (v) {
      if (!needNums(v, ['bill', 'n'])) return null;
      if (v.bill < 0 || v.n < 1) return { error: 'The bill cannot be negative and there must be at least one person.' };
      var n = Math.floor(v.n), tip = v.bill * v.tip / 100, total = v.bill + tip, each = total / n;
      if (v.up) { each = Math.ceil(each); total = each * n; tip = total - v.bill; }
      return { stats: [['Tip', money(tip, v.cur)], ['Total', money(total, v.cur)], ['Each person pays', money(each, v.cur)]] };
    }
  });

  /* ---------- Date difference / add days ---------- */
  tool({
    id: 'date-difference-calculator', cat: 'calc',
    name: 'Date Difference Calculator',
    desc: 'Count the days, weeks, months and years between two dates, including or excluding the end date.',
    kw: ['days between dates', 'date duration', 'how many days until', 'date difference'],
    about: 'Pick a start and an end date to see the gap as calendar years, months and days and also as total days, weeks and business days (Monday to Friday). Use it for project timelines, notice periods, pregnancy dates, countdowns and contract terms. Tick the box to count the end date as a full day, which many legal and rental calculations require.',
    howto: ['Choose the start date and the end date.', 'Tick “include end date” if both days should count.', 'Read the total days, weeks, working days and the calendar breakdown.'],
    faq: [{ q: 'Are weekends and holidays removed?', a: 'Total days include everything. Business days exclude Saturdays and Sundays only. Public holidays differ by country and are not removed.' }, { q: 'Can the end date be before the start date?', a: 'Yes. The result is shown as a positive gap and notes that the dates were swapped.' }],
    fields: [{ id: 'a', type: 'date', label: 'Start date', value: todayStr() }, { id: 'b', type: 'date', label: 'End date', value: '' }, { id: 'inc', type: 'checkbox', label: 'Include the end date in the count' }],
    run: function (v) {
      var a = pd(v.a), b = pd(v.b); if (!a || !b) return null;
      var swapped = a > b; if (swapped) { var t = a; a = b; b = t; }
      var days = Math.round((b - a) / DAY) + (v.inc ? 1 : 0), x = ymd(a, b), biz = 0;
      var last = Math.round((b - a) / DAY) + (v.inc ? 1 : 0);
      for (var i = 0; i < last; i++) { var dow = new Date(a.getTime() + i * DAY).getUTCDay(); if (dow !== 0 && dow !== 6) biz++; }
      var parts = [];
      if (swapped) parts.push({ note: 'The dates were in reverse order, so they were swapped.', kind: 'info' });
      parts.push({ stats: [['Total days', days.toLocaleString('en-US')], ['Weeks and days', Math.floor(days / 7) + ' w ' + days % 7 + ' d'], ['Business days', biz.toLocaleString('en-US')], ['Calendar gap', x.y + ' y, ' + x.m + ' m, ' + x.d + ' d']] });
      return { parts: parts };
    }
  });
  tool({
    id: 'add-subtract-days-calculator', cat: 'calc',
    name: 'Add or Subtract Days Calculator',
    desc: 'Add or subtract days, weeks, months or years from any date and see the resulting date and weekday.',
    kw: ['date calculator', 'add days to date', 'what is the date in 90 days', 'days from now'],
    about: 'Start from any date and move forward or back by a number of days, weeks, months or years. Month and year steps keep the day of the month where possible and clamp to the last day when the target month is shorter, so 31 January plus one month gives 28 or 29 February. Handy for due dates, return windows, warranties and notice periods.',
    howto: ['Choose the start date.', 'Pick Add or Subtract and enter the amount and unit.', 'Read the new date and the day of the week.'],
    faq: [{ q: 'What happens at the end of a month?', a: 'If the target month is shorter, the result lands on its last day. Adding one month to 31 January gives the end of February.' }, { q: 'Does it skip weekends?', a: 'No. It counts calendar days. Use the date difference calculator for business days.' }],
    fields: [{ id: 'd', type: 'date', label: 'Start date', value: todayStr() }, { id: 'op', type: 'radio', label: 'Operation', options: [['+', 'Add'], ['-', 'Subtract']], value: '+' }, { id: 'n', type: 'number', label: 'Amount', value: 30, min: 0, step: 1 }, { id: 'u', type: 'select', label: 'Unit', options: [['d', 'Days'], ['w', 'Weeks'], ['m', 'Months'], ['y', 'Years']], value: 'd' }],
    run: function (v) {
      var d = pd(v.d); if (!d || isNaN(v.n)) return null;
      var n = Math.round(v.n) * (v.op === '-' ? -1 : 1), out;
      if (v.u === 'd' || v.u === 'w') out = new Date(d.getTime() + n * (v.u === 'w' ? 7 : 1) * DAY);
      else {
        var months = v.u === 'y' ? n * 12 : n, y = d.getUTCFullYear(), m = d.getUTCMonth() + months;
        y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
        var dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        out = new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), dim)));
      }
      if (isNaN(out)) return { error: 'That date is out of range.' };
      return { stats: [['Result', fmtDate(out)], ['ISO format', out.toISOString().slice(0, 10)], ['Days from start', Math.round((out - d) / DAY)]] };
    }
  });

  /* ---------- BMR ---------- */
  tool({
    id: 'bmr-calorie-calculator', cat: 'calc',
    name: 'BMR and Calorie Calculator',
    desc: 'Estimate your basal metabolic rate and daily calorie needs for maintaining, losing or gaining weight.',
    kw: ['bmr', 'daily calories', 'tdee', 'calorie calculator', 'maintenance calories'],
    about: 'Basal metabolic rate is the energy your body burns at rest. This calculator uses the Mifflin-St Jeor equation, widely considered the most reliable for healthy adults, then multiplies by an activity factor to estimate total daily energy expenditure. The numbers are estimates and individual metabolism varies, so use them as a starting point and adjust based on real-world results.',
    howto: ['Enter your sex, age, height and weight.', 'Choose the activity level that fits your typical week.', 'Read your BMR, maintenance calories and the suggested targets for losing or gaining weight.'],
    faq: [{ q: 'How accurate is the result?', a: 'Estimates like this are usually within about 10 percent for healthy adults. Track your weight for two to three weeks and adjust.' }, { q: 'Is it safe to eat below the BMR?', a: 'Very low calorie diets should only be done under medical supervision. The suggested loss target stays about 500 kcal below maintenance.' }],
    fields: [{ id: 'sex', type: 'radio', label: 'Sex', options: [['m', 'Male'], ['f', 'Female']], value: 'm' }, { id: 'age', type: 'number', label: 'Age', unit: 'years', value: 28, min: 15, max: 100 }, { id: 'cm', type: 'number', label: 'Height', unit: 'cm', value: 175, min: 100, max: 250 }, { id: 'kg', type: 'number', label: 'Weight', unit: 'kg', value: 75, min: 25, max: 300 }, { id: 'act', type: 'select', label: 'Activity level', options: [['1.2', 'Sedentary (little or no exercise)'], ['1.375', 'Light (1-3 days a week)'], ['1.55', 'Moderate (3-5 days a week)'], ['1.725', 'Very active (6-7 days a week)'], ['1.9', 'Extra active (hard daily training)']], value: '1.375' }],
    run: function (v) {
      if (!needNums(v, ['age', 'cm', 'kg'])) return null;
      if (v.age < 15 || v.age > 100 || v.cm < 100 || v.cm > 250 || v.kg < 25 || v.kg > 300) return { error: 'Please enter realistic adult values.' };
      var bmr = 10 * v.kg + 6.25 * v.cm - 5 * v.age + (v.sex === 'm' ? 5 : -161), tdee = bmr * +v.act;
      return { parts: [{ stats: [['BMR', Math.round(bmr) + ' kcal'], ['Maintain weight', Math.round(tdee) + ' kcal'], ['Lose ~0.5 kg/week', Math.round(tdee - 500) + ' kcal'], ['Gain ~0.5 kg/week', Math.round(tdee + 500) + ' kcal']] }, { note: 'These are estimates for healthy adults, not medical advice.', kind: 'info' }] };
    }
  });

  /* ---------- SIP ---------- */
  tool({
    id: 'sip-calculator', cat: 'calc',
    name: 'SIP Calculator',
    desc: 'Estimate the future value of a monthly systematic investment plan (SIP) at an expected annual return.',
    kw: ['sip', 'mutual fund calculator', 'monthly investment', 'systematic investment plan', 'recurring deposit'],
    about: 'A systematic investment plan puts a fixed amount into an investment every month. The future value uses the annuity-due formula M x ((1+i)^n - 1) / i x (1+i), where i is the monthly return and n the number of months, assuming each deposit is made at the start of the month. Returns on real markets fluctuate; the result is an illustration of compounding, not a promise.',
    howto: ['Enter the monthly amount.', 'Enter the expected annual return and the years.', 'Read the invested amount, the estimated gains and the final value.'],
    faq: [{ q: 'Which return should I assume?', a: 'Use a conservative figure. Equity funds have averaged high single or low double digits over long periods but with large swings, and past results do not guarantee future ones.' }, { q: 'Does it account for inflation or tax?', a: 'No. Subtract your expected inflation from the return to see growth in today’s purchasing power.' }],
    fields: [CUR, { id: 'm', type: 'number', label: 'Monthly investment', value: 5000, min: 0 }, { id: 'rate', type: 'number', label: 'Expected annual return', unit: '%', value: 12, min: 0, max: 100, step: 0.1 }, { id: 'yrs', type: 'number', label: 'Years', value: 10, min: 1, max: 60 }],
    run: function (v) {
      if (!needNums(v, ['m', 'rate', 'yrs'])) return null;
      if (v.m < 0 || v.rate < 0 || v.yrs < 1 || v.yrs > 60) return { error: 'Enter a non-negative amount, a rate of 0 or more and 1 to 60 years.' };
      var n = Math.round(v.yrs * 12), i = v.rate / 1200, fv = i === 0 ? v.m * n : v.m * (Math.pow(1 + i, n) - 1) / i * (1 + i), inv = v.m * n;
      return { stats: [['Invested', money(inv, v.cur)], ['Estimated gains', money(fv - inv, v.cur)], ['Future value', money(fv, v.cur)]] };
    }
  });

  /* ---------- GST / VAT ---------- */
  tool({
    id: 'gst-vat-calculator', cat: 'calc',
    name: 'GST and VAT Calculator',
    desc: 'Add or remove GST, VAT or sales tax at any rate and see the net, tax and gross amounts.',
    kw: ['gst calculator', 'vat calculator', 'sales tax', 'tax inclusive', 'remove vat'],
    about: 'To add tax, multiply the net price by (1 + rate). To remove tax from a price that already includes it, divide by (1 + rate), which is not the same as subtracting the rate percent. Enter any rate, such as 5, 18 or 20 percent, to see net, tax and gross amounts for invoices and price tags.',
    howto: ['Enter the amount and the tax rate.', 'Choose whether the amount excludes tax or already includes it.', 'Read the net price, tax amount and total.'],
    faq: [{ q: 'Why is removing 18 percent not just 18 percent off?', a: 'The tax was calculated on the net price, so the gross is net x 1.18. Divide by 1.18 to get back to net.' }, { q: 'Does this work for any country?', a: 'Yes. It simply applies the rate you type. Check your local authority for the correct rate and rounding rules.' }],
    fields: [CUR, { id: 'amt', type: 'number', label: 'Amount', value: 1000, min: 0 }, { id: 'rate', type: 'number', label: 'Tax rate', unit: '%', value: 18, min: 0, max: 100, step: 0.01 }, { id: 'mode', type: 'radio', label: 'The amount', options: [['ex', 'Excludes tax (add tax)'], ['in', 'Includes tax (remove tax)']], value: 'ex' }],
    run: function (v) {
      if (!needNums(v, ['amt', 'rate'])) return null;
      if (v.amt < 0 || v.rate < 0) return { error: 'Values cannot be negative.' };
      var net = v.mode === 'ex' ? v.amt : v.amt / (1 + v.rate / 100), gross = v.mode === 'ex' ? v.amt * (1 + v.rate / 100) : v.amt;
      return { stats: [['Net (before tax)', money(net, v.cur)], ['Tax', money(gross - net, v.cur)], ['Gross (with tax)', money(gross, v.cur)]] };
    }
  });

  /* ---------- Average ---------- */
  tool({
    id: 'average-calculator', cat: 'calc',
    name: 'Average Calculator',
    desc: 'Find the mean, median, mode, range, sum and standard deviation of any list of numbers.',
    kw: ['mean median mode', 'average of numbers', 'standard deviation calculator', 'statistics calculator'],
    about: 'Paste numbers separated by commas, spaces or new lines. The tool returns the arithmetic mean, the median (middle value), the mode (most frequent value or values), the range, the sum and both the population and the sample standard deviation. Text that is not a number is ignored and reported so a typo does not silently skew the answer.',
    howto: ['Type or paste your numbers.', 'Separate them with commas, spaces or line breaks.', 'Read the statistics. Any ignored entries are listed under the result.'],
    faq: [{ q: 'Population or sample standard deviation?', a: 'Use population when your list is the entire group, and sample when it is a subset used to estimate a larger group. Both are shown.' }, { q: 'What if there are several modes?', a: 'All values tied for most frequent are listed. If every value appears once, there is no mode.' }],
    fields: [{ id: 'nums', type: 'textarea', label: 'Numbers', rows: 5, placeholder: '12, 15, 9, 22, 15', value: '12, 15, 9, 22, 15' }],
    run: function (v) {
      var toks = v.nums.split(/[\s,;]+/).filter(Boolean), nums = [], bad = [];
      toks.forEach(function (t) { var x = Number(t); if (isFinite(x)) nums.push(x); else bad.push(t); });
      if (!nums.length) return toks.length ? { error: 'No valid numbers found.' } : null;
      var n = nums.length, sum = nums.reduce(function (a, b) { return a + b; }, 0), mean = sum / n, s = nums.slice().sort(function (a, b) { return a - b; });
      var med = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2, cnt = {}, best = 0;
      nums.forEach(function (x) { cnt[x] = (cnt[x] || 0) + 1; best = Math.max(best, cnt[x]); });
      var modes = best > 1 ? Object.keys(cnt).filter(function (k) { return cnt[k] === best; }).map(Number).sort(function (a, b) { return a - b; }) : [];
      var ss = nums.reduce(function (a, x) { return a + (x - mean) * (x - mean); }, 0);
      var parts = [{ stats: [['Count', n], ['Sum', r(sum, 8)], ['Mean', r(mean, 8)], ['Median', r(med, 8)], ['Mode', modes.length ? modes.join(', ') : 'None'], ['Range', r(s[n - 1] - s[0], 8)], ['Min / Max', s[0] + ' / ' + s[n - 1]], ['Std dev (population)', r(Math.sqrt(ss / n), 6)], ['Std dev (sample)', n > 1 ? r(Math.sqrt(ss / (n - 1)), 6) : 'n/a']] }];
      if (bad.length) parts.push({ note: 'Ignored (not numbers): ' + bad.slice(0, 10).join(', '), kind: 'info' });
      return { parts: parts };
    }
  });

  /* ---------- Profit margin ---------- */
  tool({
    id: 'profit-margin-calculator', cat: 'calc',
    name: 'Profit Margin Calculator',
    desc: 'Calculate gross profit, margin percent and markup from cost and selling price, or find the price for a target margin.',
    kw: ['profit margin', 'markup calculator', 'gross margin', 'selling price from margin'],
    about: 'Margin and markup are often confused. Margin is profit as a share of the selling price, while markup is profit as a share of the cost. A product costing 80 and selling for 100 has a margin of 20 percent but a markup of 25 percent. Use the first mode to analyse an existing price and the second to set a price that reaches a target margin.',
    howto: ['Choose whether you know the price or want a target margin.', 'Enter the cost and the price or margin.', 'Read profit, margin and markup.'],
    faq: [{ q: 'What is the margin formula?', a: '(Price - Cost) / Price x 100. For cost 80 and price 100 that is 20 percent.' }, { q: 'How do I price for a 30 percent margin?', a: 'Divide the cost by (1 - 0.30). A cost of 70 gives a price of 100.' }],
    fields: [CUR, { id: 'mode', type: 'radio', label: 'Mode', options: [['p', 'I know the price'], ['m', 'I know the target margin']], value: 'p' }, { id: 'cost', type: 'number', label: 'Cost', value: 80, min: 0 }, { id: 'price', type: 'number', label: 'Selling price', value: 100, min: 0, show: function (v) { return v.mode === 'p'; } }, { id: 'mg', type: 'number', label: 'Target margin', unit: '%', value: 30, min: 0, max: 99.99, show: function (v) { return v.mode === 'm'; } }],
    run: function (v) {
      if (isNaN(v.cost)) return null;
      var price;
      if (v.mode === 'p') { if (isNaN(v.price)) return null; price = v.price; }
      else { if (isNaN(v.mg)) return null; if (v.mg >= 100) return { error: 'Margin must be below 100 percent.' }; price = v.cost / (1 - v.mg / 100); }
      if (v.cost < 0 || price < 0) return { error: 'Values cannot be negative.' };
      var profit = price - v.cost;
      return { stats: [['Selling price', money(price, v.cur)], ['Profit', money(profit, v.cur)], ['Margin', price ? pct(profit / price * 100) : 'n/a'], ['Markup', v.cost ? pct(profit / v.cost * 100) : 'n/a']] };
    }
  });

  /* ---------- Time duration ---------- */
  tool({
    id: 'time-duration-calculator', cat: 'calc',
    name: 'Time Duration Calculator',
    desc: 'Add or subtract two durations in hours, minutes and seconds, or find the time between a start and an end clock time.',
    kw: ['add time', 'hours and minutes calculator', 'time between two times', 'work hours calculator'],
    about: 'Add up work shifts, video clips or recipe steps by entering hours, minutes and seconds for each duration. Seconds and minutes roll over automatically, so 45 minutes plus 50 minutes shows as 1 hour 35 minutes. The second mode measures the span between two clock times and handles shifts that cross midnight.',
    howto: ['Pick duration math or the clock-time gap.', 'Enter the two values.', 'Read the result in hours, minutes, seconds and as decimal hours.'],
    faq: [{ q: 'How do I convert minutes to decimal hours?', a: 'Divide by 60. 45 minutes is 0.75 hours. The result shows the decimal value for payroll.' }, { q: 'What if the end time is earlier than the start?', a: 'It is treated as the next day, so 22:00 to 06:00 is 8 hours.' }],
    fields: [
      { id: 'mode', type: 'radio', label: 'Mode', options: [['add', 'Add'], ['sub', 'Subtract'], ['gap', 'Time between clock times']], value: 'add' },
      { id: 'h1', type: 'number', label: 'Hours (first)', value: 2, min: 0, show: function (v) { return v.mode !== 'gap'; } }, { id: 'm1', type: 'number', label: 'Minutes (first)', value: 45, min: 0, show: function (v) { return v.mode !== 'gap'; } }, { id: 's1', type: 'number', label: 'Seconds (first)', value: 0, min: 0, show: function (v) { return v.mode !== 'gap'; } },
      { id: 'h2', type: 'number', label: 'Hours (second)', value: 1, min: 0, show: function (v) { return v.mode !== 'gap'; } }, { id: 'm2', type: 'number', label: 'Minutes (second)', value: 50, min: 0, show: function (v) { return v.mode !== 'gap'; } }, { id: 's2', type: 'number', label: 'Seconds (second)', value: 0, min: 0, show: function (v) { return v.mode !== 'gap'; } },
      { id: 't1', type: 'time', label: 'Start time', value: '09:00', show: function (v) { return v.mode === 'gap'; } }, { id: 't2', type: 'time', label: 'End time', value: '17:30', show: function (v) { return v.mode === 'gap'; } }
    ],
    run: function (v) {
      var secs;
      if (v.mode === 'gap') {
        if (!v.t1 || !v.t2) return null;
        var p = function (t) { var a = t.split(':'); return (+a[0]) * 3600 + (+a[1]) * 60 + (+(a[2] || 0)); };
        secs = p(v.t2) - p(v.t1); if (secs < 0) secs += 86400;
      } else {
        var z = function (x) { return isNaN(x) ? 0 : x; };
        var a = z(v.h1) * 3600 + z(v.m1) * 60 + z(v.s1), b = z(v.h2) * 3600 + z(v.m2) * 60 + z(v.s2);
        secs = v.mode === 'add' ? a + b : a - b;
        if (secs < 0) return { error: 'The result would be negative. Make the first duration the larger one.' };
      }
      secs = Math.round(secs);
      var hh = Math.floor(secs / 3600), mm = Math.floor(secs % 3600 / 60), ss = secs % 60;
      return { stats: [['Result', hh + 'h ' + mm + 'm ' + ss + 's'], ['Decimal hours', r(secs / 3600, 4)], ['Total minutes', r(secs / 60, 2)], ['Total seconds', secs.toLocaleString('en-US')]] };
    }
  });

  /* ---------- Pregnancy due date ---------- */
  tool({
    id: 'pregnancy-due-date-calculator', cat: 'calc',
    name: 'Pregnancy Due Date Calculator',
    desc: 'Estimate your due date from the first day of your last period, with the current week and trimester dates.',
    kw: ['due date', 'pregnancy calculator', 'edd', 'gestational age', 'trimester calculator'],
    about: 'Naegele’s rule estimates the due date as 280 days (40 weeks) after the first day of the last menstrual period, adjusted if your cycle is longer or shorter than 28 days. Only about 5 percent of babies arrive on the estimated date, and a dating ultrasound from your doctor or midwife is more precise. This tool is an estimate for planning and is not medical advice.',
    howto: ['Enter the first day of your last period.', 'Adjust the average cycle length if it is not 28 days.', 'Read the due date, current week and trimester boundaries.'],
    faq: [{ q: 'How accurate is the due date?', a: 'It is a good guide, but most births happen between 37 and 42 weeks. Your care provider may revise the date after an ultrasound.' }, { q: 'What if I know the conception date?', a: 'Subtract 14 days from the conception date and enter that as the last period date.' }],
    fields: [{ id: 'lmp', type: 'date', label: 'First day of last period', value: '' }, { id: 'cl', type: 'number', label: 'Average cycle length', unit: 'days', value: 28, min: 20, max: 45, step: 1 }],
    run: function (v) {
      var l = pd(v.lmp); if (!l) return null;
      if (isNaN(v.cl) || v.cl < 20 || v.cl > 45) return { error: 'Cycle length should be between 20 and 45 days.' };
      var adj = (v.cl - 28) * DAY, due = new Date(l.getTime() + 280 * DAY + adj);
      var now = pd(todayStr()), ga = Math.floor((now - (l.getTime() + adj)) / DAY);
      var add = function (d) { return fmtDate(new Date(l.getTime() + adj + d * DAY), false); };
      var parts = [{ stats: [['Estimated due date', fmtDate(due)], ['Gestational age today', ga >= 0 && ga <= 294 ? Math.floor(ga / 7) + ' weeks, ' + ga % 7 + ' days' : ga < 0 ? 'Not started yet' : 'Past 42 weeks']] }, { table: { head: ['Milestone', 'Date'], rows: [['End of first trimester (13 weeks)', add(91)], ['End of second trimester (27 weeks)', add(189)], ['Full term begins (37 weeks)', add(259)], ['Due date (40 weeks)', add(280)]] } }];
      return { parts: parts };
    }
  });

  /* ---------- Fraction ---------- */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function parseFrac(s) {
    s = String(s).trim(); if (!s) return null;
    var m = /^(-?)(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(s);
    if (m) { var w = m[2] ? +m[2] : 0, n = +m[3], d = +m[4]; if (d === 0) throw new Error('A denominator cannot be zero.'); var sg = m[1] ? -1 : 1; return [sg * (w * d + n), d]; }
    if (/^-?\d+$/.test(s)) return [parseInt(s, 10), 1];
    if (/^-?\d*\.\d+$/.test(s)) { var dec = s.split('.')[1].length; if (dec > 9) throw new Error('Too many decimal places.'); return [Math.round(parseFloat(s) * Math.pow(10, dec)), Math.pow(10, dec)]; }
    throw new Error('“' + s + '” is not a valid fraction. Use forms like 3/4, 1 1/2 or 0.25.');
  }
  tool({
    id: 'fraction-calculator', cat: 'calc',
    name: 'Fraction Calculator',
    desc: 'Add, subtract, multiply and divide fractions and mixed numbers, with simplified, mixed and decimal answers.',
    kw: ['fractions', 'add fractions', 'simplify fraction', 'mixed number calculator', 'divide fractions'],
    about: 'Type fractions as 3/4, mixed numbers as 1 1/2 or decimals such as 0.25. The calculator finds a common denominator where needed, reduces the answer by the greatest common divisor and shows it as an improper fraction, a mixed number and a decimal. Whole numbers work too, and invalid input or division by zero is reported clearly.',
    howto: ['Enter the first and second fraction.', 'Choose +, −, × or ÷.', 'Read the simplified result, the mixed number and the decimal value.'],
    faq: [{ q: 'How do I enter a mixed number?', a: 'Type the whole part, a space and then the fraction, for example 2 3/5.' }, { q: 'How is the answer simplified?', a: 'The numerator and denominator are divided by their greatest common divisor, so 6/8 becomes 3/4.' }],
    fields: [{ id: 'a', type: 'text', label: 'First fraction', value: '1/2', mono: true }, { id: 'op', type: 'select', label: 'Operation', options: [['+', 'Add (+)'], ['-', 'Subtract (−)'], ['*', 'Multiply (×)'], ['/', 'Divide (÷)']], value: '+' }, { id: 'b', type: 'text', label: 'Second fraction', value: '1/3', mono: true }],
    run: function (v) {
      var a = parseFrac(v.a), b = parseFrac(v.b); if (!a || !b) return null;
      var n, d;
      if (v.op === '+') { n = a[0] * b[1] + b[0] * a[1]; d = a[1] * b[1]; }
      else if (v.op === '-') { n = a[0] * b[1] - b[0] * a[1]; d = a[1] * b[1]; }
      else if (v.op === '*') { n = a[0] * b[0]; d = a[1] * b[1]; }
      else { if (b[0] === 0) return { error: 'You cannot divide by zero.' }; n = a[0] * b[1]; d = a[1] * b[0]; }
      if (d < 0) { n = -n; d = -d; }
      var g = gcd(n, d) || 1; n /= g; d /= g;
      var whole = Math.trunc(n / d), rem = Math.abs(n) % d;
      var mixed = d === 1 ? String(n) : whole === 0 ? n + '/' + d : whole + ' ' + rem + '/' + d;
      return { stats: [['Simplified', d === 1 ? String(n) : n + '/' + d], ['Mixed number', mixed], ['Decimal', r(n / d, 8)]] };
    }
  });

  /* ---------- Salary / hourly ---------- */
  tool({
    id: 'salary-hourly-converter', cat: 'calc',
    name: 'Salary to Hourly Converter',
    desc: 'Convert between hourly wage, weekly, monthly and yearly salary using your own hours per week and weeks per year.',
    kw: ['hourly to salary', 'salary to hourly', 'annual salary calculator', 'wage converter'],
    about: 'Enter any one pay figure and the tool fills in the others using your working pattern. The default of 40 hours a week and 52 weeks a year gives 2,080 hours a year, but you can enter fewer weeks to account for unpaid leave or fewer hours for part-time work. Results are gross amounts before tax and deductions.',
    howto: ['Choose which pay figure you know and enter it.', 'Set your hours per week and weeks per year.', 'Read the equivalent hourly, daily, weekly, monthly and yearly pay.'],
    faq: [{ q: 'Is this before or after tax?', a: 'Before. It converts the same gross pay into different time periods and does not apply tax.' }, { q: 'How is monthly pay calculated?', a: 'Yearly pay divided by 12.' }],
    fields: [CUR, { id: 'basis', type: 'select', label: 'I know my', options: [['h', 'Hourly pay'], ['w', 'Weekly pay'], ['m', 'Monthly pay'], ['y', 'Yearly pay']], value: 'h' }, { id: 'amt', type: 'number', label: 'Amount', value: 25, min: 0 }, { id: 'hpw', type: 'number', label: 'Hours per week', value: 40, min: 1, max: 100 }, { id: 'wpy', type: 'number', label: 'Weeks per year', value: 52, min: 1, max: 52 }],
    run: function (v) {
      if (!needNums(v, ['amt', 'hpw', 'wpy'])) return null;
      if (v.amt < 0 || v.hpw <= 0 || v.wpy <= 0 || v.wpy > 52) return { error: 'Use positive hours and 1 to 52 weeks.' };
      var hours = v.hpw * v.wpy, y = v.basis === 'h' ? v.amt * hours : v.basis === 'w' ? v.amt * v.wpy : v.basis === 'm' ? v.amt * 12 : v.amt;
      return { table: { head: ['Period', 'Gross pay'], rows: [['Hourly', money(y / hours, v.cur)], ['Daily (5-day week)', money(y / v.wpy / 5, v.cur)], ['Weekly', money(y / v.wpy, v.cur)], ['Monthly', money(y / 12, v.cur)], ['Yearly', money(y, v.cur)]] } };
    }
  });

  /* ---------- Marks percentage ---------- */
  tool({
    id: 'marks-percentage-calculator', cat: 'calc',
    name: 'Marks Percentage Calculator',
    desc: 'Convert exam marks to a percentage, add up subjects, and see the overall grade for a result sheet.',
    kw: ['percentage of marks', 'exam percentage', 'marks to percentage', 'result calculator'],
    about: 'List each subject with the marks obtained and the maximum marks, one per line, in the form 78/100. The calculator totals them, reports the overall percentage and assigns a letter grade using a common scale (A+ from 90 percent, A from 80, B from 70, C from 60, D from 50). Boards and universities set their own grade boundaries, so treat the letter as a guide.',
    howto: ['Enter one subject per line as obtained/maximum, for example 78/100.', 'Optionally add a name before the marks, like Math 78/100.', 'Read the total, the percentage and the grade.'],
    faq: [{ q: 'Can I use different maximums per subject?', a: 'Yes. Each line has its own maximum, for example 45/50 and 88/100, and the totals are added together.' }, { q: 'Are the grade bands official?', a: 'No. They are a common general scale. Check your board or institution for its own boundaries.' }],
    fields: [{ id: 'rows', type: 'textarea', label: 'Subjects (obtained/maximum, one per line)', rows: 6, value: 'English 78/100\nMath 92/100\nScience 45/50\nHistory 66/100', mono: true }],
    run: function (v) {
      var tot = 0, mx = 0, rows = [], bad = [];
      v.rows.split(/\r?\n/).forEach(function (line) {
        if (!line.trim()) return;
        var m = /(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/.exec(line);
        if (!m || +m[2] === 0 || +m[1] > +m[2] || +m[1] < 0) { bad.push(line.trim()); return; }
        tot += +m[1]; mx += +m[2];
        rows.push([line.replace(m[0], '').trim() || 'Subject ' + (rows.length + 1), m[1] + ' / ' + m[2], pct(+m[1] / +m[2] * 100)]);
      });
      if (!rows.length) return bad.length ? { error: 'Use the form 78/100 on each line.' } : null;
      var p = tot / mx * 100, g = p >= 90 ? 'A+' : p >= 80 ? 'A' : p >= 70 ? 'B' : p >= 60 ? 'C' : p >= 50 ? 'D' : 'F';
      var parts = [{ stats: [['Total', r(tot, 2) + ' / ' + r(mx, 2)], ['Percentage', pct(p)], ['Grade', g]] }, { table: { head: ['Subject', 'Marks', 'Percent'], rows: rows } }];
      if (bad.length) parts.push({ note: 'Skipped lines that did not look like obtained/maximum: ' + bad.slice(0, 5).join(' | '), kind: 'info' });
      return { parts: parts };
    }
  });

  /* ---------- GPA (custom UI) ---------- */
  var GP = [['A+', 4], ['A', 4], ['A-', 3.7], ['B+', 3.3], ['B', 3], ['B-', 2.7], ['C+', 2.3], ['C', 2], ['C-', 1.7], ['D+', 1.3], ['D', 1], ['F', 0]];
  tool({
    id: 'gpa-calculator', cat: 'calc',
    name: 'GPA Calculator',
    desc: 'Calculate your semester GPA and cumulative GPA on a 4.0 scale from course grades and credit hours.',
    kw: ['gpa', 'grade point average', 'cgpa calculator', 'college gpa', 'semester gpa'],
    about: 'GPA is the credit-weighted average of grade points: multiply each course’s grade points by its credit hours, add them up and divide by total credits. This tool uses the common US 4.0 scale with plus and minus grades. Add your previous GPA and credits to see a cumulative figure. Universities differ on whether A+ counts as 4.0 or 4.3, so confirm with your registrar.',
    howto: ['Add a row for each course and pick the grade and credit hours.', 'Optionally enter your previous GPA and completed credits.', 'Read the semester and cumulative GPA below the table.'],
    faq: [{ q: 'How is GPA calculated?', a: 'Sum of (grade points x credits) divided by the sum of credits. An A (4.0) in 3 credits and a B (3.0) in 4 credits gives (12 + 12) / 7 = 3.43.' }, { q: 'Does it work for a percentage-based system?', a: 'No. It is for letter grades on a 4.0 scale. For percentage marks use the marks percentage calculator.' }],
    init: function (root, h) {
      var rows = [], body = h.el('div', { class: 'gpa-rows', style: { display: 'grid', gap: '10px' } }), out = h.el('div', { class: 'result' });
      function addRow(name, grade, credits) {
        var nm = h.el('input', { type: 'text', placeholder: 'Course name (optional)', 'aria-label': 'Course name' }); nm.value = name || '';
        var gr = h.el('select', { 'aria-label': 'Grade' }, GP.map(function (g) { return h.el('option', { value: g[1], text: g[0] + ' (' + g[1].toFixed(1) + ')' }); })); gr.value = grade != null ? grade : 4;
        var cr = h.el('input', { type: 'number', min: '0', max: '20', step: '0.5', value: credits != null ? credits : 3, 'aria-label': 'Credit hours', inputmode: 'decimal' });
        var row = { nm: nm, gr: gr, cr: cr };
        var del = h.btn('✕', function () { rows.splice(rows.indexOf(row), 1); row.el.remove(); update(); }, 'icon danger'); del.setAttribute('aria-label', 'Remove course');
        row.el = h.el('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,1.2fr) minmax(0,.8fr) auto', gap: '8px', alignItems: 'center' } }, nm, gr, cr, del);
        [nm, gr, cr].forEach(function (e) { e.addEventListener('input', update); e.addEventListener('change', update); });
        rows.push(row); body.appendChild(row.el);
      }
      var prevG = h.field({ id: 'pg', type: 'number', label: 'Previous cumulative GPA (optional)', min: 0, max: 4.3, step: 0.01 }, update);
      var prevC = h.field({ id: 'pc', type: 'number', label: 'Previous credits completed (optional)', min: 0, step: 0.5 }, update);
      function update() {
        var pts = 0, cred = 0;
        rows.forEach(function (r0) { var c = parseFloat(r0.cr.value); if (isFinite(c) && c > 0) { pts += c * parseFloat(r0.gr.value); cred += c; } });
        if (!cred) { h.renderResult({ note: 'Add at least one course with credit hours above 0.', kind: 'info' }, out); return; }
        var stats = [['Semester GPA', (pts / cred).toFixed(2)], ['Semester credits', cred]];
        var pg = prevG.get(), pc = prevC.get();
        if (isFinite(pg) && isFinite(pc) && pc > 0) {
          if (pg < 0 || pg > 4.3) { h.renderResult({ error: 'Previous GPA should be between 0 and 4.3.' }, out); return; }
          stats.push(['Cumulative GPA', ((pts + pg * pc) / (cred + pc)).toFixed(2)], ['Total credits', cred + pc]);
        }
        h.renderResult({ stats: stats }, out, { download: false });
      }
      root.appendChild(body);
      root.appendChild(h.el('div', { class: 'actions' }, h.btn('+ Add course', function () { addRow('', 4, 3); update(); }, 'ghost')));
      root.appendChild(h.el('div', { class: 'form', style: { marginTop: '16px' } }, prevG.wrap, prevC.wrap));
      root.appendChild(h.el('div', { style: { marginTop: '16px' } }, out));
      addRow('Course 1', 4, 3); addRow('Course 2', 3, 4); addRow('Course 3', 3.7, 3);
      update();
    }
  });

  /* ---------- Scientific calculator (own parser, no eval) ---------- */
  function sciEval(src, deg) {
    var pos = 0, s = src.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt');
    function peek() { return s[pos]; }
    function fail(m) { throw new Error(m); }
    function toRad(x) { return deg ? x * Math.PI / 180 : x; }
    function fromRad(x) { return deg ? x * 180 / Math.PI : x; }
    var F = {
      sin: function (x) { var v = Math.sin(toRad(x)); return deg && Math.abs(v) < 1e-15 ? 0 : v; }, cos: function (x) { var v = Math.cos(toRad(x)); return deg && Math.abs(v) < 1e-15 ? 0 : v; },
      tan: function (x) { if (deg && Math.abs(((x % 180) + 180) % 180 - 90) < 1e-12) fail('tan is undefined here'); return Math.tan(toRad(x)); },
      asin: function (x) { if (x < -1 || x > 1) fail('asin needs a value between -1 and 1'); return fromRad(Math.asin(x)); }, acos: function (x) { if (x < -1 || x > 1) fail('acos needs a value between -1 and 1'); return fromRad(Math.acos(x)); }, atan: function (x) { return fromRad(Math.atan(x)); },
      ln: function (x) { if (x <= 0) fail('ln needs a positive number'); return Math.log(x); }, log: function (x) { if (x <= 0) fail('log needs a positive number'); return Math.log10(x); },
      sqrt: function (x) { if (x < 0) fail('Cannot take the square root of a negative number'); return Math.sqrt(x); }, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp,
      fact: function (x) { if (x < 0 || x !== Math.floor(x) || x > 170) fail('Factorial needs a whole number from 0 to 170'); var f = 1; for (var i = 2; i <= x; i++) f *= i; return f; }
    };
    function expr() { var v = term(); while (peek() === '+' || peek() === '-') { var op = s[pos++]; var t = term(); v = op === '+' ? v + t : v - t; } return v; }
    function term() { var v = unary(); while (peek() === '*' || peek() === '/' || peek() === '%') { var op = s[pos++]; var t = unary(); if (op === '*') v *= t; else if (op === '/') { if (t === 0) fail('Division by zero'); v /= t; } else { if (t === 0) fail('Division by zero'); v %= t; } } return v; }
    function unary() { if (peek() === '-') { pos++; return -unary(); } if (peek() === '+') { pos++; return unary(); } return power(); }
    function power() { var b = postfix(); if (peek() === '^') { pos++; var e = unary(); return Math.pow(b, e); } return b; }
    function postfix() { var v = atom(); while (peek() === '!') { pos++; v = F.fact(v); } while (peek() === '%' && !/[\d(a-z.]/.test(s[pos + 1] || '')) { pos++; v = v / 100; } return v; }
    function atom() {
      var c = peek();
      if (c === '(') { pos++; var v = expr(); if (peek() !== ')') fail('Missing closing parenthesis'); pos++; return v; }
      var m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(pos));
      if (m) { pos += m[0].length; return parseFloat(m[0]); }
      m = /^[a-z]+/.exec(s.slice(pos));
      if (m) {
        var name = m[0]; pos += name.length;
        if (name === 'pi') return Math.PI; if (name === 'e') return Math.E;
        if (F[name]) { if (peek() !== '(') fail('Use ' + name + '( … )'); pos++; var a = expr(); if (peek() !== ')') fail('Missing closing parenthesis'); pos++; return F[name](a); }
        fail('Unknown name “' + name + '”');
      }
      if (c === undefined) fail('Expression ended unexpectedly');
      fail('Unexpected “' + c + '”');
    }
    if (!s) return null;
    var res = expr();
    if (pos < s.length) fail('Unexpected “' + s[pos] + '”');
    if (!isFinite(res)) fail('The result is too large or undefined');
    return res;
  }
  tool({
    id: 'scientific-calculator', cat: 'calc',
    name: 'Scientific Calculator',
    desc: 'A full scientific calculator with trigonometry, logarithms, powers, roots and factorials. Type or tap, degrees or radians.',
    kw: ['scientific calculator', 'online calculator', 'trigonometry calculator', 'sin cos tan', 'log calculator'],
    about: 'Type an expression such as sin(30)+2^3 or use the buttons. It follows standard operator precedence, supports parentheses, constants pi and e, functions sin, cos, tan, asin, acos, atan, ln, log, sqrt, cbrt, abs, exp and fact, and the postfix factorial (!). Switch between degrees and radians for trigonometry. Expressions are parsed by a built-in parser and never executed as code.',
    howto: ['Type an expression or tap the buttons.', 'Choose degrees or radians for trig functions.', 'Press = or Enter to see the result. Press Ans to reuse the last answer.'],
    faq: [{ q: 'Does ^ mean power?', a: 'Yes. 2^10 is 1024. Powers are evaluated right to left, so 2^3^2 is 2^9.' }, { q: 'Why does sin(180) show 0 and not 1.2e-16?', a: 'In degree mode tiny floating-point residue is cleaned up for exact angles. In radian mode you may see very small non-zero values because of floating-point arithmetic.' }],
    init: function (root, h) {
      var deg = true, ans = 0, hist = [];
      var input = h.el('input', { type: 'text', class: 'mono', 'aria-label': 'Expression', placeholder: 'e.g. sin(30) + 2^3', autocomplete: 'off', inputmode: 'text', style: { fontSize: '1.2rem', minHeight: '54px' } });
      var out = h.el('div', { class: 'big-out', 'aria-live': 'polite', text: '0' });
      var err = h.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var histEl = h.el('div', { class: 'hint', style: { maxHeight: '120px', overflow: 'auto' } });
      function calc() {
        err.hidden = true;
        try {
          var v = sciEval(input.value, deg);
          if (v === null) return;
          ans = v; var txt = String(parseFloat(v.toPrecision(14))); out.textContent = txt;
          hist.unshift(input.value + ' = ' + txt); hist = hist.slice(0, 8); histEl.textContent = hist.join('   •   ');
        } catch (e) { err.textContent = e.message; err.hidden = false; }
      }
      function ins(t) { var st = input.selectionStart == null ? input.value.length : input.selectionStart, en = input.selectionEnd == null ? st : input.selectionEnd; input.value = input.value.slice(0, st) + t + input.value.slice(en); var p = st + t.length; input.focus(); try { input.setSelectionRange(p, p); } catch (e) { /* ignore */ } }
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); calc(); } });
      var keys = [['sin(', 'sin'], ['cos(', 'cos'], ['tan(', 'tan'], ['ln(', 'ln'], ['log(', 'log'], ['asin(', 'sin⁻¹'], ['acos(', 'cos⁻¹'], ['atan(', 'tan⁻¹'], ['sqrt(', '√'], ['^', 'xʸ'], ['(', '('], [')', ')'], ['!', 'n!'], ['pi', 'π'], ['e', 'e'], ['7', '7'], ['8', '8'], ['9', '9'], ['/', '÷'], ['%', '%'], ['4', '4'], ['5', '5'], ['6', '6'], ['*', '×'], ['exp(', 'eˣ'], ['1', '1'], ['2', '2'], ['3', '3'], ['-', '−'], ['abs(', '|x|'], ['0', '0'], ['.', '.'], ['ANS', 'Ans'], ['+', '+'], ['cbrt(', '∛']];
      var grid = h.el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', marginTop: '14px' } });
      keys.forEach(function (k) { grid.appendChild(h.btn(k[1], function () { ins(k[0] === 'ANS' ? String(ans) : k[0]); }, 'ghost')); });
      var degBtn = h.btn('Degrees', function () { deg = !deg; degBtn.textContent = deg ? 'Degrees' : 'Radians'; degBtn.setAttribute('aria-pressed', String(!deg)); }, 'sm');
      var ctl = h.el('div', { class: 'actions' }, h.btn('=', calc, 'primary'), degBtn, h.btn('⌫', function () { input.value = input.value.slice(0, -1); input.focus(); }, 'ghost sm'), h.btn('Clear', function () { input.value = ''; out.textContent = '0'; err.hidden = true; input.focus(); }, 'ghost sm'));
      root.appendChild(input); root.appendChild(err); root.appendChild(out); root.appendChild(ctl); root.appendChild(grid); root.appendChild(h.el('div', { style: { marginTop: '12px' } }, histEl));
      root._sci = { eval: sciEval };
    }
  });
})();
