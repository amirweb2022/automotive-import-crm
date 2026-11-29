export type ClearanceStartState = {
  lifecycle: string;
  status: string;
  clearanceResponsibility: string | null;
  hasProcess: boolean;
};

export function canStartClearance(state: ClearanceStartState) {
  return state.lifecycle === "OPEN"
    && state.status === "ARRIVED_BEHIND_FENCE"
    && state.clearanceResponsibility === "COMPANY"
    && !state.hasProcess;
}
