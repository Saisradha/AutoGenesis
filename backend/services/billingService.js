// Billing & Credit Systems Service

const userCreditsStore = new Map();
const invoicesStore = new Map();

// Initialize mock store for default user
userCreditsStore.set("default-user", {
  userId: "default-user",
  subscriptionTier: "pro",
  monthlyCredits: 2000,
  remainingCredits: 1450,
  renewsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  updatedAt: new Date().toISOString()
});

invoicesStore.set("default-user", [
  {
    id: "inv-1001",
    amountCents: 2900,
    currency: "usd",
    status: "paid",
    description: "AutoGenesis Pro Plan - Monthly",
    date: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
    receiptUrl: "#"
  }
]);

function getUserCredits(userId = "default-user") {
  if (!userCreditsStore.has(userId)) {
    userCreditsStore.set(userId, {
      userId,
      subscriptionTier: "free",
      monthlyCredits: 500,
      remainingCredits: 500,
      renewsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    });
  }
  return userCreditsStore.get(userId);
}

function deductUserCredits(userId = "default-user", amount = 1) {
  const account = getUserCredits(userId);
  if (account.remainingCredits < amount) {
    return { success: false, error: "Insufficient AI credits remaining.", account };
  }
  account.remainingCredits -= amount;
  account.updatedAt = new Date().toISOString();
  return { success: true, remainingCredits: account.remainingCredits, account };
}

function updateSubscriptionPlan(userId = "default-user", plan = "pro") {
  const validPlans = {
    free: { monthlyCredits: 500, priceCents: 0 },
    pro: { monthlyCredits: 2000, priceCents: 2900 },
    enterprise: { monthlyCredits: 10000, priceCents: 9900 }
  };

  if (!validPlans[plan]) {
    throw new Error(`Invalid plan: ${plan}`);
  }

  const account = getUserCredits(userId);
  account.subscriptionTier = plan;
  account.monthlyCredits = validPlans[plan].monthlyCredits;
  account.remainingCredits = Math.max(account.remainingCredits, validPlans[plan].monthlyCredits);
  account.updatedAt = new Date().toISOString();

  if (validPlans[plan].priceCents > 0) {
    const invoices = invoicesStore.get(userId) || [];
    invoices.unshift({
      id: `inv-${Date.now()}`,
      amountCents: validPlans[plan].priceCents,
      currency: "usd",
      status: "paid",
      description: `AutoGenesis ${plan.toUpperCase()} Plan Subscription`,
      date: new Date().toISOString(),
      receiptUrl: "#"
    });
    invoicesStore.set(userId, invoices);
  }

  return account;
}

function createStripeCheckoutSession(userId = "default-user", plan = "pro") {
  return {
    sessionId: `cs_test_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    url: `/api/billing/success?session_id=cs_test_${Date.now()}&plan=${plan}`,
    plan,
    priceCents: plan === "enterprise" ? 9900 : 2900
  };
}

function getUserInvoices(userId = "default-user") {
  return invoicesStore.get(userId) || [];
}

module.exports = {
  getUserCredits,
  deductUserCredits,
  updateSubscriptionPlan,
  createStripeCheckoutSession,
  getUserInvoices
};
