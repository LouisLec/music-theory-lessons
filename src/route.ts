import { Schema as S, pipe } from 'effect'
import { Route } from 'foldkit'
import { literal, r, slash } from 'foldkit/route'

export const HomeRoute = r('Home')
export const LessonRoute = r('Lesson')
export const NotFoundRoute = r('NotFound', { path: S.String })

export const AppRoute = S.Union([HomeRoute, LessonRoute, NotFoundRoute])

export type HomeRoute = typeof HomeRoute.Type
export type LessonRoute = typeof LessonRoute.Type
export type NotFoundRoute = typeof NotFoundRoute.Type
export type AppRoute = typeof AppRoute.Type

export const homeRouter = pipe(Route.root, Route.mapTo(HomeRoute))

export const lessonRouter = pipe(
  literal('lecon'),
  slash(literal('lire-la-portee')),
  Route.mapTo(LessonRoute),
)

const routeParser = Route.oneOf(lessonRouter, homeRouter)

export const urlToAppRoute = Route.parseUrlWithFallback(
  routeParser,
  NotFoundRoute,
)
