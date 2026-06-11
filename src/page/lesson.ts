import { Match as M, Option, Schema as S } from 'effect'
import { Command, Submodel } from 'foldkit'
import { Html, html } from 'foldkit/html'
import { m } from 'foldkit/message'
import { evo } from 'foldkit/struct'

import { AbcView } from '../component'
import * as NoteTrainer from './noteTrainer'

// MODEL

export const Model = S.Struct({
  trainer: NoteTrainer.Model,
})
export type Model = typeof Model.Type

// MESSAGE

export const GotTrainerMessage = m('GotTrainerMessage', {
  message: NoteTrainer.Message,
})
export const RenderedLessonScore = m('RenderedLessonScore')
export const FailedRenderLessonScore = m('FailedRenderLessonScore', {
  reason: S.String,
})

export const Message = S.Union([
  GotTrainerMessage,
  RenderedLessonScore,
  FailedRenderLessonScore,
])
export type Message = typeof Message.Type

// INIT

export const init = (): readonly [
  Model,
  ReadonlyArray<Command.Command<Message>>,
] => {
  const [trainer, trainerCommands] = NoteTrainer.init()
  return [
    { trainer },
    Command.mapMessages(trainerCommands, message =>
      GotTrainerMessage({ message }),
    ),
  ]
}

// UPDATE

type UpdateReturn = readonly [Model, ReadonlyArray<Command.Command<Message>>]
const withUpdateReturn = M.withReturnType<UpdateReturn>()

export const update = (model: Model, message: Message): UpdateReturn =>
  M.value(message).pipe(
    withUpdateReturn,
    M.tagsExhaustive({
      GotTrainerMessage: ({ message: trainerMessage }) => {
        const [nextTrainer, trainerCommands] = NoteTrainer.update(
          model.trainer,
          trainerMessage,
        )
        return [
          evo(model, { trainer: () => nextTrainer }),
          Command.mapMessages(trainerCommands, childMessage =>
            GotTrainerMessage({ message: childMessage }),
          ),
        ]
      },
      RenderedLessonScore: () => [model, []],
      FailedRenderLessonScore: () => [model, []],
    }),
  )

// VIEW HELPERS

const kicker = (text: string): Html => {
  const h = html<Message>()
  return h.p(
    [
      h.Class(
        'text-sm font-semibold uppercase tracking-widest text-sky-700 mb-2',
      ),
    ],
    [text],
  )
}

const h1 = (text: string): Html => {
  const h = html<Message>()
  return h.h1(
    [h.Class('text-4xl font-bold text-slate-900 leading-tight mb-4')],
    [text],
  )
}

const h2 = (text: string): Html => {
  const h = html<Message>()
  return h.h2(
    [h.Class('text-2xl font-semibold text-slate-900 mt-12 mb-3')],
    [text],
  )
}

const h3 = (text: string): Html => {
  const h = html<Message>()
  return h.h3(
    [h.Class('text-xl font-semibold text-slate-800 mt-8 mb-3')],
    [text],
  )
}

const lead = (children: ReadonlyArray<string | Html>): Html => {
  const h = html<Message>()
  return h.p(
    [h.Class('text-xl text-slate-700 leading-relaxed mb-6')],
    [...children],
  )
}

const p = (children: ReadonlyArray<string | Html>): Html => {
  const h = html<Message>()
  return h.p([h.Class('text-lg text-slate-700 leading-relaxed mb-4')], [
    ...children,
  ])
}

const strong = (text: string): Html => {
  const h = html<Message>()
  return h.strong([h.Class('font-semibold text-slate-900')], [text])
}

const em = (text: string): Html => {
  const h = html<Message>()
  return h.em([h.Class('italic')], [text])
}

const mark = (text: string): Html => {
  const h = html<Message>()
  return h.mark(
    [h.Class('bg-sky-100 text-sky-900 rounded px-1 font-medium')],
    [text],
  )
}

const BOX_STYLE: Record<
  'info' | 'mnemo' | 'tip',
  { container: string; label: string; title: string }
> = {
  info: {
    container: 'border-sky-300 bg-sky-50',
    label: 'text-sky-700',
    title: 'À retenir',
  },
  mnemo: {
    container: 'border-violet-300 bg-violet-50',
    label: 'text-violet-700',
    title: 'Moyen mnémotechnique',
  },
  tip: {
    container: 'border-amber-300 bg-amber-50',
    label: 'text-amber-700',
    title: 'Conseil',
  },
}

const box = (
  kind: 'info' | 'mnemo' | 'tip',
  children: ReadonlyArray<string | Html>,
): Html => {
  const h = html<Message>()
  const style = BOX_STYLE[kind]
  return h.aside(
    [h.Class(`my-6 rounded-xl border-l-4 p-4 ${style.container}`)],
    [
      h.p(
        [
          h.Class(
            `mb-1 text-xs font-bold uppercase tracking-wide ${style.label}`,
          ),
        ],
        [style.title],
      ),
      h.p([h.Class('text-slate-800 leading-relaxed')], [...children]),
    ],
  )
}

const score = (config: {
  abc: string
  caption: string
  isAudioEnabled?: boolean
  tempo: number
}): Html => {
  const onRendered = (): Message => RenderedLessonScore()
  const onFailedRender = (reason: string): Message =>
    FailedRenderLessonScore({ reason })

  return AbcView.view({
    abc: config.abc,
    maybeCaption: Option.some(config.caption),
    isAudioEnabled: config.isAudioEnabled ?? true,
    tempo: config.tempo,
    onRendered,
    onFailedRender,
  })
}

// VIEW

export const view = Submodel.defineView<Model, Message>((model): Html => {
  const h = html<Message>()

  return h.article(
    [h.Class('max-w-2xl mx-auto px-4 py-8')],
    [
      kicker('Module 1 · Lecture — Leçon 1'),
      h1('Lire la portée couramment'),
      lead([
        "Objectif : qu'en regardant une note posée sur les lignes, son nom te vienne ",
        em('sans réfléchir'),
        " — comme tu reconnais une lettre. On construit ça brique par brique, et tu l'entends à chaque étape.",
      ]),

      // 1. La portée = une échelle de hauteurs
      h2("1. La portée, c'est une échelle"),
      p([
        "Une partition s'écrit sur une ",
        mark('portée'),
        ' : 5 lignes horizontales et les 4 espaces entre elles. La règle est simple et physique : ',
        strong(
          'plus une note est haute sur la portée, plus le son est aigu',
        ),
        '. Plus elle est basse, plus le son est grave.',
      ]),
      p(['Écoute cette suite de notes qui grimpe, marche après marche :']),
      score({
        abc: 'X:1\nL:1/4\nK:C clef=treble\nC D E F | G A B c |',
        caption:
          "Ça monte sur la portée → ça monte à l'oreille. Clique ▶ pour entendre.",
        tempo: 100,
      }),

      // 2. La clé de sol
      h2('2. La clé de sol : le point de repère'),
      p([
        'Au début de la portée, ce joli symbole 𝄞 est la ',
        mark('clé de sol'),
        ". Son rôle : elle s'enroule autour de la ",
        strong('2ᵉ ligne'),
        " (en partant du bas) pour dire « ici, c'est un Sol ». Tout le reste se déduit de ce point d'ancrage. C'est la clé qu'on utilise pour la guitare, le chant, la main droite du piano — tu la croiseras partout.",
      ]),
      box('info', [
        'Les noms des notes tournent en boucle sur 7 : ',
        strong('Do Ré Mi Fa Sol La Si'),
        ", puis ça repart à Do. En notation anglo-saxonne (celle d'abcjs et de la plupart des contenus en ligne) : ",
        strong('C D E F G A B'),
        '. Même chose, autre alphabet : Do=C, Ré=D, Mi=E, Fa=F, Sol=G, La=A, Si=B.',
      ]),

      // 3. Les lignes
      h2('3. Les notes sur les lignes'),
      p([
        'En partant de la ligne du bas vers le haut, les 5 lignes portent ces notes :',
      ]),
      score({
        abc: 'X:1\nL:1/4\nK:C clef=treble\n"^Mi"E "^Sol"G "^Si"B "^Ré"d | "^Fa"f x x x |',
        caption: 'Lignes, de bas en haut : Mi · Sol · Si · Ré · Fa',
        tempo: 96,
      }),
      box('mnemo', [
        strong('Mi – Sol – Si – Ré – Fa'),
        '. Récite-le comme une formule magique, de bas en haut. Version anglaise très répandue : ',
        em('« Every Good Boy Does Fine »'),
        ' → ',
        strong('E G B D F'),
        '.',
      ]),

      // 4. Les espaces
      h3('Les notes dans les interlignes'),
      p([
        'Entre les lignes, les 4 espaces portent ces notes (toujours de bas en haut) :',
      ]),
      score({
        abc: 'X:1\nL:1/4\nK:C clef=treble\n"^Fa"F "^La"A "^Do"c "^Mi"e |',
        caption: 'Espaces, de bas en haut : Fa · La · Do · Mi',
        tempo: 96,
      }),
      box('mnemo', [
        'En anglais, les 4 espaces épellent littéralement le mot ',
        strong('FACE'),
        ' → ',
        strong('F A C E'),
        ' (Fa La Do Mi). Imparable.',
      ]),

      // 5. Le déclic
      h2("4. Le déclic : lignes et espaces s'alternent"),
      p([
        "Tu n'as pas à mémoriser lignes et espaces séparément. En montant ",
        strong('une marche à la fois'),
        ', on alterne ligne → espace → ligne → espace, et les noms défilent simplement dans l\'ordre ',
        strong('Do Ré Mi Fa Sol La Si'),
        '. Regarde cette gamme : chaque note est juste un cran au-dessus de la précédente.',
      ]),
      score({
        abc: 'X:1\nL:1/4\nK:C clef=treble\n"^Do"C "^Ré"D "^Mi"E "^Fa"F | "^Sol"G "^La"A "^Si"B "^Do"c |',
        caption: "La gamme de Do, de la ligne à l'espace, marche par marche.",
        tempo: 100,
      }),
      box('tip', [
        "Astuce de lecture : repère d'abord ",
        strong('une note-ancre'),
        ' que tu connais par cœur (le Sol de la 2ᵉ ligne, ou le Do entre les deux portées), puis compte les marches à partir d\'elle. Avec l\'entraînement, tu sauteras cette étape et la reconnaissance deviendra instantanée.',
      ]),

      // 6. Entraîneur
      h2("5. À toi — l'entraîneur de lecture"),
      p([
        "Voici l'outil le plus important de cette leçon. Une note apparaît, tu cliques son nom. Tu entends le son, tu vois la correction, et ta ",
        strong('série'),
        ' grimpe quand tu enchaînes les bonnes réponses. ',
        strong(
          'Fais-en des petites sessions de 2–3 minutes, plusieurs fois',
        ),
        " : c'est la répétition courte et fréquente qui grave la lecture dans ta mémoire automatique.",
      ]),
      h.div(
        [h.Class('my-6')],
        [
          h.submodel({
            slotId: 'note-trainer',
            model: model.trainer,
            view: NoteTrainer.view,
            toParentMessage: message => GotTrainerMessage({ message }),
          }),
        ],
      ),

      // 7. Mini-lecture
      h2('6. Mini-lecture'),
      p([
        'Avant de jouer le son, lis ces 8 notes à voix haute, de gauche à droite. Prends ton temps, utilise tes ancres. Puis clique ▶ pour vérifier ton déchiffrage :',
      ]),
      score({
        abc: 'X:1\nL:1/4\nK:C clef=treble\nE G c B | A F G c |',
        caption: 'Réponse : Mi · Sol · Do · Si · La · Fa · Sol · Do',
        tempo: 92,
      }),

      // 8. Suite
      h2('Et après ?'),
      p([
        'Quand la lecture en clé de sol commence à venir ',
        em('sans compter'),
        ", dis-le-moi et on enchaîne. Quelques directions possibles pour la suite (on choisira selon ton ressenti) : la ",
        strong('clé de fa'),
        ' (les notes graves, la main gauche du piano), la notion de ',
        strong('hauteur exacte'),
        ' (octaves, pourquoi Do=C revient), ou le grand morceau suivant : les ',
        strong('intervalles'),
        " — la distance entre deux notes, qui ouvre la porte aux gammes et à l'harmonie.",
      ]),
      box('tip', [
        'Dis-moi simplement où tu en es : « ça rentre », « les lignes oui mais les espaces non », « le son m\'aide / me perturbe »… Je calibre la leçon suivante là-dessus.',
      ]),

      // Sources (exigées par le skill teach)
      h.footer(
        [h.Class('mt-12 border-t border-slate-200 pt-6')],
        [
          h.p(
            [
              h.Class(
                'text-xs font-bold uppercase tracking-wide text-slate-500 mb-2',
              ),
            ],
            ['Sources'],
          ),
          h.ul(
            [h.Class('list-disc list-inside text-sm text-slate-600 space-y-1')],
            [
              h.li(
                [],
                [
                  h.a(
                    [
                      h.Href('https://www.musictheory.net/lessons'),
                      h.Class('text-sky-700 hover:underline'),
                    ],
                    ['musictheory.net — Lessons & Exercises'],
                  ),
                  ' — la portée, les clés, le nom des notes.',
                ],
              ),
              h.li(
                [],
                [
                  h.a(
                    [
                      h.Href(
                        'https://www.hoffmanacademy.com/blog/acquiring-fluency-music-becoming-great-sight-reader',
                      ),
                      h.Class('text-sky-700 hover:underline'),
                    ],
                    [
                      'Hoffman Academy — « Acquiring Fluency: Becoming a Great Sight-Reader »',
                    ],
                  ),
                  ' — pédagogie de la fluence et des sessions courtes.',
                ],
              ),
            ],
          ),
        ],
      ),
    ],
  )
})
