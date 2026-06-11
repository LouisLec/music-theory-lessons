import abcjs from 'abcjs'
import { Array, Effect, Match as M, Option, Random, Schema as S } from 'effect'
import { Command, Submodel } from 'foldkit'
import { Html, html } from 'foldkit/html'
import { m } from 'foldkit/message'
import { ts } from 'foldkit/schema'
import { evo } from 'foldkit/struct'

import { AbcView } from '../component'

// DOMAIN

export const NoteName = S.Literals(['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'])
export type NoteName = typeof NoteName.Type

const ALL_NAMES: ReadonlyArray<NoteName> = [
  'Do',
  'Ré',
  'Mi',
  'Fa',
  'Sol',
  'La',
  'Si',
]

const LETTER: Record<NoteName, string> = {
  Do: 'C',
  Ré: 'D',
  Mi: 'E',
  Fa: 'F',
  Sol: 'G',
  La: 'A',
  Si: 'B',
}

const TrainerNote = S.Struct({ abc: S.String, name: NoteName })
type TrainerNote = typeof TrainerNote.Type

const Clef = S.Literals(['Treble', 'Bass'])
type Clef = typeof Clef.Type

const CLEF_TOKEN: Record<Clef, string> = { Treble: 'treble', Bass: 'bass' }

const fullScore = (abc: string, clef: Clef): string =>
  `X:1\nL:1/1\nK:C clef=${CLEF_TOKEN[clef]}\n${abc}|`

/** The treble-clef pool from the vanilla lesson: a full octave plus the high
 *  register so the drill exercises both lines and spaces. Solfège answer +
 *  abcjs pitch token, e.g. lowercase `c` is the octave above `C`. */
const trebleRange: Array.NonEmptyReadonlyArray<TrainerNote> = [
  { abc: 'C', name: 'Do' },
  { abc: 'D', name: 'Ré' },
  { abc: 'E', name: 'Mi' },
  { abc: 'F', name: 'Fa' },
  { abc: 'G', name: 'Sol' },
  { abc: 'A', name: 'La' },
  { abc: 'B', name: 'Si' },
  { abc: 'c', name: 'Do' },
  { abc: 'd', name: 'Ré' },
  { abc: 'e', name: 'Mi' },
  { abc: 'f', name: 'Fa' },
  { abc: 'g', name: 'Sol' },
]

// MODEL

export const AwaitingNote = ts('AwaitingNote')
export const Asking = ts('Asking', { note: TrainerNote })
const Outcome = S.Literals(['Correct', 'Incorrect'])
export const Answered = ts('Answered', {
  note: TrainerNote,
  chosen: NoteName,
  outcome: Outcome,
})
export const Round = S.Union([AwaitingNote, Asking, Answered])
export type Round = typeof Round.Type

const Stats = S.Struct({
  successes: S.Number,
  attempts: S.Number,
  streak: S.Number,
})

export const Model = S.Struct({
  pool: S.NonEmptyArray(TrainerNote),
  clef: Clef,
  round: Round,
  stats: Stats,
})
export type Model = typeof Model.Type

// MESSAGE

export const DrewNote = m('DrewNote', { note: TrainerNote })
export const ClickedName = m('ClickedName', { name: NoteName })
export const ClickedNextNote = m('ClickedNextNote')
export const ClickedReplay = m('ClickedReplay')
export const CompletedPlayNote = m('CompletedPlayNote')
const RenderedTrainerScore = m('RenderedTrainerScore')
const FailedRenderTrainerScore = m('FailedRenderTrainerScore', {
  reason: S.String,
})

export const Message = S.Union([
  DrewNote,
  ClickedName,
  ClickedNextNote,
  ClickedReplay,
  CompletedPlayNote,
  RenderedTrainerScore,
  FailedRenderTrainerScore,
])
export type Message = typeof Message.Type

// INIT

export const init = (): readonly [
  Model,
  ReadonlyArray<Command.Command<Message>>,
] => [
  {
    pool: trebleRange,
    clef: 'Treble',
    round: AwaitingNote(),
    stats: { successes: 0, attempts: 0, streak: 0 },
  },
  [DrawNote({ pool: trebleRange, maybeAvoid: Option.none() })],
]

// COMMAND

/** Picks a note from the pool with Effect's `Random` (never `Math.random`, so
 *  update stays pure and Story tests stay deterministic). Avoids repeating the
 *  current note unless the pool would become empty. */
const pickNote = (
  pool: Array.NonEmptyReadonlyArray<TrainerNote>,
  maybeAvoid: Option.Option<string>,
): Effect.Effect<TrainerNote> =>
  Effect.gen(function* () {
    const candidates = Option.match(maybeAvoid, {
      onNone: () => pool,
      onSome: avoid => {
        const filtered = Array.filter(pool, note => note.abc !== avoid)
        return Array.isArrayNonEmpty(filtered) ? filtered : pool
      },
    })
    const index = yield* Random.nextIntBetween(0, candidates.length, {
      halfOpen: true,
    })
    return Option.getOrElse(Array.get(candidates, index), () =>
      Array.headNonEmpty(pool),
    )
  })

export const DrawNote = Command.define(
  'DrawNote',
  {
    pool: S.NonEmptyArray(TrainerNote),
    maybeAvoid: S.Option(S.String),
  },
  DrewNote,
)(({ pool, maybeAvoid }) =>
  pickNote(pool, maybeAvoid).pipe(Effect.map(note => DrewNote({ note }))),
)

/** Plays a single note. The visualObj is rebuilt off-screen from the ABC
 *  string on every play, so no abcjs handle ever lives in the Model. A single
 *  `CompletedPlayNote` covers success, missing audio support, and errors. */
export const PlayNote = Command.define(
  'PlayNote',
  { abc: S.String, clef: Clef },
  CompletedPlayNote,
)(({ abc, clef }) =>
  Effect.gen(function* () {
    if (!abcjs.synth.supportsAudio()) {
      return CompletedPlayNote()
    }
    const offscreen = document.createElement('div')
    const visualObj = yield* Effect.fromOption(
      Array.head(abcjs.renderAbc(offscreen, fullScore(abc, clef))),
    )
    const synth = new abcjs.synth.CreateSynth()
    yield* Effect.promise(() =>
      synth.init({ visualObj, options: { soundFontVolumeMultiplier: 1.2 } }),
    )
    yield* Effect.promise(() => synth.prime())
    yield* Effect.sync(() => synth.start())
    return CompletedPlayNote()
  }).pipe(Effect.catch(() => Effect.succeed(CompletedPlayNote()))),
)

// UPDATE

type UpdateReturn = readonly [Model, ReadonlyArray<Command.Command<Message>>]
const withUpdateReturn = M.withReturnType<UpdateReturn>()

const maybeCurrentAbc = (round: Round): Option.Option<string> =>
  M.value(round).pipe(
    M.withReturnType<Option.Option<string>>(),
    M.tagsExhaustive({
      AwaitingNote: () => Option.none(),
      Asking: ({ note }) => Option.some(note.abc),
      Answered: ({ note }) => Option.some(note.abc),
    }),
  )

export const update = (model: Model, message: Message): UpdateReturn =>
  M.value(message).pipe(
    withUpdateReturn,
    M.tagsExhaustive({
      DrewNote: ({ note }) => [
        evo(model, { round: () => Asking({ note }) }),
        [],
      ],

      ClickedName: ({ name }) =>
        M.value(model.round).pipe(
          withUpdateReturn,
          M.tagsExhaustive({
            AwaitingNote: () => [model, []],
            Answered: () => [model, []],
            Asking: ({ note }) => {
              const outcome = name === note.name ? 'Correct' : 'Incorrect'
              return [
                evo(model, {
                  round: () => Answered({ note, chosen: name, outcome }),
                  stats: stats => ({
                    attempts: stats.attempts + 1,
                    successes:
                      stats.successes + (outcome === 'Correct' ? 1 : 0),
                    streak: outcome === 'Correct' ? stats.streak + 1 : 0,
                  }),
                }),
                [PlayNote({ abc: note.abc, clef: model.clef })],
              ]
            },
          }),
        ),

      ClickedNextNote: () => [
        evo(model, { round: () => AwaitingNote() }),
        [
          DrawNote({
            pool: model.pool,
            maybeAvoid: maybeCurrentAbc(model.round),
          }),
        ],
      ],

      ClickedReplay: () =>
        Option.match(maybeCurrentAbc(model.round), {
          onNone: () => [model, []],
          onSome: abc => [model, [PlayNote({ abc, clef: model.clef })]],
        }),

      CompletedPlayNote: () => [model, []],
      RenderedTrainerScore: () => [model, []],
      FailedRenderTrainerScore: () => [model, []],
    }),
  )

// VIEW

type ButtonVariant = 'idle' | 'good' | 'bad' | 'muted'

const BUTTON_BASE =
  'flex flex-col items-center justify-center rounded-lg border px-4 py-3 font-semibold transition select-none'

const BUTTON_VARIANT_CLASS: Record<ButtonVariant, string> = {
  idle: 'border-slate-300 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50 cursor-pointer',
  good: 'border-emerald-500 bg-emerald-50 text-emerald-800',
  bad: 'border-rose-500 bg-rose-50 text-rose-800',
  muted: 'border-slate-200 bg-slate-50 text-slate-500',
}

const buttonClassName = (variant: ButtonVariant): string =>
  `${BUTTON_BASE} ${BUTTON_VARIANT_CLASS[variant]}`

const answerButtonVariant = (round: Round, name: NoteName): ButtonVariant =>
  M.value(round).pipe(
    M.withReturnType<ButtonVariant>(),
    M.tagsExhaustive({
      AwaitingNote: () => 'muted',
      Asking: () => 'idle',
      Answered: ({ note, chosen }) => {
        if (name === note.name) {
          return 'good'
        }
        if (name === chosen) {
          return 'bad'
        }
        return 'muted'
      },
    }),
  )

const statChip = (label: string, value: number): Html => {
  const h = html<Message>()
  return h.div(
    [h.Class('flex flex-col items-center px-4')],
    [
      h.span(
        [h.Class('text-2xl font-bold tabular-nums text-slate-800')],
        [String(value)],
      ),
      h.span(
        [h.Class('text-xs uppercase tracking-wide text-slate-500')],
        [label],
      ),
    ],
  )
}

const feedbackView = (round: Round): Html => {
  const h = html<Message>()
  return M.value(round).pipe(
    M.tagsExhaustive({
      AwaitingNote: () => h.empty,
      Asking: () =>
        h.p(
          [h.Class('min-h-6 text-center text-slate-500')],
          ['Quelle est cette note ?'],
        ),
      Answered: ({ note, outcome }) => {
        const correct = `${note.name} (${LETTER[note.name]})`
        return outcome === 'Correct'
          ? h.p(
              [h.Class('min-h-6 text-center font-medium text-emerald-700')],
              [`✅ Oui ! C'est un ${correct}.`],
            )
          : h.p(
              [h.Class('min-h-6 text-center font-medium text-rose-700')],
              [`❌ Non — c'était un ${correct}.`],
            )
      },
    }),
  )
}

const scoreView = (model: Model): Html => {
  const h = html<Message>()

  const onRendered = (): Message => RenderedTrainerScore()
  const onFailedRender = (reason: string): Message =>
    FailedRenderTrainerScore({ reason })

  const noteScore = (note: TrainerNote): Html =>
    AbcView.view({
      abc: fullScore(note.abc, model.clef),
      isAudioEnabled: false,
      scale: 2.4,
      onRendered,
      onFailedRender,
    })

  return M.value(model.round).pipe(
    M.tagsExhaustive({
      AwaitingNote: () =>
        h.div(
          [
            h.Class(
              'flex h-40 items-center justify-center text-slate-400 italic',
            ),
          ],
          ['Préparation de la note…'],
        ),
      Asking: ({ note }) => noteScore(note),
      Answered: ({ note }) => noteScore(note),
    }),
  )
}

export const view = Submodel.defineView<Model, Message>((model): Html => {
  const h = html<Message>()

  const isAsking = model.round._tag === 'Asking'

  return h.div(
    [
      h.Class(
        'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm not-prose',
      ),
    ],
    [
      h.div(
        [h.Class('mb-4 flex items-center justify-between gap-4')],
        [
          h.h3(
            [h.Class('text-lg font-semibold text-slate-800')],
            ['Nomme la note (clé de sol)'],
          ),
          h.div(
            [h.Class('flex divide-x divide-slate-200')],
            [
              statChip('Réussites', model.stats.successes),
              statChip('Essais', model.stats.attempts),
              statChip('Série', model.stats.streak),
            ],
          ),
        ],
      ),

      h.div(
        [
          h.Class(
            'mb-4 flex min-h-40 items-center justify-center rounded-xl bg-slate-50 p-4',
          ),
        ],
        [
          h.keyed('div')(
            model.round._tag === 'AwaitingNote' ? 'placeholder' : 'score',
            [h.Class('w-full')],
            [scoreView(model)],
          ),
        ],
      ),

      h.div(
        [h.Class('mb-4 grid grid-cols-4 gap-2 sm:grid-cols-7')],
        Array.map(ALL_NAMES, name =>
          h.button(
            [
              h.OnClick(ClickedName({ name })),
              h.Disabled(!isAsking),
              h.Class(buttonClassName(answerButtonVariant(model.round, name))),
            ],
            [
              h.span([], [name]),
              h.span(
                [h.Class('text-xs font-normal text-slate-500')],
                [LETTER[name]],
              ),
            ],
          ),
        ),
      ),

      h.div(
        [h.Class('min-h-6'), h.Role('status'), h.AriaLive('polite')],
        [feedbackView(model.round)],
      ),

      h.div(
        [h.Class('mt-4 flex justify-center gap-3')],
        [
          h.button(
            [
              h.OnClick(ClickedNextNote()),
              h.Class(
                'rounded-lg bg-sky-600 px-5 py-2 font-semibold text-white transition hover:bg-sky-700 cursor-pointer',
              ),
            ],
            ['Note suivante →'],
          ),
          h.button(
            [
              h.OnClick(ClickedReplay()),
              h.Disabled(model.round._tag === 'AwaitingNote'),
              h.Class(
                'rounded-lg border border-slate-300 px-5 py-2 font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer disabled:opacity-40',
              ),
            ],
            ['🔊 Rejouer'],
          ),
        ],
      ),
    ],
  )
})
