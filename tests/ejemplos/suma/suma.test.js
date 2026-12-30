const test = require('node:test'), assert = require('node:assert')
test('suma', () => assert.equal(require('./suma.js')(2, 3), 5))
test('suma negativos', () => assert.equal(require('./suma.js')(-2, -3), -5))
