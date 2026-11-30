import { describe, expect, it } from "vitest";
import {
  netProfitAfterPay,
  paidSellerPay,
  pendingPayBySeller,
  pendingSellerPay,
  recordPay,
  SELLER_PAY_RULES,
  sellerPay,
  sellerPayExamples,
  totalSellerPay,
} from "@/lib/money/seller-pay";

describe("sellerPay", () => {
  it("is 150 for sales up to 2500", () => {
    expect(sellerPay(0)).toBe(150);
    expect(sellerPay(1800)).toBe(150);
    expect(sellerPay(2500)).toBe(150);
  });

  it("adds 10 per 100 from 2500 to 3000, rounding a remainder of 50 or more up", () => {
    expect(sellerPay(2549)).toBe(150);
    expect(sellerPay(2550)).toBe(160);
    expect(sellerPay(2649)).toBe(160);
    expect(sellerPay(2650)).toBe(170);
    expect(sellerPay(2827)).toBe(180);
    expect(sellerPay(3000)).toBe(200);
  });

  it("adds 20 per 100 past 3000", () => {
    expect(sellerPay(3049)).toBe(200);
    expect(sellerPay(3050)).toBe(220);
    expect(sellerPay(3100)).toBe(220);
    expect(sellerPay(3200)).toBe(240);
    expect(sellerPay(3524)).toBe(300);
  });
});

describe("netProfitAfterPay", () => {
  it("subtracts the seller pay for the record's Total venta from its net profit", () => {
    expect(netProfitAfterPay(1368, { totalSold: 2827 })).toBe(1188);
    expect(netProfitAfterPay(1000, { totalSold: 2500, payEnabled: true })).toBe(850);
  });

  it("can go negative when the pay exceeds the net profit", () => {
    expect(netProfitAfterPay(100, { totalSold: 1800 })).toBe(-50);
  });

  it("subtracts nothing on a day with no pay", () => {
    expect(netProfitAfterPay(1368, { totalSold: 2827, payEnabled: false })).toBe(1368);
  });
});

describe("recordPay", () => {
  it("is the tiered pay, or 0 on a day with no pay", () => {
    expect(recordPay({ totalSold: 3000 })).toBe(200);
    expect(recordPay({ totalSold: 3000, payEnabled: false })).toBe(0);
  });
});

describe("days with no pay", () => {
  const records = [
    { userId: "u1", totalSold: 2500, payPaid: false },
    { userId: "u1", totalSold: 3000, payPaid: false, payEnabled: false },
    { userId: "u1", totalSold: 2600, payPaid: true },
    { userId: "u1", totalSold: 2600, payPaid: true, payEnabled: false },
  ];

  it("are left out of earned, pending and paid totals", () => {
    expect(totalSellerPay(records, "u1")).toEqual({ amount: 310, days: 2 });
    expect(pendingSellerPay(records, "u1")).toEqual({ amount: 150, days: 1 });
    expect(paidSellerPay(records, "u1")).toEqual({ amount: 160, days: 1 });
  });

  it("are never owed in the admin's list, which still lists the seller", () => {
    const list = pendingPayBySeller([
      { userId: "u2", userName: "Ana", totalSold: 3000, payPaid: false, payEnabled: false },
    ]);
    expect(list).toEqual([{ userId: "u2", userName: "Ana", amount: 0, days: 0, lastPayment: null }]);
  });
});

describe("pendingSellerPay", () => {
  const records = [
    { userId: "u1", totalSold: 2000, payPaid: false },
    { userId: "u1", totalSold: 2700, payPaid: false },
    { userId: "u1", totalSold: 3000, payPaid: true },
    { userId: "u2", totalSold: 2000, payPaid: false },
  ];

  it("sums the seller's unpaid days only", () => {
    expect(pendingSellerPay(records, "u1")).toEqual({ amount: 150 + 170, days: 2 });
  });

  it("is zero when every day is paid or there are none", () => {
    expect(pendingSellerPay(records, "u3")).toEqual({ amount: 0, days: 0 });
    expect(pendingSellerPay([{ userId: "u1", totalSold: 2000, payPaid: true }], "u1")).toEqual({ amount: 0, days: 0 });
  });
});

describe("totalSellerPay", () => {
  const records = [
    { userId: "u1", totalSold: 2000 },
    { userId: "u1", totalSold: 2700 },
    { userId: "u2", totalSold: 3000 },
  ];

  it("sums the seller's pay over every day they worked", () => {
    expect(totalSellerPay(records, "u1")).toEqual({ amount: 150 + 170, days: 2 });
  });

  it("is zero for a seller with no days", () => {
    expect(totalSellerPay(records, "u3")).toEqual({ amount: 0, days: 0 });
  });
});

describe("paidSellerPay", () => {
  const records = [
    { userId: "u1", totalSold: 2000, payPaid: true },
    { userId: "u1", totalSold: 2700, payPaid: false },
    { userId: "u1", totalSold: 3000, payPaid: true },
    { userId: "u2", totalSold: 2000, payPaid: true },
  ];

  it("adds up only the seller's paid days", () => {
    expect(paidSellerPay(records, "u1")).toEqual({ amount: 150 + 200, days: 2 });
  });

  it("paid plus pending is the total earned", () => {
    const paid = paidSellerPay(records, "u1");
    const pending = pendingSellerPay(records, "u1");
    expect(paid.amount + pending.amount).toBe(totalSellerPay(records, "u1").amount);
    expect(paid.days + pending.days).toBe(totalSellerPay(records, "u1").days);
  });
});

describe("pendingPayBySeller", () => {
  it("lists every seller with their unpaid Pago and days, most owed first", () => {
    const records = [
      { userId: "u1", userName: "Raul", totalSold: 2000, payPaid: false },
      { userId: "u1", userName: "Raul", totalSold: 3000, payPaid: true },
      { userId: "u2", userName: "Daniel", totalSold: 2700, payPaid: false },
      { userId: "u2", userName: "Daniel", totalSold: 2000, payPaid: false },
      { userId: "u3", userName: "Fabia", totalSold: 2000, payPaid: true },
    ];

    expect(pendingPayBySeller(records)).toEqual([
      { userId: "u2", userName: "Daniel", amount: 170 + 150, days: 2, lastPayment: null },
      { userId: "u1", userName: "Raul", amount: 150, days: 1, lastPayment: null },
      { userId: "u3", userName: "Fabia", amount: 0, days: 0, lastPayment: null },
    ]);
  });

  it("gives each seller's most recent payment: every day sharing the newest payPaidAt", () => {
    const older = new Date("2026-11-01T12:00:00Z");
    const newer = new Date("2026-11-20T12:00:00Z");
    const records = [
      { userId: "u1", userName: "Raul", totalSold: 3000, payPaid: true, payPaidAt: older },
      { userId: "u1", userName: "Raul", totalSold: 2000, payPaid: true, payPaidAt: newer },
      { userId: "u1", userName: "Raul", totalSold: 2700, payPaid: true, payPaidAt: newer },
      { userId: "u1", userName: "Raul", totalSold: 3000, payPaid: true, payPaidAt: null },
      { userId: "u1", userName: "Raul", totalSold: 2000, payPaid: false },
    ];

    expect(pendingPayBySeller(records)).toEqual([
      { userId: "u1", userName: "Raul", amount: 150, days: 1, lastPayment: { amount: 150 + 170, days: 2 } },
    ]);
  });
});

describe("SELLER_PAY_RULES", () => {
  it("matches the tiers sellerPay applies", () => {
    const r = SELLER_PAY_RULES;
    expect(sellerPay(r.baseThreshold)).toBe(r.basePay);
    expect(sellerPay(r.baseThreshold + r.stepSales)).toBe(r.basePay + r.stepAmount);
    const atHigh = sellerPay(r.highThreshold);
    expect(sellerPay(r.highThreshold + r.stepSales)).toBe(atHigh + r.highStepAmount);
  });
});

describe("sellerPayExamples", () => {
  it("pairs each sample with its pay", () => {
    expect(sellerPayExamples()).toEqual([
      { totalSold: 2000, pay: 150 },
      { totalSold: 2549, pay: 150 },
      { totalSold: 2550, pay: 160 },
      { totalSold: 3000, pay: 200 },
      { totalSold: 3500, pay: 300 },
    ]);
  });

  it("takes other samples", () => {
    expect(sellerPayExamples([2600])).toEqual([{ totalSold: 2600, pay: 160 }]);
  });
});
