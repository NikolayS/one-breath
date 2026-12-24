// Public replays may open on either side of a lap or during a dive.
// Keep the camera name stable even if the order of the buttons changes.
const views = ['side', 'chase', 'first', 'broadcast'] as const
export type ReplayCamera = typeof views[number] | 'orbit' | 'fin' | 'fin-orbit'

export function isReplayCamera(name: string, monofin: boolean): name is ReplayCamera {
  return views.some(view => view === name) || name === 'orbit' ||
    (monofin && (name === 'fin' || name === 'fin-orbit'))
}

export function cameraName(view: number, orbit: boolean, fin: boolean): ReplayCamera {
  if (fin) return orbit ? 'fin-orbit' : 'fin'
  return orbit ? 'orbit' : views[view]
}

export function replayCamera(name: ReplayCamera) {
  const index = views.findIndex(view => view === name)
  return {
    view: Math.max(0, index),
    orbit: name === 'orbit' || name === 'fin-orbit',
    fin: name === 'fin' || name === 'fin-orbit',
  }
}
