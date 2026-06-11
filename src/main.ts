import { Effect, Match as M, Schema as S } from 'effect'
import { Command, Runtime } from 'foldkit'
import { Document, Html, html } from 'foldkit/html'
import { m } from 'foldkit/message'
import { UrlRequest, load, pushUrl } from 'foldkit/navigation'
import { evo } from 'foldkit/struct'
import { Url, toString as urlToString } from 'foldkit/url'

import { Lesson } from './page'
import { AppRoute, homeRouter, lessonRouter, urlToAppRoute } from './route'

export { AppRoute, HomeRoute, LessonRoute, NotFoundRoute } from './route'

// MODEL

export const Model = S.Struct({
  route: AppRoute,
  lessonPage: Lesson.Model,
})

export type Model = typeof Model.Type

// MESSAGE

export const CompletedNavigateInternal = m('CompletedNavigateInternal')
export const CompletedLoadExternal = m('CompletedLoadExternal')
export const ClickedLink = m('ClickedLink', {
  request: UrlRequest,
})
export const ChangedUrl = m('ChangedUrl', { url: Url })
export const GotLessonMessage = m('GotLessonMessage', {
  message: Lesson.Message,
})

export const Message = S.Union([
  CompletedNavigateInternal,
  CompletedLoadExternal,
  ClickedLink,
  ChangedUrl,
  GotLessonMessage,
])
export type Message = typeof Message.Type

// INIT

export const init: Runtime.RoutingApplicationInit<Model, Message> = (
  url: Url,
) => {
  const route = urlToAppRoute(url)
  const [lessonPage, lessonCommands] = Lesson.init()

  return [
    { route, lessonPage },
    Command.mapMessages(lessonCommands, childMessage =>
      GotLessonMessage({ message: childMessage }),
    ),
  ]
}

// COMMAND

const NavigateInternal = Command.define(
  'NavigateInternal',
  { url: S.String },
  CompletedNavigateInternal,
)(({ url }) => pushUrl(url).pipe(Effect.as(CompletedNavigateInternal())))

const LoadExternal = Command.define(
  'LoadExternal',
  { href: S.String },
  CompletedLoadExternal,
)(({ href }) => load(href).pipe(Effect.as(CompletedLoadExternal())))

// UPDATE

type UpdateReturn = readonly [Model, ReadonlyArray<Command.Command<Message>>]
const withUpdateReturn = M.withReturnType<UpdateReturn>()

export const update = (model: Model, message: Message): UpdateReturn =>
  M.value(message).pipe(
    withUpdateReturn,
    M.tagsExhaustive({
      CompletedNavigateInternal: () => [model, []],
      CompletedLoadExternal: () => [model, []],

      ClickedLink: ({ request }) =>
        M.value(request).pipe(
          withUpdateReturn,
          M.tagsExhaustive({
            Internal: ({ url }) => [
              model,
              [NavigateInternal({ url: urlToString(url) })],
            ],
            External: ({ href }) => [model, [LoadExternal({ href })]],
          }),
        ),

      ChangedUrl: ({ url }) => [
        evo(model, { route: () => urlToAppRoute(url) }),
        [],
      ],

      GotLessonMessage: ({ message }) => {
        const [nextLessonPage, lessonCommands] = Lesson.update(
          model.lessonPage,
          message,
        )
        return [
          evo(model, { lessonPage: () => nextLessonPage }),
          Command.mapMessages(lessonCommands, childMessage =>
            GotLessonMessage({ message: childMessage }),
          ),
        ]
      },
    }),
  )

// VIEW

const headerView = (): Html => {
  const h = html<Message>()

  return h.header(
    [h.Class('border-b border-slate-200 bg-white')],
    [
      h.div(
        [h.Class('mx-auto flex max-w-3xl items-center px-6 py-3')],
        [
          h.a(
            [
              h.Href(homeRouter()),
              h.Class('font-semibold text-slate-900 no-underline'),
            ],
            ['🎵 Solfège'],
          ),
        ],
      ),
    ],
  )
}

const homeView = (): Html => {
  const h = html<Message>()

  return h.div(
    [h.Class('mx-auto max-w-3xl px-6 py-12')],
    [
      h.p(
        [
          h.Class(
            'text-sm font-semibold uppercase tracking-widest text-sky-600',
          ),
        ],
        ['Cours de solfège'],
      ),
      h.h1(
        [h.Class('mt-2 text-4xl font-bold text-slate-900')],
        ['Apprendre à lire et créer la musique'],
      ),
      h.p(
        [h.Class('mt-4 text-lg text-slate-600')],
        [
          'Un cours interactif, une leçon à la fois — calibré sur ta progression. ' +
            'On commence par lire la portée couramment.',
        ],
      ),
      h.a(
        [
          h.Href(lessonRouter()),
          h.Class(
            'mt-8 block rounded-2xl border border-slate-200 bg-white p-6 no-underline shadow-sm transition hover:border-sky-300 hover:shadow',
          ),
        ],
        [
          h.div(
            [h.Class('flex items-baseline justify-between')],
            [
              h.span(
                [
                  h.Class(
                    'text-xs font-semibold uppercase tracking-widest text-sky-600',
                  ),
                ],
                ['Leçon 1'],
              ),
              h.span([h.Class('text-sm text-slate-400')], ['Lecture']),
            ],
          ),
          h.h2(
            [h.Class('mt-2 text-2xl font-semibold text-slate-900')],
            ['Lire la portée couramment'],
          ),
          h.p(
            [h.Class('mt-1 text-slate-600')],
            [
              'La clé de sol, le nom des notes, et un entraîneur pour graver la ' +
                'lecture dans ta mémoire.',
            ],
          ),
        ],
      ),
      h.p(
        [h.Class('mt-6 text-sm text-slate-400')],
        ["La suite s'adaptera à ton ressenti à la fin de chaque leçon."],
      ),
    ],
  )
}

const notFoundView = (path: string): Html => {
  const h = html<Message>()

  return h.div(
    [h.Class('mx-auto max-w-3xl px-6 py-12')],
    [
      h.h1(
        [h.Class('text-4xl font-bold text-slate-900')],
        ['Page introuvable'],
      ),
      h.p(
        [h.Class('mt-4 text-lg text-slate-600')],
        [`Rien à l'adresse « ${path} ».`],
      ),
      h.a(
        [h.Href(homeRouter()), h.Class('mt-6 inline-block text-sky-600')],
        ["← Retour à l'accueil"],
      ),
    ],
  )
}

const routeTitle = (route: Model['route']): string =>
  M.value(route).pipe(
    M.tag('Lesson', () => 'Lire la portée | Leçon 1 — Solfège'),
    M.tag('NotFound', () => 'Introuvable — Solfège'),
    M.orElse(() => 'Solfège — cours interactif'),
  )

export const view = (model: Model): Document => {
  const h = html<Message>()

  const routeContent = M.value(model.route).pipe(
    M.tagsExhaustive({
      Home: homeView,
      Lesson: () =>
        h.submodel({
          slotId: 'lesson',
          model: model.lessonPage,
          view: Lesson.view,
          toParentMessage: message => GotLessonMessage({ message }),
        }),
      NotFound: ({ path }) => notFoundView(path),
    }),
  )

  return {
    title: routeTitle(model.route),
    body: h.div(
      [h.Class('min-h-screen bg-slate-50')],
      [
        headerView(),
        h.main([], [h.keyed('div')(model.route._tag, [], [routeContent])]),
      ],
    ),
  }
}
