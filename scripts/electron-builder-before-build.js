// electron-builder beforeBuild hook.
//
// This used to delete node_modules so ffmpeg-static would reinstall for the
// target architecture. That broke local packaging (dependencies went missing
// from app.asar). We now build for the current Mac's own architecture, so the
// installed modules are already correct.
//
// Must return true: returning false tells electron-builder that node_modules
// are handled externally, and it then leaves them out of the app entirely.
exports.default = async function beforeBuild () {
  return true
}
