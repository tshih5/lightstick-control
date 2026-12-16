function distance(s) {
  return Math.min(1, Math.hypot(s.x-.5, s.y-.5)*Math.SQRT2)
}

function position(s, direction) {
  switch (direction) {
    case 'left': return 1-s.x
    case 'up': return 1-s.y
    case 'down': return s.y
    case 'out': return distance(s)
    case 'in': return 1-distance(s)
    default: return s.x
  }
}

const wrap = value => value-Math.floor(value)
const decode = hex => hex.slice(1).match(/../g).map(v=>parseInt(v,16))

function gradient(stops, phase) {
  const index = wrap(phase)*stops.length
  const i = Math.floor(index)
  const next = decode(stops[(i+1)%stops.length])
  return decode(stops[i]).map((v,k)=>v+(next[k]-v)*(index-i))
}

function frame(s, fx, phase, history) {
  const p = position(s,fx.direction)
  const wave = wrap(phase-p)
  let rgb = decode(s.color)
  let gain = s.brightness/100
  switch (fx.pattern) {
    case 'Wave': rgb = gradient(fx.stops,wave); break
    case 'Fade': rgb = gradient(fx.stops,phase); break
    case 'Steps': rgb = decode(fx.stops[Math.floor(wave*fx.stops.length)]); break
    case 'Chase': gain *= .06+.94*Math.pow(1-wave,4); break
    case 'Breathe': gain *= .55+.45*Math.cos(phase*2*Math.PI); break
  }
  if (history) {
    if (fx.reaction === 'shift') {
      const target = decode(fx.stops.at(-1))
      rgb = rgb.map((v,i)=>v+(target[i]-v)*history[0])
    } else if (fx.reaction === 'ripple') {
      gain *= history[Math.round(distance(s)*(history.length-1))]
    } else gain *= history[0]
  }
  return rgb.map(v=>Math.round(v*gain))
}

if (typeof module !== 'undefined') module.exports = {frame,gradient,position}
