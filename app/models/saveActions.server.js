// The actual "save" operations Reclaim runs when a subscriber accepts an offer
// instead of cancelling. These use Shopify's documented subscription mutations:
//   subscriptionContractPause  — pause the contract
//   subscriptionContractUpdate -> subscriptionDraftDiscountAdd -> subscriptionDraftCommit
//     — apply a retention discount (used for both "stay for X% off" and "switch to cheaper")
//
// NOTE: these mutate the live contract. Test them against a dev store before launch.
// For a literal plan swap (different variant/selling plan) replace the discount step
// with subscriptionDraftLineUpdate, then commit the same way.

export async function pauseContract(admin, contractId) {
  const res = await admin.graphql(
    `#graphql
      mutation reclaimPause($id: ID!) {
        subscriptionContractPause(subscriptionContractId: $id) {
          contract { id status }
          userErrors { field message }
        }
      }`,
    { variables: { id: contractId } },
  );
  const body = await res.json();
  const errors = body?.data?.subscriptionContractPause?.userErrors ?? [];
  return { ok: errors.length === 0, errors };
}

export async function applyRetentionDiscount(admin, contractId, percent, title) {
  // 1. Open a draft of the existing contract.
  const draftRes = await admin.graphql(
    `#graphql
      mutation reclaimDraft($id: ID!) {
        subscriptionContractUpdate(contractId: $id) {
          draft { id }
          userErrors { field message }
        }
      }`,
    { variables: { id: contractId } },
  );
  const draftBody = await draftRes.json();
  const draftId = draftBody?.data?.subscriptionContractUpdate?.draft?.id;
  if (!draftId) {
    return {
      ok: false,
      errors: draftBody?.data?.subscriptionContractUpdate?.userErrors ?? [
        { message: "Could not open contract draft" },
      ],
    };
  }

  // 2. Add the retention discount to the draft (recurring, capped to 3 cycles).
  const discRes = await admin.graphql(
    `#graphql
      mutation reclaimDiscount($draftId: ID!, $input: SubscriptionManualDiscountInput!) {
        subscriptionDraftDiscountAdd(draftId: $draftId, input: $input) {
          discountAdded { id }
          userErrors { field message }
        }
      }`,
    {
      variables: {
        draftId,
        input: {
          title: title || "Reclaim retention offer",
          value: { percentage: Number(percent) || 20 },
          recurringCycleLimit: 3,
          entitledLines: { all: true },
        },
      },
    },
  );
  const discBody = await discRes.json();
  const discErrors = discBody?.data?.subscriptionDraftDiscountAdd?.userErrors ?? [];
  if (discErrors.length) return { ok: false, errors: discErrors };

  // 3. Commit the draft so the discount goes live on the contract.
  const commitRes = await admin.graphql(
    `#graphql
      mutation reclaimCommit($draftId: ID!) {
        subscriptionDraftCommit(draftId: $draftId) {
          contract { id }
          userErrors { field message }
        }
      }`,
    { variables: { draftId } },
  );
  const commitBody = await commitRes.json();
  const commitErrors = commitBody?.data?.subscriptionDraftCommit?.userErrors ?? [];
  return { ok: commitErrors.length === 0, errors: commitErrors };
}

const INTERVAL_DAYS = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

// Skip the next order: push the contract's next billing date forward by one cycle.
// NOT YET VERIFIED against a live contract — needs a dev-store test pass.
export async function skipNextCycle(admin, contractId) {
  // Read the current next billing date and the billing interval.
  const infoRes = await admin.graphql(
    `#graphql
      query reclaimSkipInfo($id: ID!) {
        subscriptionContract(id: $id) {
          nextBillingDate
          billingPolicy { interval intervalCount }
        }
      }`,
    { variables: { id: contractId } },
  );
  const info = (await infoRes.json())?.data?.subscriptionContract;
  if (!info?.nextBillingDate) {
    return { ok: false, errors: [{ message: "Could not read next billing date" }] };
  }
  const days = (INTERVAL_DAYS[info.billingPolicy?.interval] || 30) * (info.billingPolicy?.intervalCount || 1);
  const next = new Date(info.nextBillingDate);
  next.setDate(next.getDate() + days);

  const res = await admin.graphql(
    `#graphql
      mutation reclaimSkip($id: ID!, $date: DateTime!) {
        subscriptionContractSetNextBillingDate(contractId: $id, date: $date) {
          contract { id nextBillingDate }
          userErrors { field message }
        }
      }`,
    { variables: { id: contractId, date: next.toISOString() } },
  );
  const body = await res.json();
  const errors = body?.data?.subscriptionContractSetNextBillingDate?.userErrors ?? [];
  return { ok: errors.length === 0, errors };
}

// Get it less often: change the contract's billing + delivery interval to N days.
// NOT YET VERIFIED against a live contract — needs a dev-store test pass.
export async function changeFrequency(admin, contractId, targetDays) {
  const draftRes = await admin.graphql(
    `#graphql
      mutation reclaimFreqDraft($id: ID!) {
        subscriptionContractUpdate(contractId: $id) {
          draft { id }
          userErrors { field message }
        }
      }`,
    { variables: { id: contractId } },
  );
  const draftId = (await draftRes.json())?.data?.subscriptionContractUpdate?.draft?.id;
  if (!draftId) return { ok: false, errors: [{ message: "Could not open contract draft" }] };

  const policy = { interval: "DAY", intervalCount: Number(targetDays) || 60 };
  const updateRes = await admin.graphql(
    `#graphql
      mutation reclaimFreqUpdate($draftId: ID!, $input: SubscriptionDraftInput!) {
        subscriptionDraftUpdate(draftId: $draftId, input: $input) {
          draft { id }
          userErrors { field message }
        }
      }`,
    { variables: { draftId, input: { billingPolicy: policy, deliveryPolicy: policy } } },
  );
  const updateErrors = (await updateRes.json())?.data?.subscriptionDraftUpdate?.userErrors ?? [];
  if (updateErrors.length) return { ok: false, errors: updateErrors };

  const commitRes = await admin.graphql(
    `#graphql
      mutation reclaimFreqCommit($draftId: ID!) {
        subscriptionDraftCommit(draftId: $draftId) {
          contract { id }
          userErrors { field message }
        }
      }`,
    { variables: { draftId } },
  );
  const commitErrors = (await commitRes.json())?.data?.subscriptionDraftCommit?.userErrors ?? [];
  return { ok: commitErrors.length === 0, errors: commitErrors };
}

// A TRUE plan swap: move the contract's line(s) to a cheaper variant / selling plan
// the merchant configured in Settings, rather than just discounting the current plan.
// Pattern mirrors pause/discount: open a draft, update each line, commit.
//
// NOT YET VERIFIED against a live contract — needs a dev-store test pass. If no target
// variant is configured, the caller falls back to applyRetentionDiscount so nothing breaks.
export async function swapPlan(admin, contractId, targetVariantId, targetSellingPlanId) {
  if (!targetVariantId) {
    return { ok: false, errors: [{ message: "No swap target configured" }] };
  }

  // 1. Open a draft and read its line IDs in the same call.
  const draftRes = await admin.graphql(
    `#graphql
      mutation reclaimSwapDraft($id: ID!) {
        subscriptionContractUpdate(contractId: $id) {
          draft { id lines(first: 20) { edges { node { id } } } }
          userErrors { field message }
        }
      }`,
    { variables: { id: contractId } },
  );
  const draftBody = await draftRes.json();
  const draft = draftBody?.data?.subscriptionContractUpdate?.draft;
  const draftId = draft?.id;
  const lineIds = (draft?.lines?.edges ?? []).map((e) => e.node.id);
  if (!draftId || !lineIds.length) {
    return {
      ok: false,
      errors: draftBody?.data?.subscriptionContractUpdate?.userErrors ?? [
        { message: "Could not open contract draft for swap" },
      ],
    };
  }

  // 2. Point each line at the cheaper variant (and selling plan, if given).
  const lineInput = { productVariantId: targetVariantId };
  if (targetSellingPlanId) lineInput.sellingPlanId = targetSellingPlanId;

  for (const lineId of lineIds) {
    const lineRes = await admin.graphql(
      `#graphql
        mutation reclaimSwapLine($draftId: ID!, $lineId: ID!, $input: SubscriptionLineUpdateInput!) {
          subscriptionDraftLineUpdate(draftId: $draftId, lineId: $lineId, input: $input) {
            lineUpdated { id }
            userErrors { field message }
          }
        }`,
      { variables: { draftId, lineId, input: lineInput } },
    );
    const lineBody = await lineRes.json();
    const lineErrors = lineBody?.data?.subscriptionDraftLineUpdate?.userErrors ?? [];
    if (lineErrors.length) return { ok: false, errors: lineErrors };
  }

  // 3. Commit the draft so the swap goes live.
  const commitRes = await admin.graphql(
    `#graphql
      mutation reclaimSwapCommit($draftId: ID!) {
        subscriptionDraftCommit(draftId: $draftId) {
          contract { id }
          userErrors { field message }
        }
      }`,
    { variables: { draftId } },
  );
  const commitBody = await commitRes.json();
  const commitErrors = commitBody?.data?.subscriptionDraftCommit?.userErrors ?? [];
  return { ok: commitErrors.length === 0, errors: commitErrors };
}
