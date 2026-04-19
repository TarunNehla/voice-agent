Transcribe this audio with timestamps and speaker labels.

## Audio Format

Stereo OGG/Opus. Left channel is the **user**. Right channel is the **agent**.

## Output

Return a list of transcript segments. Each segment is one continuous stretch of speech by one speaker. A new segment starts when the other speaker begins talking.

For each segment:
- **speaker**: exactly "user" or "agent"
- **start**: seconds from audio start (one decimal place)
- **end**: seconds from audio start (one decimal place)
- **text**: exactly what was said, verbatim — do not clean up grammar, do not remove filler words, do not paraphrase

Also return:
- **audio_duration**: total length of the audio in seconds
- **session_id**: "{session_id}"

## Rules

- Transcribe exactly what was said. Preserve every "um", "uh", "like", false start, and repetition.
- Do not add punctuation that changes meaning. Basic punctuation (periods, commas, question marks) is fine.
- If speakers overlap, attribute the overlapping words to the speaker who started them.
