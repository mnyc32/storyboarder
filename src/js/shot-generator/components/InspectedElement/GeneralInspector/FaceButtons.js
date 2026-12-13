import React, { useCallback } from 'react'
import { connect } from 'react-redux'
import {
  getSceneObjects,
  getActiveCamera,
  updateObject
} from '../../../../shared/reducers/shot-generator'

// Store coordinates: x and y are the floor plane (y is world Z), z is height.
// A rotation of atan2(dx, dy) turns an object's front (+Z) toward the target,
// matching how new characters are created facing the camera.
const angleToward = (from, to) => Math.atan2(to.x - from.x, to.y - from.y)

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

const findNearest = (sceneObject, sceneObjects) => {
  const candidates = Object.values(sceneObjects).filter(o =>
    o.id !== sceneObject.id && o.visible !== false && ['character', 'object'].includes(o.type)
  )
  // prefer people; fall back to objects
  const people = candidates.filter(o => o.type === 'character')
  const pool = people.length ? people : candidates
  let nearest = null
  for (let o of pool) {
    if (!nearest || distance(sceneObject, o) < distance(sceneObject, nearest)) nearest = o
  }
  return nearest
}

const rotationUpdate = (sceneObject, angle) =>
  sceneObject.type === 'character'
    ? { rotation: angle }
    : { rotation: { ...sceneObject.rotation, y: angle } }

const FaceButtons = ({ sceneObject, sceneObjects, activeCamera, updateObject }) => {
  const faceCamera = useCallback(() => {
    const camera = sceneObjects[activeCamera]
    if (!camera) return
    updateObject(sceneObject.id, rotationUpdate(sceneObject, angleToward(sceneObject, camera)))
  }, [sceneObject, sceneObjects, activeCamera])

  const nearest = findNearest(sceneObject, sceneObjects)

  const faceNearest = useCallback(() => {
    if (!nearest) return
    updateObject(sceneObject.id, rotationUpdate(sceneObject, angleToward(sceneObject, nearest)))
  }, [sceneObject, nearest])

  return (
    <div className="drop_button__wrappper face_buttons">
      <div className="drop_button" onClick={faceCamera}>Face Camera</div>
      {nearest && (
        <div className="drop_button" onClick={faceNearest}>
          Face {nearest.displayName || nearest.name || (nearest.type === 'character' ? 'Nearest Person' : 'Nearest Object')}
        </div>
      )}
    </div>
  )
}

const mapStateToProps = state => ({
  sceneObjects: getSceneObjects(state),
  activeCamera: getActiveCamera(state)
})

export default connect(mapStateToProps, { updateObject })(FaceButtons)
