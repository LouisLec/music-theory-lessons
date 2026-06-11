import { Story } from 'foldkit'
import { describe, expect, test } from 'vitest'

import { NoteTrainer } from '.'

const [base] = NoteTrainer.init()

type NoteName = NoteTrainer.NoteName

const askingWith = (abc: string, name: NoteName) =>
  NoteTrainer.Model.make({
    pool: base.pool,
    clef: base.clef,
    round: NoteTrainer.Asking({ note: { abc, name } }),
    stats: { successes: 1, attempts: 1, streak: 1 },
  })

describe('NoteTrainer update', () => {
  test('a drawn note moves the round to Asking with no command', () => {
    Story.story(
      NoteTrainer.update,
      Story.with(base),
      Story.message(NoteTrainer.DrewNote({ note: { abc: 'E', name: 'Mi' } })),
      Story.Command.expectNone(),
      Story.model(model => {
        if (model.round._tag === 'Asking') {
          expect(model.round.note.name).toBe('Mi')
        } else {
          throw new Error('Expected Asking round')
        }
      }),
    )
  })

  test('a correct answer records the success, grows the streak, and plays the note', () => {
    Story.story(
      NoteTrainer.update,
      Story.with(askingWith('C', 'Do')),
      Story.message(NoteTrainer.ClickedName({ name: 'Do' })),
      Story.Command.expectHas(NoteTrainer.PlayNote),
      Story.model(model => {
        if (model.round._tag === 'Answered') {
          expect(model.round.outcome).toBe('Correct')
        } else {
          throw new Error('Expected Answered round')
        }
        expect(model.stats).toStrictEqual({
          successes: 2,
          attempts: 2,
          streak: 2,
        })
      }),
      Story.Command.resolve(
        NoteTrainer.PlayNote,
        NoteTrainer.CompletedPlayNote(),
      ),
    )
  })

  test('a wrong answer resets the streak but still counts the attempt', () => {
    Story.story(
      NoteTrainer.update,
      Story.with(askingWith('C', 'Do')),
      Story.message(NoteTrainer.ClickedName({ name: 'Sol' })),
      Story.model(model => {
        if (model.round._tag === 'Answered') {
          expect(model.round.outcome).toBe('Incorrect')
          expect(model.round.chosen).toBe('Sol')
        } else {
          throw new Error('Expected Answered round')
        }
        expect(model.stats).toStrictEqual({
          successes: 1,
          attempts: 2,
          streak: 0,
        })
      }),
      Story.Command.resolve(
        NoteTrainer.PlayNote,
        NoteTrainer.CompletedPlayNote(),
      ),
    )
  })

  test('clicking a name once already answered is inert', () => {
    const answered = NoteTrainer.Model.make({
      pool: base.pool,
      clef: base.clef,
      round: NoteTrainer.Answered({
        note: { abc: 'C', name: 'Do' },
        chosen: 'Do',
        outcome: 'Correct',
      }),
      stats: { successes: 1, attempts: 1, streak: 1 },
    })

    Story.story(
      NoteTrainer.update,
      Story.with(answered),
      Story.message(NoteTrainer.ClickedName({ name: 'Mi' })),
      Story.Command.expectNone(),
      Story.model(model => {
        expect(model.stats.attempts).toBe(1)
      }),
    )
  })

  test('next note returns to AwaitingNote and draws again', () => {
    Story.story(
      NoteTrainer.update,
      Story.with(askingWith('C', 'Do')),
      Story.message(NoteTrainer.ClickedNextNote()),
      Story.Command.expectHas(NoteTrainer.DrawNote),
      Story.model(model => {
        expect(model.round._tag).toBe('AwaitingNote')
      }),
      Story.Command.resolve(
        NoteTrainer.DrawNote,
        NoteTrainer.DrewNote({ note: { abc: 'G', name: 'Sol' } }),
      ),
      Story.model(model => {
        if (model.round._tag === 'Asking') {
          expect(model.round.note.name).toBe('Sol')
        } else {
          throw new Error('Expected Asking round')
        }
      }),
    )
  })

  test('replay re-plays the current note without changing the round', () => {
    Story.story(
      NoteTrainer.update,
      Story.with(askingWith('C', 'Do')),
      Story.message(NoteTrainer.ClickedReplay()),
      Story.Command.expectHas(NoteTrainer.PlayNote),
      Story.model(model => {
        expect(model.round._tag).toBe('Asking')
      }),
      Story.Command.resolve(
        NoteTrainer.PlayNote,
        NoteTrainer.CompletedPlayNote(),
      ),
    )
  })
})
