const test = require('node:test')
const assert = require('node:assert/strict')
const {packet, model, writer, automaticIcon} = require('./lights')

test('only recognized IVE protocols have automatic artwork',()=>{
  assert.equal(automaticIcon('v1'),'IVE-V1')
  assert.equal(automaticIcon('v2'),'IVE-V2')
  assert.equal(automaticIcon(undefined),'default')
  assert.equal(automaticIcon('unknown'),'default')
})
const {frame,gradient} = require('./effects')
const light = {x:.25,y:.5,color:'#ff0000',brightness:100}
const fx = {pattern:'Wave',direction:'right',stops:['#ff0000','#0000ff']}

test('waves travel across the stage and interpolate across the loop boundary',()=>{
  assert.deepEqual(frame(light,fx,.25),[255,0,0])
  assert.deepEqual(frame({...light,x:.75},fx,.25),[0,0,255])
  assert.deepEqual(frame(light,{...fx,direction:'left'},.25),[0,0,255])
  assert.deepEqual(gradient(fx.stops,-.25),[127.5,0,127.5])
})

test('pulse scales brightness, shift blends to peak color and ripple delays edges',()=>{
  const solid = {...fx,pattern:'Solid'}
  assert.deepEqual(frame(light,solid,0,[.5]),[128,0,0])
  assert.deepEqual(frame(light,{...solid,reaction:'shift'},0,[1]),[0,0,255])
  const ripple = {...solid,reaction:'ripple'}
  assert.deepEqual(frame({...light,x:.5},ripple,0,[1,0]),[255,0,0])
  assert.deepEqual(frame({...light,x:0,y:0},ripple,0,[1,0]),[0,0,0])
})

test('IVE packet layouts and checksums', () => {
  assert.deepEqual([...packet('v1',[255,0,0])],[1,1,11,0,0,255,0,0,0,0,10])
  assert.deepEqual([...packet('v2',[255,0,0])],[1,255,0,255,0,0,0,0,255])
  assert.equal(model('IVE OLS 2'),'v2')
  assert.equal(model('MultiM'),'v1')
})

test('busy peripheral receives only newest queued frame', async () => {
  const sent = []
  const send = writer({properties:{writeWithoutResponse:true},
    writeValueWithoutResponse: async bytes => sent.push(bytes[3])},'v2',assert.fail)
  await Promise.all([1,2,3].map(r=>send([r,0,0])))
  await send([3,0,0])
  assert.deepEqual(sent,[1,3])
})

test('a stalled v1 connection does not block v2 or replay stale colors', async () => {
  const slowFrames = [], fastFrames = []
  const gate = Promise.withResolvers()
  const slow = writer({
    properties:{writeWithoutResponse:false},
    writeValueWithResponse: bytes => {
      slowFrames.push([...bytes])
      return gate.promise
    }
  },'v1',assert.fail)
  const fast = writer({
    properties:{writeWithoutResponse:true},
    writeValueWithoutResponse: async bytes => fastFrames.push([...bytes])
  },'v2',assert.fail)
  const colors = [[255,0,0],[0,255,0],[0,0,255],[0,0,0]]
  const pending = []
  for (const rgb of colors) {
    pending.push(slow(rgb))
    await fast(rgb)
  }
  assert.deepEqual(fastFrames,colors.map(rgb=>[...packet('v2',rgb)]))
  assert.equal(slowFrames.length,1)
  gate.resolve()
  await Promise.all(pending)
  assert.deepEqual(slowFrames,[colors[0],colors.at(-1)].map(rgb=>[...packet('v1',rgb)]))
})
