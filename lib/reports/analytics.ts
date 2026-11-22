export type Transition = { id: string; fromStatus: string | null; toStatus: string; occurredAt: Date };
export type StageObservation = { status: string; kind: "completed" | "ongoing"; durationMs: number };

export function windowStageObservations(transitions: Transition[], currentStatus: string, from: Date, to: Date): StageObservation[] {
  if (to <= from) return [];
  const ordered = [...transitions].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime() || a.id.localeCompare(b.id));
  const valid: Transition[] = [];
  for (const transition of ordered) {
    const previous = valid.at(-1);
    if (previous && (previous.toStatus !== transition.fromStatus || transition.occurredAt <= previous.occurredAt)) continue;
    valid.push(transition);
  }
  return valid.flatMap((transition, index) => {
    const next = valid[index + 1];
    const start = transition.occurredAt;
    const end = next?.occurredAt ?? (currentStatus === transition.toStatus ? to : null);
    if (!end || end <= from || start >= to || (start < from && next && next.occurredAt <= from)) return [];
    const clippedStart = start < from ? from : start;
    const clippedEnd = end > to ? to : end;
    if (clippedEnd <= clippedStart) return [];
    // An exit recorded after the requested window still completes this stage;
    // clipping its duration at `to` must not turn it into an ongoing sample.
    const kind = next ? "completed" as const : "ongoing" as const;
    return [{ status: transition.toStatus, kind, durationMs: clippedEnd.getTime() - clippedStart.getTime() }];
  });
}

export function stageObservations(
  transitions: Transition[],
  currentStatus: string,
  evaluatedAt: Date,
): StageObservation[] {
  const ordered = [...transitions].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime() || a.id.localeCompare(b.id));
  const valid: Transition[] = [];
  for (const transition of ordered) {
    if (valid.length && (valid.at(-1)!.toStatus !== transition.fromStatus || transition.occurredAt <= valid.at(-1)!.occurredAt)) continue;
    valid.push(transition);
  }
  const observations: StageObservation[] = [];
  valid.forEach((transition, index) => {
    const next = valid[index + 1];
    const isCurrent = !next && currentStatus === transition.toStatus;
    const end = next?.occurredAt ?? (isCurrent ? evaluatedAt : null);
    if (!end || end <= transition.occurredAt) return;
    observations.push({ status: transition.toStatus, kind: next ? "completed" : "ongoing", durationMs: end.getTime() - transition.occurredAt.getTime() });
  });
  return observations;
}

export function summarizeStages(observations: StageObservation[]) {
  const groups = new Map<string, StageObservation[]>();
  for (const observation of observations) {
    const key = `${observation.status}:${observation.kind}`;
    groups.set(key, [...(groups.get(key) ?? []), observation]);
  }
  return [...groups.values()].map(group => {
    const durations = group.map(item => item.durationMs).sort((a, b) => a - b);
    const first = group[0];
    const sufficient = durations.length >= 5;
    const middle = Math.floor(durations.length / 2);
    const median = durations.length % 2 ? durations[middle] : (durations[middle - 1] + durations[middle]) / 2;
    return { status: first.status, kind: first.kind, sampleCount: durations.length, sufficient, ...(sufficient ? { averageMs: durations.reduce((sum, value) => sum + value, 0) / durations.length, medianMs: median } : {}) };
  });
}

export function isArrivalOverdue(eta: Date | null, applicableArrival: Date | null, now: Date) {
  if (!eta || eta >= now) return false;
  return !applicableArrival || applicableArrival < eta;
}
