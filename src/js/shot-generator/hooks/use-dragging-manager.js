import * as THREE from 'three'
import React, { useCallback, useRef } from 'react'
import { snapPosition, snapAngle } from '../utils/snapSettings'

// How far an object moves toward/away from the camera per unit of vertical
// mouse movement, relative to sideways movement. Depth feels sluggish at 1.0.
const DEPTH_GAIN = 2.0
const debugLog = (...args) => {
  if (typeof window !== 'undefined' && window.__sgDebugPicking) console.log('[sg-dbg]', ...args)
}

const useDraggingManager = (useIcons) => {
    const raycaster = useRef()
    const plane = useRef()
    const intersection = useRef()
    const selectedObjects = useRef()
    const objectChanges = useRef()
    const offsets = useRef()
    const prevMouse = useRef()
    const isCtrlPressed = useRef()
    const rawRotation = useRef()
    // screen-space drag state (main 3D view)
    const screenDrag = useRef(null)
    const prepareDrag = useCallback((target, { x, y, camera, scene, selections }) => {
      if (!raycaster.current) raycaster.current = new THREE.Raycaster()
      if (!plane.current) plane.current = new THREE.Plane()
      if (!intersection.current) intersection.current = new THREE.Vector3()
      offsets.current = []
      rawRotation.current = null
      selectedObjects.current = {}
      objectChanges.current = {}
      raycaster.current.setFromCamera({ x, y }, camera )
      if (useIcons) {
        plane.current.setFromNormalAndCoplanarPoint( camera.position.clone().normalize(), target.position )
      } else {
        if ( target.userData.type === 'attachable' ) { 
          plane.current.setFromNormalAndCoplanarPoint( camera.getWorldDirection( plane.current.normal ), target.worldPosition() )
        } else {
          plane.current.setFromNormalAndCoplanarPoint( camera.getWorldDirection( plane.current.normal ), target.position )
        }
      }

      // Main 3D view: move objects across the floor based on how far the mouse
      // has moved on screen. Left/right moves sideways relative to the camera,
      // up/down moves away/toward the camera. Unlike projecting onto the floor,
      // this works even when the camera is at eye level and you grab a
      // character above the horizon.
      screenDrag.current = null
      if (!useIcons && target.userData.type !== 'attachable') {
        const forward = camera.getWorldDirection(new THREE.Vector3()).setY(0)
        if (forward.lengthSq() < 0.04) {
          // looking almost straight down: use the camera's "up" as forward
          forward.copy(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)).setY(0)
        }
        forward.normalize()
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()
        const targetWorld = new THREE.Vector3()
        target.getWorldPosition(targetWorld)
        const distance = Math.max(0.5, camera.position.distanceTo(targetWorld))
        const halfHeight = distance * Math.tan(THREE.Math.degToRad((camera.fov || 50) / 2))
        const startPositions = {}
        for (let selection of selections) {
          let object = scene.children[0].children.find(child => child.userData.id === selection)
          if (object) startPositions[selection] = object.position.clone()
        }
        screenDrag.current = {
          start: { x, y },
          forward, right,
          scaleX: halfHeight * (camera.aspect || 1),
          scaleY: halfHeight * DEPTH_GAIN,
          startPositions
        }
        prevMouse.current = { x, y }
        debugLog('drag: screen-space prepared', 'distance', distance.toFixed(2))
      }
    
      for (let selection of selections) {
        let object = scene.children[0].children.find(child => child.userData.id === selection)
        if(object) {
          selectedObjects.current[selection] = object
        }
      }
      // remember the offsets of every selected object
      if ( raycaster.current.ray.intersectPlane( plane.current, intersection.current ) ) {
        if ( target.userData.type === 'attachable' ) {
          let child = scene.__interaction.find( child => child.userData.id === target.userData.id )
          let vectorPos = child.worldPosition()
          offsets.current[target.userData.id] = new THREE.Vector3().copy( intersection.current ).sub( vectorPos )
          return;
        }
        for (let selection of selections) {
          if(!selectedObjects.current[selection]) continue
          offsets.current[selection] = new THREE.Vector3().copy( intersection.current ).sub( selectedObjects.current[selection].position )
          prevMouse.current = { x, y }
        }
      } else {
        for (let selection of selections) {
          offsets.current[selection] = new THREE.Vector3()
        }
      }
    }, [plane.current, raycaster.current, intersection.current])
    
    const drag = useCallback((mouse, target, camera, selections, isRotation = false) => {
      if(!raycaster.current) {
        debugLog('drag: not prepared')
        return
      }
      if (screenDrag.current && target.userData.type !== 'attachable') {
        const sd = screenDrag.current
        const dx = mouse.x - sd.start.x
        const dy = mouse.y - sd.start.y
        const move = new THREE.Vector3()
          .addScaledVector(sd.right, dx * sd.scaleX)
          .addScaledVector(sd.forward, dy * sd.scaleY)
        for (let selection of selections) {
          let object = selectedObjects.current[selection]
          let start = sd.startPositions[selection]
          if (!object || !start || object.userData.locked || object.userData.blocked) continue
          if (isRotation && object.userData.type === "character" && selections.length === 1) {
            let delta = prevMouse.current.x - mouse.x
            let rotationSpeed = Math.sign(delta) * ( THREE.Math.DEG2RAD * (Math.abs(delta) * 180))
            rawRotation.current = (rawRotation.current == null ? object.rotation.y : rawRotation.current) - rotationSpeed
            let newRotation = snapAngle(rawRotation.current)
            objectChanges.current[selection] = { rotation: newRotation }
            object.rotation.y = newRotation
            object.updateMatrixWorld(true)
            prevMouse.current = mouse
          } else {
            let x = snapPosition(start.x + move.x)
            let z = snapPosition(start.z + move.z)
            object.position.set(x, object.position.y, z)
            objectChanges.current[selection] = { x, y: z }
          }
          isCtrlPressed.current = isRotation
        }
        return
      }
      raycaster.current.setFromCamera( mouse, camera )
      if ( raycaster.current.ray.intersectPlane( plane.current, intersection.current ) ) {
        // Calculates new attachable position
        // Attachable is in no need of switching Y and Z cause they are already in bone space
        // And bone space is in character space which is already got Y and Z switched
        // Also, attachable needs to move up and down while other objects don't
        if(target.userData.type === 'attachable' ) {
          if(target.userData.isRotationEnabled) return
          let { x, y, z } = intersection.current.clone().sub( offsets.current[target.userData.id] )
          let parentMatrixWorld = target.parent.matrixWorld
          let parentInverseMatrixWorld = target.parent.getInverseMatrixWorld()
          target.applyMatrix4(parentMatrixWorld)
          target.position.set( x, y, z )
          target.updateMatrixWorld(true)
          target.applyMatrix4(parentInverseMatrixWorld)
          target.updateMatrixWorld(true)
  
          objectChanges.current[target.userData.id] = { x, y, z }
        } else {
          if ( raycaster.current.ray.intersectPlane( plane.current, intersection.current ) ) {
            for (let selection of selections) {
              let target = selectedObjects.current[selection]
              if (!target || target.userData.locked || target.userData.blocked) continue

              let { x, z } = intersection.current.clone().sub( offsets.current[selection] ).setY(0)
              x = snapPosition(x)
              z = snapPosition(z)
              if(isRotation && target.userData.type === "character" && selections.length === 1) {
                let delta = prevMouse.current.x - mouse.x 
                let direction = -1
                let rotationSpeed = Math.sign(delta) * ( THREE.Math.DEG2RAD * (Math.abs(delta) * 180))
                rawRotation.current = (rawRotation.current == null ? target.rotation.y : rawRotation.current) + ((rotationSpeed) * direction)
                let newRotation = snapAngle(rawRotation.current)
                objectChanges.current[selection] = { rotation: newRotation }
                target.rotation.y = newRotation
                target.updateMatrixWorld(true)
                prevMouse.current = mouse
              } else {
                target.position.set( x, target.position.y, z )
                objectChanges.current[selection] = { x, y: z }
              }
              isCtrlPressed.current = isRotation
            }
          }
        }
      }
    }, [plane.current, raycaster.current, intersection.current])
    
    const updateStore = (updateObjects) => {
        if (!objectChanges.current || !objectChanges.current || !Object.keys(objectChanges.current).length || isCtrlPressed.current) {
            return false
          }
        updateObjects(objectChanges.current)
    }
    
    const endDrag = useCallback((updateObjects) => {
      if (!objectChanges.current || !objectChanges.current || !Object.keys(objectChanges.current).length) {
        return false
      }
      updateObjects(objectChanges.current)
      objectChanges.current = null
      raycaster.current = null
      plane.current = null
      intersection.current = null
      selectedObjects.current = null
      objectChanges.current = null
      offsets.current = null
      screenDrag.current = null
    }, [])

    return { prepareDrag, drag, updateStore, endDrag }
}

export { useDraggingManager }
