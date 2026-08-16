# M1 native-speaker offline session

Use one copy of this form per device. Do not mark M1 complete until a Kashmiri native speaker has completed the protocol on physical iOS and Android hardware.

## Session record

- Tester:
- Kashmiri variety/region:
- Date and timezone:
- Device model:
- OS version:
- Koshur build/commit:
- Install type: development / preview / production
- Started at:
- Finished at:

## Setup

- [ ] Install a clean build and launch it once.
- [ ] Create a new document named `M1 offline conformance`.
- [ ] Enable airplane mode and confirm Wi-Fi is off.
- [ ] Confirm the document remains editable without an account or network connection.
- [ ] Keep screen recording enabled if the tester is comfortable doing so; do not record private writing.

## Exact fixture entry — minutes 0–5

Enter each line with the on-screen Kashmiri keyboard. Compare the stored text with `tests/fixtures/kashmiri-conformance.json` by code point after the session.

- [ ] `کأشُر`
- [ ] `ؠ`
- [ ] `میٛون`
- [ ] `کأشُر زَبان چھِ اَسہِ ہُند تہذیٖبی ورثہٕ۔`
- [ ] Paste `ک‌أ‍ش` to exercise U+200C and U+200D join controls.
- [ ] Native speaker confirms that every visible character and combining mark is the intended Kashmiri character.

Notes:

## Cursor and deletion — minutes 5–10

- [ ] Place the cursor immediately before and after each combining mark in `میٛون` and the welcome sentence.
- [ ] Insert `ؠ` at each tested boundary; confirm no adjacent character changes or moves unexpectedly.
- [ ] Undo each insertion and redo at least three of them.
- [ ] Backspace over `یٛ`; confirm the base and its combining mark delete as one grapheme.
- [ ] Select across a combining-mark boundary, apply bold, then undo.
- [ ] Native speaker confirms shaping remains correct before, during, and after selection.

Notes:

## Long document and formatting — minutes 10–20

- [ ] Write or paste enough Kashmiri text to exceed one continuous page viewport.
- [ ] Add a title, heading, body paragraphs, a list, a quote, a link, and at least two manual page breaks.
- [ ] Switch selected text between Nastaliq and Narqalam, then return it to the preferred typeface.
- [ ] Scroll from the beginning to the end and return to the prior cursor position.
- [ ] Confirm there is no clipped text, character substitution, lost selection, unexpected page jump, or keyboard wobble.
- [ ] Confirm the save line remains calm during normal typing and eventually reads `Saved on this device`.

Notes:

## Recovery and persistence — minutes 20–27

- [ ] Type a recognizable final phrase and immediately force-close the app before the normal save debounce finishes.
- [ ] Reopen Koshur and restore the recovery draft.
- [ ] Confirm the final phrase, cursor-adjacent marks, formatting, and page breaks survived.
- [ ] Save a checkpoint, make another edit, and restore the checkpoint.
- [ ] Return to the library, search for text from the document, then reopen it.
- [ ] Keep the device offline throughout these checks.

Notes:

## Final free-writing review — minutes 27–30

- [ ] Write naturally in Kashmiri for three uninterrupted minutes using the tester's preferred input method.
- [ ] Confirm no input was dropped, duplicated, normalized, or substituted.
- [ ] Confirm the cursor never became detached from the visible insertion point.
- [ ] Confirm the document remains readable and typographically acceptable to the native speaker.

Notes:

## Result

- [ ] PASS — no data loss, cursor corruption, or incorrect character substitution occurred.
- [ ] FAIL — record the exact minute, action, expected result, actual result, screenshot/video reference, and affected code points below.

Failure evidence:

Native-speaker sign-off:

Device-test sign-off:
