(() => {
 const portrait = document.getElementById('portrait')
 const photo = portrait.querySelector('img')
 const canvas = document.getElementById('portraitMotion')
 const output = canvas.getContext('2d')
 if (!output || !bridge) return
 const video = document.createElement('video')
 video.hidden = true
 video.playsInline = true
 video.setAttribute('aria-hidden', 'true')
 portrait.append(video)
 let finishMovie
 window.stopPortraitMovie = () => finishMovie?.(false)
 window.playPortraitMovie = (movie, pace) => {
  window.stopPortraitMovie()
  const bytes = Uint8Array.from(atob(movie), character => character.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], {type:'video/mp4'}))
  return new Promise(resolve => {
   finishMovie = played => {
    finishMovie = null
    video.pause()
    video.hidden = true
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
    document.body.classList.remove('speaking')
    resolve(played)
   }
   const finish = finishMovie
   video.onplaying = () => {
    if (finishMovie !== finish) return
    video.hidden = false
    document.body.classList.add('speaking')
    status('Buddy is speaking…')
   }
   video.onended = () => { if (finishMovie === finish) finish(true) }
   video.onerror = () => { if (finishMovie === finish) finish(video.error?.message || 'Video decoding failed') }
   video.src = url
   video.playbackRate = pace
   video.hidden = false
   video.play().catch(error => { if (finishMovie === finish) finish(String(error)) })
  })
 }

 const size = canvas.width = canvas.height = 480
 const surface = document.createElement('canvas')
 surface.width = surface.height = size
 const context = surface.getContext('2d')
 const reduced = matchMedia('(prefers-reduced-motion: reduce)')
 let model
 function buildFace(face) {
  const T = window.BuddyThree
  if (!T || !face.faceWidth) return null
  const renderer = new T.WebGLRenderer({alpha:true, antialias:true})
  renderer.setSize(size, size, false)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(0, 1, 1, 0, .01, 4)
  camera.position.z = 2
  const texture = new T.CanvasTexture(surface)
  texture.colorSpace = T.SRGBColorSpace
  texture.generateMipmaps = false
  texture.minFilter = T.LinearFilter
  const geometry = new T.PlaneGeometry(1, 1, 88, 88)
  const material = new T.MeshBasicMaterial({map:texture})
  scene.add(new T.Mesh(geometry, material))
  const positions = geometry.attributes.position
  const vertices = []
  for (let index = 0; index < positions.count; index++) {
   const x = positions.getX(index) + .5
   const y = .5 - positions.getY(index)
   const u = (x - face.faceX) / face.faceWidth
   const v = (y - face.faceY) / face.faceHeight
   const depth = Math.max(0, 1 - 3.2*u*u - 2.8*v*v) ** 2
   const weight = (cx, cy, w, h) => Math.exp(-(((x-cx)/w)**2 + ((y-cy)/h)**2))
   const brow = side => face[side+'X'] ? weight(face[side+'X'], face[side+'Y'], .17*face.faceWidth, .075*face.faceHeight) : 0
   const jaw = weight(face.x, face.y + face.width*.42, face.width*.72, face.width*.35)
   const cheek = weight(face.x-face.width*.59,face.y-face.height*.55,face.width*.32,face.width*.23)
    + weight(face.x+face.width*.59,face.y-face.height*.55,face.width*.32,face.width*.23)
   vertices.push({x,y,depth,jaw,cheek,brows:brow('left')+brow('right')})
  }
  return {
   draw(time, energy) {
    const seconds = time / 1000
    const nod = Math.sin(seconds*3.4) * .006
    const lift = (.5 + .5*Math.sin(seconds*4.3)) * energy
    vertices.forEach(({x,y,depth,jaw,cheek,brows},index) => {
     const z = depth * face.faceWidth * .26
     const rise = face.faceHeight * (brows*lift*.032 + cheek*Math.max(0,spread)*.055)
     positions.setXYZ(index,x+z*.022*Math.sin(seconds*1.7),
      1-y + rise - jaw*opening*face.width*.045 + depth*nod*face.faceHeight, z)
    })
    positions.needsUpdate = true
    texture.needsUpdate = true
    renderer.render(scene,camera)
    output.drawImage(renderer.domElement,0,0)
   },
   release() {
    geometry.dispose()
    material.dispose()
    texture.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
   }
  }
 }
 let mouth, opening = 0, spread = 0, request = 0, frame = 0

 async function detect() {
  const ticket = ++request
  mouth = null
  model?.release()
  model = null
  output.clearRect(0, 0, size, size)
  if (portrait.hidden || !photo.src.startsWith('data:image/jpeg;')) return
  try {
   const result = await native('portrait', {image: photo.src})
   if (ticket !== request || !result?.width) return
   mouth = result
   if (!reduced.matches) model = buildFace(result)
   update()
  } catch {}
 }

 function render(time) {
  frame = 0
  if (!document.body.classList.contains('speaking') || !mouth || portrait.hidden || !video.hidden) {
   opening = spread = 0
   output.clearRect(0, 0, size, size)
   return
  }
  const [targetOpening, targetSpread] = window.buddyMouth ?? [0, 0]
  opening += (targetOpening - opening) * (targetOpening === 0 ? .78 : .6)
  spread += (targetSpread - spread) * .6
  if (!photo.naturalWidth) return
  context.drawImage(photo,0,0,size,size)
  if ((opening > .02 || Math.abs(spread) > .012) && photo.naturalWidth) {
   const half = mouth.width * size * .49
   const center = mouth.x * size
   const seam = mouth.y * size
   const reach = Math.min(size * .062, Math.max(8, mouth.height * size * 1.4))
   const ratio = photo.naturalWidth / size
   // Stretch the photographed lips and surrounding skin around a small opening.
   // The deformation falls to zero at the corners and outer edge of the patch.
   for (let offset = -Math.floor(half); offset < half; offset++) {
    const x = Math.floor(center + offset)
    const shape = Math.cos(offset / half * Math.PI / 2) ** 2
    const gap = Math.min(half * .29, reach * .36) * opening * shape
    const lipX = (x - offset * spread * shape) * ratio
    context.fillStyle = '#301719'
    context.fillRect(x, seam - gap * .35, 1, gap * 1.35)
    context.drawImage(photo, lipX, (seam - reach) * ratio, ratio, reach * ratio,
      x, seam - reach, 1, reach - gap * .35)
    context.drawImage(photo, lipX, seam * ratio, ratio, reach * ratio,
      x, seam + gap, 1, reach - gap)
   }
  }
  if (model && !reduced.matches) model.draw(time, window.buddySpeechLevel || 0)
  else output.drawImage(surface,0,0)
  frame = requestAnimationFrame(render)
 }

 function update() {
  if (!frame) frame = requestAnimationFrame(render)
 }
 const photoObserver = new MutationObserver(detect)
 photoObserver.observe(portrait, {attributes: true, attributeFilter: ['hidden']})
 photoObserver.observe(photo, {attributes: true, attributeFilter: ['src']})
 photo.addEventListener('load', detect)
 new MutationObserver(update).observe(document.body, {attributes: true, attributeFilter: ['class']})
 detect()
})()
