import { Option } from 'effect'
import { Story } from 'foldkit'
import { fromString } from 'foldkit/url'
import { describe, expect, test } from 'vitest'

import { ChangedUrl, HomeRoute, Model, update } from './main'
import { Lesson } from './page'

const [initialLessonPage] = Lesson.init()

const home = Model.make({
  route: HomeRoute(),
  lessonPage: initialLessonPage,
})

const urlOrThrow = (raw: string) =>
  Option.getOrThrowWith(
    fromString(raw),
    () => new Error(`Failed to parse url: ${raw}`),
  )

describe('update', () => {
  describe('ChangedUrl', () => {
    test('the root path parses to Home', () => {
      Story.story(
        update,
        Story.with(home),
        Story.message(ChangedUrl({ url: urlOrThrow('http://localhost/') })),
        Story.Command.expectNone(),
        Story.model(model => {
          expect(model.route._tag).toBe('Home')
        }),
      )
    })

    test('navigating to /lecon/lire-la-portee parses to the Lesson route', () => {
      Story.story(
        update,
        Story.with(home),
        Story.message(
          ChangedUrl({
            url: urlOrThrow('http://localhost/lecon/lire-la-portee'),
          }),
        ),
        Story.Command.expectNone(),
        Story.model(model => {
          expect(model.route._tag).toBe('Lesson')
        }),
      )
    })

    test('an unknown path falls through to NotFound with the path captured', () => {
      Story.story(
        update,
        Story.with(home),
        Story.message(
          ChangedUrl({ url: urlOrThrow('http://localhost/missing') }),
        ),
        Story.model(model => {
          if (model.route._tag === 'NotFound') {
            expect(model.route.path).toBe('/missing')
          } else {
            throw new Error('Expected NotFound route')
          }
        }),
      )
    })
  })
})
