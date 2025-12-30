/**
 * Precise Japan Tax Calculator (FY2025 / Reiwa 7 Basis)
 * Location: Tokyo (Kyokai Kempo Rates)
 * Status: Single, No Dependents, less than 40 years old
 */

const RATES = {
    // Tokyo Rates (FY2024/25) - Employee Share (50% of total)
    HEALTH_RATE: 0.0991 / 2,
    PENSION_RATE: 0.1830 / 2,

    // Employment Insurance (FY2025 rate: 0.55%)
    EMPLOYMENT_RATE: 0.0055,

    // Taxes
    INCOME_TAX_SURTAX: 1.021, // 2.1% Reconstruction Tax
    RESIDENCE_TAX_RATE: 0.10, // 6% Muni + 4% Pref
    RESIDENCE_PER_CAPITA: 5000 // ~3500 Muni + 1500 Pref (inc. Forest Tax)
};

const INCOME_TAX_BRACKETS = [
    { cap: 1950000, rate: 0.05, ded: 0 },
    { cap: 3300000, rate: 0.10, ded: 97500 },
    { cap: 6950000, rate: 0.20, ded: 427500 },
    { cap: 9000000, rate: 0.23, ded: 636000 },
    { cap: 18000000, rate: 0.33, ded: 1536000 },
    { cap: 40000000, rate: 0.40, ded: 2796000 },
    { cap: Infinity, rate: 0.45, ded: 4796000 }
];

// Standard Monthly Remuneration (SMR) Lookup
// Based on Tokyo Kyokai Kempo Table (FY2025)
// https://www.kyoukaikenpo.or.jp/~/media/Files/shared/hokenryouritu/r7/ippan/13tokyo.pdf
// Ranges are: [min, max) -> SMR
const SMR_TABLE = [
    { smr: 58000, limit: 63000 },
    { smr: 68000, limit: 73000 },
    { smr: 78000, limit: 83000 },
    { smr: 88000, limit: 93000 },     // Health Grade 4 (Pension Grade 1 starts here)
    { smr: 98000, limit: 101000 },
    { smr: 104000, limit: 107000 },
    { smr: 110000, limit: 114000 },
    { smr: 118000, limit: 122000 },
    { smr: 126000, limit: 130000 },
    { smr: 134000, limit: 138000 },
    { smr: 142000, limit: 146000 },
    { smr: 150000, limit: 155000 },
    { smr: 160000, limit: 165000 },
    { smr: 170000, limit: 175000 },
    { smr: 180000, limit: 185000 },
    { smr: 190000, limit: 195000 },
    { smr: 200000, limit: 210000 },
    { smr: 220000, limit: 230000 },
    { smr: 240000, limit: 250000 },
    { smr: 260000, limit: 270000 },
    { smr: 280000, limit: 290000 },
    { smr: 300000, limit: 310000 },
    { smr: 320000, limit: 330000 },
    { smr: 340000, limit: 350000 },
    { smr: 360000, limit: 370000 },
    { smr: 380000, limit: 395000 },
    { smr: 410000, limit: 425000 },
    { smr: 440000, limit: 455000 },
    { smr: 470000, limit: 485000 },
    { smr: 500000, limit: 515000 },
    { smr: 530000, limit: 545000 },
    { smr: 560000, limit: 575000 },
    { smr: 590000, limit: 605000 },
    { smr: 620000, limit: 635000 },
    { smr: 650000, limit: 665000 },   // Health Grade 35 (Pension Grade 32 Max)
    { smr: 680000, limit: 695000 },
    { smr: 710000, limit: 730000 },
    { smr: 750000, limit: 770000 },
    { smr: 790000, limit: 810000 },
    { smr: 830000, limit: 855000 },
    { smr: 880000, limit: 905000 },
    { smr: 930000, limit: 955000 },
    { smr: 980000, limit: 1005000 },
    { smr: 1030000, limit: 1055000 },
    { smr: 1090000, limit: 1115000 },
    { smr: 1150000, limit: 1175000 },
    { smr: 1210000, limit: 1235000 },
    { smr: 1270000, limit: 1295000 },
    { smr: 1330000, limit: 1355000 },
    { smr: 1390000, limit: Infinity } // Health Max
];

function getSMR(monthlySalary) {
    let smr = 0;

    // Find the correct SMR bracket
    for (const entry of SMR_TABLE) {
        if (monthlySalary < entry.limit) {
            smr = entry.smr;
            break;
        }
    }

    let healthBase = smr;
    let pensionBase = smr;

    // Apply Pension Caps (Grade 1 to 32)
    // Min: 88,000 (corresponds to Health Grade 4)
    if (pensionBase < 88000) pensionBase = 88000;

    // Max: 650,000 (corresponds to Health Grade 35)
    if (pensionBase > 650000) pensionBase = 650000;

    return { healthBase, pensionBase };
}

function calculateTax(annualIncome) {
    // 1. Social Insurance ("Shakai Hoken")
    // Assumption: Annual income is Base Salary paid over 12 months with no bonus
    const monthlyRaw = annualIncome / 12;
    const { healthBase, pensionBase } = getSMR(monthlyRaw);

    // Assume less than 40 age (no nursing insurance)
    let insurance = {
        health: 0,
        pension: 0,
        employment: 0
    };

    // Assumption: the person can be a dependent in case income is lower than this
    if (annualIncome >= 1300000) {
        insurance = {
            health: Math.floor(healthBase * RATES.HEALTH_RATE) * 12,
            pension: Math.floor(pensionBase * RATES.PENSION_RATE) * 12,
            employment: Math.floor(annualIncome * RATES.EMPLOYMENT_RATE), // employment insurance is applied to gross (not SMR)
        };
    }

    const totalSocIns = Object.values(insurance).reduce((a, b) => a + b, 0);

    // 2. Employment Income Deduction (2025 Reform Rules)
    let empDed = 0;
    const gross = annualIncome;

    if (gross <= 1900000) empDed = 650000;
    else if (gross <= 3600000) empDed = (gross * 0.30) + 80000;
    else if (gross <= 6600000) empDed = (gross * 0.20) + 440000;
    else if (gross <= 8500000) empDed = (gross * 0.10) + 1100000;
    else empDed = 1950000;

    // 3. Basic Deductions
    const netIncomeForBasicDed = gross - empDed; // Based on "shotoku" (employment income - employment deduction)

    // A. National Income Tax Basic Deduction
    let basicDedNat = 0;
    if (netIncomeForBasicDed <= 1320000) basicDedNat = 950000;
    else if (netIncomeForBasicDed <= 3360000) basicDedNat = 880000;
    else if (netIncomeForBasicDed <= 4890000) basicDedNat = 680000;
    else if (netIncomeForBasicDed <= 6550000) basicDedNat = 630000;
    else if (netIncomeForBasicDed <= 23500000) basicDedNat = 580000;
    else if (netIncomeForBasicDed <= 24000000) basicDedNat = 480000;
    else if (netIncomeForBasicDed <= 24500000) basicDedNat = 320000;
    else if (netIncomeForBasicDed <= 25000000) basicDedNat = 160000;

    // B. Residence Tax Basic Deduction
    let basicDedRes = 0;
    if (netIncomeForBasicDed <= 24000000) basicDedRes = 430000;
    else if (netIncomeForBasicDed <= 24500000) basicDedRes = 290000;
    else if (netIncomeForBasicDed <= 25000000) basicDedRes = 150000;

    // 4. Taxable Income Calculation
    // Must round down to nearest 1,000 JPY
    let taxableNat = Math.max(0, gross - totalSocIns - empDed - basicDedNat);
    let taxableRes = Math.max(0, gross - totalSocIns - empDed - basicDedRes);

    // Japanese calculation round down to the nearest 1,000 JPY
    taxableNat = Math.floor(taxableNat / 1000) * 1000;
    taxableRes = Math.floor(taxableRes / 1000) * 1000;

    // 5. National Income Tax (Progressive Brackets)
    let taxNatRaw = 0;
    for (let b of INCOME_TAX_BRACKETS) {
        if (taxableNat <= b.cap) {
            taxNatRaw = (taxableNat * b.rate) - b.ded;
            break;
        }
    }

    // Apply Reconstruction Surtax (truncate floor)
    let taxNatFinal = Math.floor(taxNatRaw * RATES.INCOME_TAX_SURTAX);

    // 6. Residence Tax (10% Flat + Adjustments)
    let taxResRaw = Math.floor(taxableRes * RATES.RESIDENCE_TAX_RATE);

    // Adjustment Deduction (Chosei Kojo) - The bridge between Nat/Res deductions
    // Formula:
    // If taxableRes <= 2M: 5% of min(diff, taxableRes)
    // If taxableRes > 2M: 5% of (diff - (taxableRes - 2M)), min 2500
    // If income > 25M, no adjustment deduction
    let natResBasicDedDiff = basicDedNat - basicDedRes;
    let adjustDed = 0;

    if (netIncomeForBasicDed > 25000000) {
        adjustDed = 0;
    } else if (taxableRes <= 2000000) {
        adjustDed = Math.floor(Math.min(natResBasicDedDiff, taxableRes) * 0.05);
    } else if (taxableRes > 2000000) {
        // Formula: {Diff - (TaxableRes - 2M)} * 5%
        let val = natResBasicDedDiff - (taxableRes - 2000000);
        adjustDed = Math.max(Math.floor(val * 0.05), 2500);
    }

    // Apply Adjustment
    let taxResFinal = 0;
    if (gross > 450000) { // Residence tax liability threshold
        taxResFinal = taxResRaw - adjustDed + RATES.RESIDENCE_PER_CAPITA;
    }

    return {
        inputs: {
            gross: gross,
            smr_health: healthBase,
            smr_pension: pensionBase
        },
        social_security: {
            health: insurance.health,
            pension: insurance.pension,
            employment: insurance.employment,
            total: totalSocIns
        },
        taxes: {
            national_income_tax: taxNatFinal,
            residence_tax: taxResFinal,
            total_tax: taxNatFinal + taxResFinal
        },
        take_home: gross - totalSocIns - taxNatFinal - taxResFinal
    };
}
