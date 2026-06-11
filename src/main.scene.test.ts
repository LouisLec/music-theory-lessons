import { Scene } from 'foldkit'
import { describe, test } from 'vitest'

import { HomeRoute, Model, NotFoundRoute, update, view } from './main'
import { Lesson } from './page'

const [initialLessonPage] = Lesson.init()

const home = Model.make({
  route: HomeRoute(),
  lessonPage: initialLessonPage,
})
const notFound = (path: string) =>
  Model.make({
    route: NotFoundRoute({ path }),
    lessonPage: initialLessonPage,
  })

describe('scene', () => {
  test('the Home route presents the course and a way into Lesson 1', () => {
    Scene.scene(
      { update, view },
      Scene.with(home),
      Scene.expect(
        Scene.role('heading', { name: 'Apprendre à lire et créer la musique' }),
      ).toExist(),
      Scene.expect(
        Scene.text('Lire la portée couramment', { exact: false }),
      ).toExist(),
    )
  })

  test('an unmatched URL renders the NotFound view', () => {
    Scene.scene(
      { update, view },
      Scene.with(notFound('/missing')),
      Scene.expect(
        Scene.role('heading', { name: 'Page introuvable' }),
      ).toExist(),
    )
  })
})
