import { describe, it, expect } from "vitest";
import { mergeBalances, settleTransfers, balanceDrift, BALANCE_EPSILON } from "../lib/settle.js";

/** Kör överföringarna på nettona och returnerar vad var och en står på efteråt. */
function applyTransfers(balances, transfers) {
  const after = { ...balances };
  transfers.forEach((t) => {
    after[t.from] += t.amount;
    after[t.to] -= t.amount;
  });
  return after;
}

const p = (id, name) => ({ id, name });

describe("mergeBalances", () => {
  it("delar pizzan bara på dem som är med på pizza", () => {
    const participants = [p("1", "Stefan"), p("2", "Anna"), p("3", "Petra")];
    const merged = mergeBalances({
      participants,
      pizza: { total: 600, paidById: "1", group: [participants[0], participants[1]] }
    });

    // 600 kr delat på två: Stefan har lagt ut 600 och ska själv stå för 300.
    expect(merged.Stefan).toBeCloseTo(300, 10);
    expect(merged.Anna).toBeCloseTo(-300, 10);
    expect(merged.Petra).toBe(0);
  });

  it("delar övriga utlägg på samtliga deltagare", () => {
    const participants = [p("1", "Stefan"), p("2", "Anna"), p("3", "Petra")];
    const merged = mergeBalances({
      participants,
      otherExpenses: [{ amount: 300, paidById: "2" }]
    });

    expect(merged.Anna).toBeCloseTo(200, 10);
    expect(merged.Stefan).toBeCloseTo(-100, 10);
    expect(merged.Petra).toBeCloseTo(-100, 10);
  });

  it("lägger pokernetto bara på dem som spelade", () => {
    const participants = [p("1", "Stefan"), p("2", "Anna"), p("3", "Petra")];
    const pokerGroup = [participants[0], participants[1]];
    const merged = mergeBalances({
      participants,
      pokerGroup,
      pokerNets: { Stefan: 120, Anna: -120, Petra: 999 }
    });

    expect(merged.Stefan).toBe(120);
    expect(merged.Anna).toBe(-120);
    expect(merged.Petra).toBe(0);
  });

  it("ignorerar utlägg utan betalare eller utan belopp", () => {
    const participants = [p("1", "Stefan"), p("2", "Anna")];
    const merged = mergeBalances({
      participants,
      pizza: { total: 400, paidById: "", group: participants },
      otherExpenses: [
        { amount: 0, paidById: "1" },
        { amount: 250, paidById: "okänt-id" }
      ]
    });

    expect(merged.Stefan).toBe(0);
    expect(merged.Anna).toBe(0);
  });

  it("summerar till noll för en hel kväll", () => {
    const participants = [p("1", "Stefan"), p("2", "Anna"), p("3", "Jonas"), p("4", "Petra")];
    const pizzaGroup = participants.slice(0, 3);

    const merged = mergeBalances({
      participants,
      pizza: { total: 600, paidById: "1", group: pizzaGroup },
      otherExpenses: [{ amount: 240, paidById: "2" }],
      pokerGroup: participants,
      pokerNets: { Stefan: 150, Anna: -100, Jonas: -50, Petra: 0 }
    });

    expect(merged.Stefan).toBeCloseTo(490, 10);
    expect(merged.Anna).toBeCloseTo(-120, 10);
    expect(merged.Jonas).toBeCloseTo(-310, 10);
    expect(merged.Petra).toBeCloseTo(-60, 10);
    expect(Math.abs(balanceDrift(merged))).toBeLessThanOrEqual(BALANCE_EPSILON);
  });
});

describe("settleTransfers", () => {
  it("ger inga överföringar när alla är kvitt", () => {
    expect(settleTransfers({ Stefan: 0, Anna: 0 })).toEqual([]);
  });

  it("låter den som är skyldig betala den som har pengar att få", () => {
    const transfers = settleTransfers({ Stefan: 250, Anna: -250 });
    expect(transfers).toEqual([{ from: "Anna", to: "Stefan", amount: 250 }]);
  });

  it("parar ihop exakt lika belopp först och sparar en överföring", () => {
    // Girigt uppifrån hade gett fyra överföringar här; exaktmatchningen ger tre.
    const balances = { Anna: -100, Jonas: -30, Petra: -20, Stefan: 120, Mia: 30 };
    const transfers = settleTransfers(balances);

    expect(transfers).toHaveLength(3);
    expect(transfers).toContainEqual({ from: "Jonas", to: "Mia", amount: 30 });
    expect(applyTransfers(balances, transfers)).toEqual({
      Anna: 0,
      Jonas: 0,
      Petra: 0,
      Stefan: 0,
      Mia: 0
    });
  });

  it("delar upp en skuld över flera mottagare när inget matchar exakt", () => {
    const balances = { Anna: -150, Stefan: 100, Petra: 50 };
    const transfers = settleTransfers(balances);

    expect(transfers).toHaveLength(2);
    expect(transfers.every((t) => t.from === "Anna")).toBe(true);
    expect(applyTransfers(balances, transfers)).toEqual({ Anna: 0, Stefan: 0, Petra: 0 });
  });

  it("nollar alla efter en hel kväll", () => {
    const balances = { Stefan: 490, Anna: -120, Jonas: -310, Petra: -60 };
    const after = applyTransfers(balances, settleTransfers(balances));

    Object.values(after).forEach((net) => expect(net).toBeCloseTo(0, 10));
  });

  it("räknar i ören och drabbas inte av flyttalsfel", () => {
    // 0.1 + 0.2 i flyttal blir 0.30000000000000004.
    const transfers = settleTransfers({ Stefan: 0.3, Anna: -0.1, Jonas: -0.2 });
    const sum = transfers.reduce((a, t) => a + t.amount, 0);

    expect(sum).toBeCloseTo(0.3, 10);
  });

  it("tappar som mest ett öre per deltagare vid tredelning", () => {
    // 100 kr på tre ger 33,333… kr var, vilket inte går jämnt ut i ören.
    const participants = [p("1", "Stefan"), p("2", "Anna"), p("3", "Jonas")];
    const merged = mergeBalances({
      participants,
      pizza: { total: 100, paidById: "1", group: participants }
    });

    const transfers = settleTransfers(merged);
    const paidToStefan = transfers.reduce((a, t) => a + t.amount, 0);

    expect(transfers).toHaveLength(2);
    expect(Math.abs(paidToStefan - merged.Stefan)).toBeLessThanOrEqual(0.02);
  });

  it("hanterar en deltagare som varken är skyldig eller har pengar att få", () => {
    const balances = { Stefan: 100, Anna: -100, Petra: 0 };
    const transfers = settleTransfers(balances);

    expect(transfers).toHaveLength(1);
    expect(transfers.some((t) => t.from === "Petra" || t.to === "Petra")).toBe(false);
  });
});
