// Rough categories for browsing the built-in poses.
// Matched against each pose's name and keywords; a pose can be in several.
const POSE_CATEGORIES = [
  { id: 'all', label: 'All', match: null },
  { id: 'stand', label: 'Standing', match: /\b(stand|standing|lean|leaning|hip|hips|attitude|cross arms|default pose|wide stance|slouch)/i },
  { id: 'sit', label: 'Sitting', match: /\b(sit|sitting|seat|couch|chair|stool|driving|in car)/i },
  { id: 'kneel', label: 'Kneel / Crouch', match: /\b(kneel|kneeling|crouch|crouching|crouched|squat|squatting|duck|hiding|fours)/i },
  { id: 'move', label: 'Walk / Run', match: /\b(walk|walking|run|running|sprint|step|skip|jump|jumping|climbing|skateboard|bike)/i },
  { id: 'floor', label: 'Lying / Falling', match: /\b(lay|laying|lying|fall|fallen|falling|floor|roll|victim|freefall|dive|pushed back|flying)/i },
  { id: 'action', label: 'Action', match: /\b(kick|punch|gun|rifle|shotgun|aim|knife|stab|slice|martial|defend|guard|guarding|hammer|shoot|weapon|hit|fight|confontation|body check)/i },
  { id: 'gesture', label: 'Gestures', match: /\b(point|pointing|hi\b|wave|shrug|shrugged|kiss|pray|praying|celebrate|laugh|pleading|anxious|hesitant|finger|awe|greeting|shake hands|explaining|convincing|reach|reaching|spreading|go to your room)/i },
  { id: 'hold', label: 'Holding Things', match: /\b(holding|carrying|lifting|phone|object|bag|box|guitar|book|magazine|can|syringe|remote)/i }
]

const poseMatchesCategory = (pose, categoryId) => {
  const category = POSE_CATEGORIES.find(c => c.id === categoryId)
  if (!category || !category.match) return true
  return category.match.test(`${pose.name} ${pose.keywords || ''}`)
}

export { POSE_CATEGORIES, poseMatchesCategory }
