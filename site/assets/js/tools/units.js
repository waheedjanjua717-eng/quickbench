/* Unit converters: data-driven. Each group has a base unit; factor = how many base units in 1 of this unit. */
(function () {
  'use strict';
  var tool = window.ToolHub.tool;

  function fmt(n) {
    if (!isFinite(n)) return '-';
    if (n === 0) return '0';
    var a = Math.abs(n);
    if (a >= 1e15 || a < 1e-9) return n.toExponential(6).replace(/\.?0+e/, 'e');
    var s = parseFloat(n.toPrecision(12));
    return s.toLocaleString('en-US', { maximumFractionDigits: 10 });
  }

  function converter(g) {
    var opts = g.units.map(function (u) { return [u[0], u[1]]; });
    var byId = {};
    g.units.forEach(function (u) { byId[u[0]] = u; });
    var toBase = g.toBase || function (v, u) { return v * byId[u][2]; };
    var fromBase = g.fromBase || function (v, u) { return v / byId[u][2]; };
    tool({
      id: g.id, cat: 'units', featured: !!g.featured,
      name: g.name, desc: g.desc, kw: g.kw, about: g.about, howto: g.howto, faq: g.faq, related: g.related,
      fields: [
        { id: 'v', type: 'number', label: 'Value', value: g.defVal != null ? g.defVal : 1 },
        { id: 'from', type: 'select', label: 'From', options: opts, value: g.from },
        { id: 'to', type: 'select', label: 'To', options: opts, value: g.to }
      ],
      run: function (v) {
        if (isNaN(v.v)) return null;
        if (g.min != null && v.v < g.min) return { error: g.minMsg || 'Value is below the physical minimum.' };
        var base = toBase(v.v, v.from);
        var res = fromBase(base, v.to);
        var rows = g.units.map(function (u) { return [u[1], fmt(fromBase(base, u[0]))]; });
        return { parts: [
          { html: '<div class="big-out">' + fmt(res) + ' <span style="font-size:.5em;color:var(--muted)">' + byId[v.to][1].replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span></div>' },
          { note: fmt(v.v) + ' ' + byId[v.from][1] + ' = ' + fmt(res) + ' ' + byId[v.to][1], kind: 'info' },
          { title: 'All ' + g.noun + ' units', table: { head: ['Unit', 'Value'], rows: rows } }
        ] };
      },
      init: function (root, h) {
        var form = h.form([
          { id: 'v', type: 'number', label: 'Value', value: g.defVal != null ? g.defVal : 1 },
          { id: 'from', type: 'select', label: 'From', options: opts, value: g.from },
          { id: 'to', type: 'select', label: 'To', options: opts, value: g.to }
        ], h.debounce(update, 60));
        var out = h.el('div', { class: 'result' });
        var swap = h.btn('⇄ Swap units', function () {
          var a = form.fields.from.get(), b = form.fields.to.get();
          form.fields.from.set(b); form.fields.to.set(a); update();
        }, 'ghost sm');
        root.appendChild(form.el);
        root.appendChild(h.el('div', { class: 'actions' }, swap));
        root.appendChild(h.el('div', { style: { marginTop: '16px' } }, out));
        function update() {
          var v = form.values();
          try { h.renderResult(window.ToolHub.byId[g.id].run(v), out, { download: false }); } catch (e) { h.renderResult({ error: e.message }, out); }
        }
        update();
      }
    });
  }

  /* ---------- groups ---------- */
  converter({
    id: 'length-converter', name: 'Length Converter', noun: 'length', featured: true, from: 'm', to: 'ft', defVal: 1,
    desc: 'Convert between meters, kilometers, miles, feet, inches, yards and more length units instantly.',
    kw: ['meters to feet', 'km to miles', 'inches to cm', 'length conversion', 'feet to meters'],
    units: [['mm', 'Millimeters (mm)', 0.001], ['cm', 'Centimeters (cm)', 0.01], ['m', 'Meters (m)', 1], ['km', 'Kilometers (km)', 1000], ['in', 'Inches (in)', 0.0254], ['ft', 'Feet (ft)', 0.3048], ['yd', 'Yards (yd)', 0.9144], ['mi', 'Miles (mi)', 1609.344], ['nmi', 'Nautical miles', 1852], ['um', 'Micrometers (µm)', 1e-6], ['nm', 'Nanometers (nm)', 1e-9], ['ly', 'Light years', 9460730472580800]],
    about: 'The international yard and pound agreement of 1959 fixed one inch at exactly 25.4 millimetres, and every imperial length unit here is derived from that definition, so a foot is exactly 0.3048 m and a mile exactly 1,609.344 m. The converter works through meters, which keeps results consistent in both directions and shows every other unit at the same time.',
    howto: ['Type the number you want to convert.', 'Choose the unit you have in From and the unit you want in To.', 'Read the result, or scroll to the table to see the value in every length unit. Use Swap to reverse the direction.'],
    faq: [{ q: 'How many feet are in a meter?', a: 'One meter is about 3.28084 feet. Going the other way, one foot is exactly 0.3048 meters.' }, { q: 'Is a nautical mile the same as a mile?', a: 'No. A nautical mile is exactly 1,852 meters, about 1.15 statute miles, and is used in sea and air navigation.' }]
  });
  converter({
    id: 'weight-converter', name: 'Weight and Mass Converter', noun: 'weight', from: 'kg', to: 'lb', defVal: 1,
    desc: 'Convert kilograms, grams, pounds, ounces, stones and tonnes. Handy for recipes, shipping and fitness.',
    kw: ['kg to lbs', 'pounds to kg', 'ounces to grams', 'weight conversion', 'stone to kg'],
    units: [['mg', 'Milligrams (mg)', 1e-6], ['g', 'Grams (g)', 0.001], ['kg', 'Kilograms (kg)', 1], ['t', 'Metric tonnes (t)', 1000], ['oz', 'Ounces (oz)', 0.028349523125], ['lb', 'Pounds (lb)', 0.45359237], ['st', 'Stone (st)', 6.35029318], ['ust', 'US short tons', 907.18474], ['ukt', 'UK long tons', 1016.0469088], ['ct', 'Carats (ct)', 0.0002], ['tola', 'Tola', 0.01166375]],
    about: 'The avoirdupois pound is defined as exactly 0.45359237 kilograms, and one ounce is one sixteenth of that. Strictly speaking kilograms measure mass rather than weight, but everyday scales and recipes use the words interchangeably. The tola, still used for gold in South Asia, is listed at 11.66375 grams.',
    howto: ['Enter the amount.', 'Pick the starting unit and the target unit.', 'Read the converted value or compare all units in the table below.'],
    faq: [{ q: 'How many pounds is one kilogram?', a: 'One kilogram is about 2.20462 pounds. One pound is exactly 0.45359237 kilograms.' }, { q: 'What is the difference between a short ton and a tonne?', a: 'A US short ton is 2,000 pounds (907.18 kg). A metric tonne is 1,000 kg (about 2,204.6 pounds).' }]
  });
  converter({
    id: 'temperature-converter', name: 'Temperature Converter', noun: 'temperature', from: 'c', to: 'f', defVal: 25,
    desc: 'Convert Celsius, Fahrenheit, Kelvin and Rankine temperatures with the exact formulas.',
    kw: ['celsius to fahrenheit', 'fahrenheit to celsius', 'kelvin converter', 'temperature conversion'],
    units: [['c', 'Celsius (°C)', 1], ['f', 'Fahrenheit (°F)', 1], ['k', 'Kelvin (K)', 1], ['r', 'Rankine (°R)', 1]],
    min: null,
    toBase: function (v, u) { return u === 'c' ? v : u === 'f' ? (v - 32) * 5 / 9 : u === 'k' ? v - 273.15 : (v - 491.67) * 5 / 9; },
    fromBase: function (c, u) { return u === 'c' ? c : u === 'f' ? c * 9 / 5 + 32 : u === 'k' ? c + 273.15 : (c + 273.15) * 9 / 5; },
    about: 'Temperature scales do not share a common zero, so conversion needs a formula rather than a single multiplier: Fahrenheit equals Celsius times 9/5 plus 32, and Kelvin equals Celsius plus 273.15. Absolute zero is -273.15 °C, -459.67 °F and 0 K, and values below it are rejected.',
    howto: ['Type the temperature.', 'Select the scale you are starting from and the scale you want.', 'Read the result and the full table of equivalent readings.'],
    faq: [{ q: 'What is 0 degrees Celsius in Fahrenheit?', a: '0 °C is exactly 32 °F, the freezing point of water. 100 °C is 212 °F, the boiling point at sea level.' }, { q: 'Can a temperature be below absolute zero?', a: 'No. Absolute zero (0 K, -273.15 °C) is the lowest possible temperature, so the converter shows an error for anything colder.' }]
  });
  /* wrap temperature run to enforce absolute zero */
  (function () {
    var t = window.ToolHub.byId['temperature-converter'];
    var orig = t.run;
    t.run = function (v) {
      if (isNaN(v.v)) return null;
      var c = v.from === 'c' ? v.v : v.from === 'f' ? (v.v - 32) * 5 / 9 : v.from === 'k' ? v.v - 273.15 : (v.v - 491.67) * 5 / 9;
      if (c < -273.15 - 1e-9) return { error: 'That is below absolute zero (-273.15 °C), which cannot be reached.' };
      return orig(v);
    };
  })();
  converter({
    id: 'area-converter', name: 'Area Converter', noun: 'area', from: 'm2', to: 'ft2', defVal: 1,
    desc: 'Convert square meters, square feet, acres, hectares, marla, kanal and more area units.',
    kw: ['square feet to square meters', 'acre to hectare', 'marla to square feet', 'kanal converter', 'area conversion'],
    units: [['mm2', 'Square millimeters', 1e-6], ['cm2', 'Square centimeters', 1e-4], ['m2', 'Square meters (m²)', 1], ['km2', 'Square kilometers (km²)', 1e6], ['in2', 'Square inches', 0.00064516], ['ft2', 'Square feet (ft²)', 0.09290304], ['yd2', 'Square yards', 0.83612736], ['ac', 'Acres', 4046.8564224], ['ha', 'Hectares (ha)', 10000], ['mi2', 'Square miles', 2589988.110336], ['marla', 'Marla (Pakistan, 272.25 ft²)', 25.2928526], ['kanal', 'Kanal (20 marla)', 505.857052]],
    about: 'Land is measured in different units around the world. Pakistan and India commonly use the marla and kanal, where one marla is 272.25 square feet (25.29 m²) and one kanal is 20 marla. Regional definitions vary, so check local records for legal transactions. Acres and hectares are linked through the exact figure of 4,046.8564224 m² per acre.',
    howto: ['Enter the area value.', 'Choose the unit it is in, and the unit to convert to.', 'Use the table to compare the same area in every unit.'],
    faq: [{ q: 'How many square feet are in a marla?', a: 'In the standard Pakistani definition used here, one marla is 272.25 square feet. Some regions use slightly different marla sizes.' }, { q: 'How many acres is a hectare?', a: 'One hectare is about 2.47105 acres, and one acre is about 0.404686 hectares.' }]
  });
  converter({
    id: 'volume-converter', name: 'Volume Converter', noun: 'volume', from: 'l', to: 'galus', defVal: 1,
    desc: 'Convert liters, milliliters, US and UK gallons, cups, pints, quarts and cubic meters.',
    kw: ['liters to gallons', 'ml to cups', 'cups to ml', 'volume conversion', 'gallon converter'],
    units: [['ml', 'Milliliters (ml)', 0.001], ['l', 'Liters (L)', 1], ['m3', 'Cubic meters (m³)', 1000], ['tsp', 'Teaspoons (US)', 0.00492892159375], ['tbsp', 'Tablespoons (US)', 0.01478676478125], ['floz', 'Fluid ounces (US)', 0.0295735295625], ['cup', 'Cups (US)', 0.2365882365], ['pt', 'Pints (US)', 0.473176473], ['qt', 'Quarts (US)', 0.946352946], ['galus', 'Gallons (US)', 3.785411784], ['galuk', 'Gallons (UK)', 4.54609], ['in3', 'Cubic inches', 0.016387064], ['ft3', 'Cubic feet', 28.316846592]],
    about: 'US and UK customary volumes share names but not sizes: a US gallon is 3.785411784 liters while an imperial (UK) gallon is 4.54609 liters, about 20 percent larger. Cooking units here use the US legal definitions, so one US cup is 236.588 ml. Always check which gallon or cup a recipe or fuel figure is quoting.',
    howto: ['Enter the volume.', 'Select From and To units.', 'Compare all units in the table, noting US versus UK gallons.'],
    faq: [{ q: 'How many ml are in a cup?', a: 'A US cup is 236.588 ml. A metric cup used in Australia and the UK for cooking is 250 ml.' }, { q: 'How many liters are in a US gallon?', a: 'A US gallon is exactly 3.785411784 liters. An imperial gallon is 4.54609 liters.' }]
  });
  converter({
    id: 'speed-converter', name: 'Speed Converter', noun: 'speed', from: 'kmh', to: 'mph', defVal: 100,
    desc: 'Convert km/h, mph, meters per second, knots and Mach speeds in one step.',
    kw: ['kmh to mph', 'mph to kmh', 'knots to km/h', 'm/s to km/h', 'speed conversion'],
    units: [['ms', 'Meters per second (m/s)', 1], ['kmh', 'Kilometers per hour (km/h)', 1 / 3.6], ['mph', 'Miles per hour (mph)', 0.44704], ['fps', 'Feet per second (ft/s)', 0.3048], ['kn', 'Knots (kn)', 0.514444444444], ['mach', 'Mach (at sea level, 15 °C)', 340.29], ['c', 'Speed of light', 299792458]],
    about: 'Road signs use km/h in most countries and mph in the United States and United Kingdom. One mile per hour is exactly 0.44704 m/s, and a knot is one nautical mile per hour (1.852 km/h). Mach depends on air temperature and altitude; the value here assumes standard sea-level conditions of about 340.29 m/s.',
    howto: ['Enter a speed.', 'Select the unit it is in, and the unit you need.', 'Check the table for every other unit.'],
    faq: [{ q: 'How do I convert km/h to mph?', a: 'Multiply by 0.621371. For example 100 km/h is about 62.14 mph.' }, { q: 'Why is Mach not a fixed speed?', a: 'Mach is a ratio to the local speed of sound, which falls as air gets colder. The figure here uses sea-level standard air.' }]
  });
  converter({
    id: 'time-converter', name: 'Time Converter', noun: 'time', from: 'h', to: 'min', defVal: 1,
    desc: 'Convert seconds, minutes, hours, days, weeks, months and years with clear, exact ratios.',
    kw: ['hours to minutes', 'days to hours', 'seconds to hours', 'time conversion', 'weeks to days'],
    units: [['ms', 'Milliseconds', 0.001], ['s', 'Seconds', 1], ['min', 'Minutes', 60], ['h', 'Hours', 3600], ['d', 'Days', 86400], ['wk', 'Weeks', 604800], ['mo', 'Months (30.4375 days)', 2629800], ['yr', 'Years (365.25 days)', 31557600], ['dec', 'Decades', 315576000], ['cent', 'Centuries', 3155760000]],
    about: 'Seconds, minutes, hours, days and weeks convert exactly. Months and years do not have a fixed length, so this tool uses the average Julian year of 365.25 days and a month of one twelfth of that, 30.4375 days. For calendar-exact differences between two dates, use the date difference calculator instead.',
    howto: ['Enter the amount of time.', 'Choose the starting and target unit.', 'Read the answer and the table of all time units.'],
    faq: [{ q: 'How many seconds are in a day?', a: 'There are 86,400 seconds in a day (24 x 60 x 60), ignoring rare leap seconds.' }, { q: 'Why is a month 30.4375 days?', a: 'It is the average month length over a 365.25-day year. Real months range from 28 to 31 days.' }]
  });
  converter({
    id: 'data-storage-converter', name: 'Data Storage Converter', noun: 'data', from: 'mb', to: 'gb', defVal: 1024,
    desc: 'Convert bits, bytes, KB, MB, GB and TB, in both decimal (1000) and binary (1024) units.',
    kw: ['mb to gb', 'gb to mb', 'kb to mb', 'bytes converter', 'data size converter', 'gib to gb'],
    units: [['bit', 'Bits', 0.125], ['b', 'Bytes (B)', 1], ['kb', 'Kilobytes (KB, 1000 B)', 1e3], ['mb', 'Megabytes (MB, 1000² B)', 1e6], ['gb', 'Gigabytes (GB, 1000³ B)', 1e9], ['tb', 'Terabytes (TB, 1000⁴ B)', 1e12], ['pb', 'Petabytes (PB)', 1e15], ['kib', 'Kibibytes (KiB, 1024 B)', 1024], ['mib', 'Mebibytes (MiB)', 1048576], ['gib', 'Gibibytes (GiB)', 1073741824], ['tib', 'Tebibytes (TiB)', 1099511627776]],
    about: 'Storage makers and network vendors use decimal prefixes where 1 GB is 1,000,000,000 bytes, while many operating systems report sizes in binary units where 1 GiB is 1,073,741,824 bytes. That gap is why a 500 GB drive shows up as roughly 465 GiB. Both systems are listed here with their correct names so you can convert between them without guessing.',
    howto: ['Enter the size.', 'Choose the unit it is in and the unit to convert to.', 'Watch for decimal (KB, MB) versus binary (KiB, MiB) units in the table.'],
    faq: [{ q: 'Is 1 GB 1000 MB or 1024 MB?', a: 'Under the SI standard 1 GB is 1000 MB. The 1024 relationship belongs to the gibibyte: 1 GiB is 1024 MiB. Windows often labels GiB values as GB.' }, { q: 'Why does my drive show less space than advertised?', a: 'The box uses decimal gigabytes but the operating system counts in binary gibibytes, so the displayed number is about 7 percent smaller.' }]
  });
  converter({
    id: 'energy-converter', name: 'Energy Converter', noun: 'energy', from: 'kwh', to: 'mj', defVal: 1,
    desc: 'Convert joules, kilojoules, calories, kilocalories, watt-hours, kWh, BTU and electronvolts.',
    kw: ['kwh to joules', 'calories to joules', 'kcal to kj', 'btu converter', 'energy conversion'],
    units: [['j', 'Joules (J)', 1], ['kj', 'Kilojoules (kJ)', 1000], ['mj', 'Megajoules (MJ)', 1e6], ['cal', 'Calories (cal, thermochemical)', 4.184], ['kcal', 'Kilocalories (kcal, food Calories)', 4184], ['wh', 'Watt-hours (Wh)', 3600], ['kwh', 'Kilowatt-hours (kWh)', 3.6e6], ['btu', 'BTU (International Table)', 1055.05585262], ['ftlb', 'Foot-pounds', 1.3558179483314], ['ev', 'Electronvolts (eV)', 1.602176634e-19]],
    about: 'The joule is the SI unit of energy. Food labels use the kilocalorie, written Calorie with a capital C, which is exactly 4.184 kJ in the thermochemical definition. Electricity bills are in kilowatt-hours, where one kWh equals 3.6 million joules. BTU and foot-pound are included for heating and mechanical work.',
    howto: ['Enter the energy value.', 'Pick the unit you have and the unit you want.', 'Use the table to see it in every unit, including food calories.'],
    faq: [{ q: 'How many kilojoules are in a kilocalorie?', a: 'One kilocalorie (the Calorie on food labels) is 4.184 kilojoules.' }, { q: 'How many joules are in a kWh?', a: 'One kilowatt-hour is exactly 3,600,000 joules (3.6 MJ).' }]
  });
  converter({
    id: 'pressure-converter', name: 'Pressure Converter', noun: 'pressure', from: 'bar', to: 'psi', defVal: 1,
    desc: 'Convert pascals, bar, psi, atmospheres, torr and mmHg for tyres, weather and engineering.',
    kw: ['psi to bar', 'bar to psi', 'kpa to psi', 'pressure conversion', 'atm to pascal', 'tyre pressure'],
    units: [['pa', 'Pascals (Pa)', 1], ['kpa', 'Kilopascals (kPa)', 1000], ['mpa', 'Megapascals (MPa)', 1e6], ['bar', 'Bar', 1e5], ['mbar', 'Millibar (hPa)', 100], ['psi', 'PSI (lbf/in²)', 6894.757293168], ['atm', 'Atmospheres (atm)', 101325], ['torr', 'Torr', 133.322368421], ['mmhg', 'mmHg', 133.322387415], ['inhg', 'Inches of mercury', 3386.389]],
    about: 'Pressure is force per area. The pascal is the SI unit, but tyre gauges often read psi or bar, weather maps use hectopascals or millibars, and blood pressure uses mmHg. A standard atmosphere is exactly 101,325 Pa, and one bar is 100,000 Pa, a little less than that.',
    howto: ['Type the pressure.', 'Select From and To.', 'Read the result or check the table for related units.'],
    faq: [{ q: 'How many psi is one bar?', a: 'One bar is about 14.5038 psi.' }, { q: 'Is gauge pressure different from absolute pressure?', a: 'Yes. Tyre gauges show pressure above the surrounding atmosphere. This converter only changes the unit, it does not add or subtract atmospheric pressure.' }]
  });
  converter({
    id: 'angle-converter', name: 'Angle Converter', noun: 'angle', from: 'deg', to: 'rad', defVal: 180,
    desc: 'Convert degrees, radians, gradians, arcminutes, arcseconds and full turns.',
    kw: ['degrees to radians', 'radians to degrees', 'gradians', 'angle conversion'],
    units: [['deg', 'Degrees (°)', 1], ['rad', 'Radians (rad)', 180 / Math.PI], ['grad', 'Gradians (gon)', 0.9], ['arcmin', 'Arcminutes (′)', 1 / 60], ['arcsec', 'Arcseconds (″)', 1 / 3600], ['turn', 'Turns (revolutions)', 360]],
    about: 'A full circle is 360 degrees, 2π radians (about 6.28319), 400 gradians or one turn. Radians are the natural unit in mathematics and programming because the sine and cosine functions in most languages expect them. Arcminutes and arcseconds are used in navigation, astronomy and surveying.',
    howto: ['Enter the angle.', 'Pick the unit it is in and the one you want.', 'Check the table for every other unit.'],
    faq: [{ q: 'How many degrees is one radian?', a: 'One radian is about 57.2958 degrees.' }, { q: 'What is 180 degrees in radians?', a: 'Exactly π radians, about 3.14159.' }]
  });
  converter({
    id: 'fuel-economy-converter', name: 'Fuel Economy Converter', noun: 'fuel economy', from: 'kml', to: 'mpgus', defVal: 15,
    desc: 'Convert km/l, l/100 km, miles per US gallon and miles per UK gallon for any car.',
    kw: ['km/l to mpg', 'mpg to l/100km', 'fuel consumption converter', 'mileage converter', 'kmpl to mpg'],
    units: [['kml', 'Kilometers per liter (km/l)', 1], ['l100', 'Liters per 100 km (L/100km)', 1], ['mpgus', 'Miles per US gallon (mpg US)', 1], ['mpguk', 'Miles per UK gallon (mpg UK)', 1]],
    toBase: function (v, u) { /* base: km per liter */ if (u === 'kml') return v; if (u === 'l100') return v === 0 ? Infinity : 100 / v; if (u === 'mpgus') return v * 1.609344 / 3.785411784; return v * 1.609344 / 4.54609; },
    fromBase: function (k, u) { if (u === 'kml') return k; if (u === 'l100') return k === 0 ? Infinity : 100 / k; if (u === 'mpgus') return k * 3.785411784 / 1.609344; return k * 4.54609 / 1.609344; },
    about: 'Fuel economy is expressed two opposite ways: distance per volume (km/l, mpg) where bigger is better, and volume per distance (L/100 km) where smaller is better. That inverse relationship is why the conversion is a division and not a multiplication. Miles per gallon also depends on which gallon is meant, since the UK gallon holds 20 percent more than the US one.',
    howto: ['Enter your fuel economy figure.', 'Select the unit it is in and the unit you want.', 'Compare the table to see all four common formats.'],
    faq: [{ q: 'How do I convert km/l to L/100 km?', a: 'Divide 100 by the km/l figure. 20 km/l is 5 L/100 km.' }, { q: 'Why do US and UK mpg differ?', a: 'The imperial gallon is 4.546 liters while the US gallon is 3.785 liters, so the same car gets a higher mpg figure in UK gallons.' }]
  });

  /* number base converter */
  tool({
    id: 'number-base-converter', cat: 'units',
    name: 'Number Base Converter',
    desc: 'Convert numbers between binary, octal, decimal, hexadecimal and any base from 2 to 36, with big-number support.',
    kw: ['binary to decimal', 'decimal to binary', 'hex to decimal', 'base converter', 'octal converter'],
    about: 'Computers store values in binary, programmers write them in hexadecimal and people read them in decimal. This tool parses a number in any base from 2 to 36 and shows it in all the common ones at once. It uses arbitrary precision integers, so values far beyond the usual 2^53 limit stay exact. Only whole numbers are supported.',
    howto: ['Type the number and choose the base it is written in.', 'Read the binary, octal, decimal and hex results.', 'Optionally pick a custom base from 2 to 36 for the extra output.'],
    faq: [{ q: 'Can I convert negative numbers or fractions?', a: 'Negative whole numbers work with a leading minus sign. Fractions are not supported.' }, { q: 'Which digits are valid?', a: 'Digits 0-9 then letters A-Z for values 10-35, in upper or lower case. Each digit must be smaller than the base.' }],
    fields: [
      { id: 'n', type: 'text', label: 'Number', value: '255', mono: true },
      { id: 'base', type: 'select', label: 'Input base', options: [['2', 'Binary (2)'], ['8', 'Octal (8)'], ['10', 'Decimal (10)'], ['16', 'Hexadecimal (16)'], ['36', 'Base 36']], value: '10' },
      { id: 'custom', type: 'number', label: 'Extra output base (2-36)', value: 32, min: 2, max: 36, step: 1 }
    ],
    run: function (v) {
      var s = v.n.trim().replace(/[\s_]/g, '');
      if (!s) return null;
      var base = parseInt(v.base, 10), neg = false;
      if (s[0] === '-') { neg = true; s = s.slice(1); } else if (s[0] === '+') s = s.slice(1);
      if (base === 16) s = s.replace(/^0x/i, ''); if (base === 2) s = s.replace(/^0b/i, ''); if (base === 8) s = s.replace(/^0o/i, '');
      if (!s) return { error: 'Enter a number.' };
      var big = 0n, B = BigInt(base);
      for (var i = 0; i < s.length; i++) {
        var d = parseInt(s[i], 36);
        if (isNaN(d) || d >= base) return { error: '“' + s[i] + '” is not a valid digit in base ' + base + '.' };
        big = big * B + BigInt(d);
      }
      if (neg) big = -big;
      var cb = Math.round(v.custom);
      var rows = [['Binary (2)', big.toString(2)], ['Octal (8)', big.toString(8)], ['Decimal (10)', big.toString(10)], ['Hexadecimal (16)', big.toString(16).toUpperCase()]];
      if (cb >= 2 && cb <= 36 && [2, 8, 10, 16].indexOf(cb) < 0) rows.push(['Base ' + cb, big.toString(cb).toUpperCase()]);
      return { table: { head: ['Base', 'Value'], rows: rows } };
    }
  });
})();
