import assert from 'node:assert/strict'
import test from 'node:test'

import { merchantFeed } from '../src/lib/merchant-feed.ts'

const feed = merchantFeed({ 'jubbah-black': { '52': 0, '54': 3 } })

test('feed: one item per colour and size, grouped by colour', () => {
  assert.equal(feed.match(/<item>/g)?.length, 15)
  assert.match(feed, /<g:id>jubbah-black-54<\/g:id>/)
  assert.match(feed, /<g:item_group_id>jubbah-black<\/g:item_group_id>/)
})

test('feed: availability follows stock, unknown sizes are out of stock', () => {
  const item = (id: string) => feed.split('<item>').find((chunk) => chunk.includes(`<g:id>${id}</g:id>`)) ?? ''
  assert.match(item('jubbah-black-54'), /in_stock/)
  assert.match(item('jubbah-black-52'), /out_of_stock/)
  assert.match(item('jubbah-sand-56'), /out_of_stock/)
})

test('feed: required Shopping fields on every item', () => {
  for (const chunk of feed.split('<item>').slice(1)) {
    for (const field of ['title', 'link', 'image_link', 'price', 'brand', 'gender', 'age_group', 'color', 'size', 'shipping']) {
      assert.match(chunk, new RegExp(`<g:${field}>`), `missing g:${field}`)
    }
    assert.match(chunk, /<g:price>79\.00 GBP<\/g:price>/)
    assert.match(chunk, /<g:link>https:\/\/www\.kiano\.london\/shop\//)
  }
})
