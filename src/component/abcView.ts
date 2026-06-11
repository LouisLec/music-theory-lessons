import abcjs from 'abcjs'
import type { CursorControl, SynthObjectController } from 'abcjs'
import { Array, Effect, Function, Option, Schema as S } from 'effect'
import { Mount } from 'foldkit'
import { type Html, html } from 'foldkit/html'
import { m } from 'foldkit/message'

// CONSTANT

const DEFAULT_TEMPO = 90
const DEFAULT_SCALE = 1.1
const CURSOR_CLASS = 'abcjs-cursor-on'
const CURSOR_COLOR = '#6ea8fe'
const TEMPO_HEADER = /^Q:/m
const TUNE_NUMBER_HEADER = /(^X:.*\n)/m

// ABC HELPERS

/** abcjs only plays at the tempo written in the tune. Inject a `Q:` header
 *  when the caller's ABC omits one, leaving an explicit tempo untouched. */
const withTempo = (abc: string, tempo: number): string => {
  if (TEMPO_HEADER.test(abc)) {
    return abc
  }
  return abc.replace(TUNE_NUMBER_HEADER, `$1Q:1/4=${tempo}\n`)
}

/** Bridges abcjs's imperative playback cursor to the rendered SVG: highlights
 *  the notes currently sounding and clears the previous highlight each tick.
 *  Tracks no mutable state of its own. It re-reads the live SVG every tick. */
const makeCursorControl = (root: Element): CursorControl => {
  const clearCursor = () =>
    Array.forEach(
      Array.fromIterable(root.querySelectorAll(`.${CURSOR_CLASS}`)),
      node => {
        node.classList.remove(CURSOR_CLASS)
        node.removeAttribute('fill')
      },
    )

  return {
    onStart: Function.constVoid,
    onFinished: clearCursor,
    onEvent: event => {
      clearCursor()
      Array.forEach(event.elements ?? [], group =>
        Array.forEach(group, node => {
          node.classList.add(CURSOR_CLASS)
          node.setAttribute('fill', CURSOR_COLOR)
        }),
      )
    },
  }
}

// MOUNT

const RenderedAbcScore = m('RenderedAbcScore')
const FailedRenderAbcScore = m('FailedRenderAbcScore', { reason: S.String })

/** Engraves the ABC into the host element and, when audio is enabled and the
 *  browser supports it, loads abcjs's own play / progress / restart widget with
 *  a moving cursor. The audio widget creates and resumes its AudioContext only
 *  when its play button is pressed, so the user-gesture requirement is met
 *  without touching audio at mount. */
const RenderAbcScore = Mount.define(
  'RenderAbcScore',
  {
    abc: S.String,
    isAudioEnabled: S.Boolean,
    tempo: S.Number,
    scale: S.Number,
  },
  RenderedAbcScore,
  FailedRenderAbcScore,
)(
  ({ abc, isAudioEnabled, tempo, scale }) =>
    element =>
      Effect.gen(function* () {
        yield* Effect.acquireRelease(
          Effect.try({
            catch: error => error,
            try: () => {
              const renderTarget = document.createElement('div')
              renderTarget.className = 'abc-render'
              element.replaceChildren(renderTarget)

              const visualObjs = abcjs.renderAbc(
                renderTarget,
                withTempo(abc, tempo),
                {
                  add_classes: true,
                  responsive: 'resize',
                  scale,
                  paddingtop: 6,
                  paddingbottom: 6,
                },
              )

              const maybeController: Option.Option<SynthObjectController> =
                isAudioEnabled && abcjs.synth.supportsAudio()
                  ? Option.map(Array.head(visualObjs), visualObj => {
                      const audioTarget = document.createElement('div')
                      audioTarget.className = 'abc-audio'
                      element.appendChild(audioTarget)

                      const controller = new abcjs.synth.SynthController()
                      controller.load(
                        audioTarget,
                        makeCursorControl(renderTarget),
                        {
                          displayPlay: true,
                          displayProgress: true,
                          displayRestart: true,
                          displayLoop: true,
                        },
                      )
                      controller
                        .setTune(visualObj, false, { chordsOff: false })
                        .catch(Function.constVoid)

                      return controller
                    })
                  : Option.none()

              if (isAudioEnabled && !abcjs.synth.supportsAudio()) {
                const audioTarget = document.createElement('div')
                audioTarget.className = 'abc-audio'
                audioTarget.textContent =
                  '🔇 Audio non supporté par ce navigateur.'
                element.appendChild(audioTarget)
              }

              return { element, maybeController }
            },
          }),
          ({ element: host, maybeController }) =>
            Effect.sync(() => {
              Option.match(maybeController, {
                onNone: Function.constVoid,
                onSome: controller => controller.pause(),
              })
              host.replaceChildren()
            }),
        )

        return RenderedAbcScore()
      }).pipe(
        Effect.catch(error =>
          Effect.succeed(
            FailedRenderAbcScore({
              reason: error instanceof Error ? error.message : String(error),
            }),
          ),
        ),
      ),
)

// VIEW

/** Everything a caller needs to drop a score into a view. The two message
 *  factories let the component report its render lifecycle into the caller's
 *  own Message space (via `Mount.mapMessage`), so the same `AbcView` plugs into
 *  any page without that page importing the component's internal Messages. */
export type AbcScoreConfig<Message> = Readonly<{
  abc: string
  maybeCaption?: Option.Option<string>
  isAudioEnabled?: boolean
  tempo?: number
  scale?: number
  onRendered: () => Message
  onFailedRender: (reason: string) => Message
}>

/** Renders an ABC tune as engraved SVG, optionally with abcjs's audio widget
 *  and playback cursor. The score is keyed by its content and options so a
 *  change remounts cleanly, since Mount args are captured once at mount. The
 *  host element is left empty in the virtual DOM. abcjs owns its subtree. */
export const view = <Message>(config: AbcScoreConfig<Message>): Html => {
  const h = html<Message>()

  const tempo = config.tempo ?? DEFAULT_TEMPO
  const scale = config.scale ?? DEFAULT_SCALE
  const isAudioEnabled = config.isAudioEnabled ?? true
  const maybeCaption = config.maybeCaption ?? Option.none()
  const scoreKey = `${config.abc}|${isAudioEnabled}|${tempo}|${scale}`

  const action = Mount.mapMessage(
    RenderAbcScore({ abc: config.abc, isAudioEnabled, tempo, scale }),
    (internal): Message =>
      internal._tag === 'FailedRenderAbcScore'
        ? config.onFailedRender(internal.reason)
        : config.onRendered(),
  )

  return h.div(
    [h.Class('abc-score-card')],
    [
      h.keyed('div')(
        scoreKey,
        [
          h.Class('abc-score w-full'),
          h.AriaLabel('Partition musicale'),
          h.OnMount(action),
        ],
        [],
      ),
      Option.match(maybeCaption, {
        onNone: () => h.empty,
        onSome: caption =>
          h.div(
            [h.Class('abc-caption text-sm text-gray-600 mt-1 text-center')],
            [caption],
          ),
      }),
    ],
  )
}
