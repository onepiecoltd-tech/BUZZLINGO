# Listening practice and returning learner home

The home screen uses actual local/cloud learning state (a saved lesson,
attempts, lesson/card progress, or historical active days) to hide the
introductory hero. The daily plan becomes the first action: resume > due
review > next lesson > mixed practice. A profile alone does not count as
prior learning. Bắp and Blu remain beside the daily plan. Resetting progress
restores the introduction. Focus moves to the visible resume action when
the introductory hero disappears. No database migration is needed.

## Listening and shadowing

- Six authored contrasts: j/q, zh/ch, x/sh, -n/-ng, u/ü, tone 2/3.
- Each round contains three samples of each answer, shuffled independently.
- Both demonstrations must finish before starting the first round. Each quiz
  requires completed playback before an answer can be selected.
- Failed/cancelled playback never unlocks answers. Skips give no XP. Results
  use the existing attempt history; drills do not create HSK SRS cards or
  assert mastery of pronunciation.
- Three life situations use manually authored phrase boundaries: breakfast,
  directions, introductions. Echo practice must cover every phrase before
  full-sentence shadowing and local recording/self-assessment.
- Normal playback is 1x; slow is 0.7x. Recorded playback preserves pitch where
  supported. Device speech uses its rate setting; exact timing varies.
- Leaving/changing a step cancels playback and ignores stale completions.
- The foundations appear before supplementary drills; jump buttons go directly
  to foundations, contrast practice, or shadowing.

## Sources and limitations

Phonetic descriptions checked against Wenlin Institute's pronunciation guide:
https://guide.wenlininstitute.org/wenlin4.3/Pronunciation

The xi/shi pair contrasts whole syllables: vowels also differ. It is not
labelled a minimal pair differing only in its consonant. Tone 3 descriptions
refer to isolated words, not every connected-speech realization. New Vietnamese
teaching content and phrase boundaries await teacher review. No automated
tone/pronunciation score is introduced.

Two human recordings from the Shtooka Project (Wei Gao, Vion Nicolas;
speaker described as from Beijing in source metadata):

| Sample | Source | License |
| --- | --- | --- |
| 鸡 jī | https://commons.wikimedia.org/wiki/File:Zh-j%C4%AB.ogg | CC BY 2.0 France |
| 七 qī | https://commons.wikimedia.org/wiki/File:Zh-q%C4%AB.ogg | CC BY 2.0 France |

License: https://creativecommons.org/licenses/by/2.0/fr/

Files stream unchanged from Wikimedia only on user playback. Slow mode changes
runtime playback rate. Author/source/license links are in the exercise.
Recording failures fall back to device speech; the displayed source changes.
Other contrasts and all three sentences currently use device synthesis and
are not advertised as human recordings. The recording samples played through
to completion during desktop browser QA. Availability still depends on
connectivity, codec support and installed Mandarin voices.

No paid API, subscription or background recording. The existing record button
requests microphone access only when pressed.

## Validation (2026-12-01)

Before the workspace disconnected, 40 focused Node tests passed (methods,
plan, journey). Desktop browser QA verified returning home, resuming the
existing lesson at question 4, the sound library, completion-gated j/q
demonstrations, slow playback, answer feedback, and opening sentence shadowing.
Full npm test was started but its final result could not be retrieved.

The edits were recovered against the same GitHub parent after execution
access became unavailable. Syntax was rechecked and 25 methods tests were
rerun in an isolated JavaScript harness using DOM/media doubles and a Blob
stand-in. The unchanged URL-validator test was omitted in that harness because
its host lacks the URL constructor; it passed in the earlier Node run.
Home priority/returning-state checks and HTML ID uniqueness also passed.

Final focus handling, foundation-first ordering and jump controls were reviewed
and syntax-checked after browser access ended. The legacy browser scripts were
updated to use the visible home CTA but were not rerun. Mobile layout and
real-device recording remain unverified in this iteration.
