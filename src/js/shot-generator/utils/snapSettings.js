// Simple shared snapping settings for Shot Generator.
// Toggled from the toolbar; read while dragging and rotating.
const listeners = new Set()

const snapSettings = {
  enabled: false,
  gridSize: 0.25, // meters (about 10 inches)
  angleStep: 15 // degrees
}

const setSnapEnabled = (value) => {
  snapSettings.enabled = !!value
  listeners.forEach(fn => fn(snapSettings.enabled))
}

const onSnapChange = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

const snapValue = (value, step) => Math.round(value / step) * step

const snapPosition = (value) =>
  snapSettings.enabled ? snapValue(value, snapSettings.gridSize) : value

const snapAngle = (radians) => {
  if (!snapSettings.enabled) return radians
  const step = snapSettings.angleStep * Math.PI / 180
  return snapValue(radians, step)
}

export { snapSettings, setSnapEnabled, onSnapChange, snapPosition, snapAngle }
