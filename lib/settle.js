/**
 * Avräkningen: vem är skyldig vem, och hur få överföringar räcker.
 *
 * Fristående och utan DOM-beroenden, så logiken kan köras under Vitest.
 * Laddas i webbläsaren av `index.html` och läggs då på `window.PokerSettle`.
 */

/** Tolerans i kronor för avrundningsfel när netton summeras. */
export const BALANCE_EPSILON = 0.02;

/**
 * Fördelar ett utlägg på en grupp och krediterar den som lade ut.
 * Muterar `merged` (namn -> netto i kronor).
 */
function addShared(merged, participants, total, payerId, group) {
  if (!payerId || total <= 0) return;
  if (!group || !group.length) return;
  const payer = participants.find((x) => x.id === payerId);
  if (!payer) return;
  const share = total / group.length;
  group.forEach((p) => {
    merged[p.name] -= share;
  });
  merged[payer.name] += total;
}

/**
 * Slår ihop pizza, övriga utlägg och pokerresultat till ett netto per deltagare.
 *
 * Pizzan delas bara av dem som är med på pizza, övriga utlägg av alla deltagare,
 * och pokernettot gäller bara dem som spelade. Positivt netto = har pengar att få.
 *
 * @param {object} input
 * @param {{id: string, name: string}[]} input.participants alla deltagare
 * @param {{total: number, paidById: string, group: {id: string, name: string}[]}} [input.pizza]
 * @param {{amount: number|string, paidById: string}[]} [input.otherExpenses]
 * @param {{id: string, name: string}[]} [input.pokerGroup] de som spelade poker
 * @param {Record<string, number>|null} [input.pokerNets] pokernetto per namn
 * @returns {Record<string, number>} netto per deltagarnamn
 */
export function mergeBalances({ participants, pizza, otherExpenses = [], pokerGroup = [], pokerNets = null }) {
  const merged = {};
  participants.forEach((p) => {
    merged[p.name] = 0;
  });

  if (pizza) addShared(merged, participants, Number(pizza.total) || 0, pizza.paidById, pizza.group);
  otherExpenses.forEach((e) => addShared(merged, participants, Number(e.amount) || 0, e.paidById, participants));

  if (pokerNets) {
    pokerGroup.forEach((p) => {
      merged[p.name] += pokerNets[p.name] || 0;
    });
  }

  return merged;
}

/** Summan av alla netton. Ska ligga inom BALANCE_EPSILON från noll. */
export function balanceDrift(balances) {
  return Object.values(balances).reduce((a, b) => a + (Number(b) || 0), 0);
}

/**
 * Gör om netton till konkreta betalningar, med så få överföringar som möjligt.
 *
 * Räknar i ören för att undgå flyttalsfel. Först paras skulder ihop med exakt
 * lika stora fordringar — det tar bort flest överföringar — sedan betas resten
 * av girigt, största skuld mot största fordran.
 *
 * @param {Record<string, number>} balances netto per namn, i kronor
 * @returns {{from: string, to: string, amount: number}[]} betalningar i kronor
 */
export function settleTransfers(balances) {
  const toCents = (v) => Math.round((Number(v) || 0) * 100);
  const debtors = [];
  const creditors = [];

  Object.entries(balances).forEach(([name, net]) => {
    const cents = toCents(net);
    if (cents < 0) debtors.push({ name, amount: -cents });
    else if (cents > 0) creditors.push({ name, amount: cents });
  });

  const transfers = [];

  // Steg 1: exakta matchningar först. Detta minskar ofta antalet transaktioner.
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);
  for (let i = 0; i < debtors.length; i++) {
    const d = debtors[i];
    if (d.amount <= 0) continue;
    const j = creditors.findIndex((c) => c.amount === d.amount);
    if (j === -1) continue;
    const c = creditors[j];
    transfers.push({ from: d.name, to: c.name, amount: d.amount / 100 });
    d.amount = 0;
    c.amount = 0;
  }

  const debtLeft = debtors.filter((d) => d.amount > 0).sort((a, b) => b.amount - a.amount);
  const credLeft = creditors.filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount);

  // Steg 2: greedy på resterande belopp.
  let i = 0;
  let j = 0;
  while (i < debtLeft.length && j < credLeft.length) {
    const d = debtLeft[i];
    const c = credLeft[j];
    const pay = Math.min(d.amount, c.amount);
    if (pay > 0) transfers.push({ from: d.name, to: c.name, amount: pay / 100 });
    d.amount -= pay;
    c.amount -= pay;
    if (d.amount === 0) i++;
    if (c.amount === 0) j++;
  }

  return transfers;
}
