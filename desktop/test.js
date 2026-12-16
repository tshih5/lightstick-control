const test = require('node:test')
const assert = require('node:assert/strict')
const {packet, model, writer} = require('./lights')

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
