// The one obvious next step for each open order.
export const NEXT_STEP = {
  requested: { status: "confirmed", key: "confirmOrder", label: "Confirm" },
  confirmed: { status: "completed", key: "markCompleted", label: "Mark completed" },
};
