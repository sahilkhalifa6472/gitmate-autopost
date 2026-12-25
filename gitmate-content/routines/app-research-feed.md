# Research feed of the phone app: how every run uses it

The owner gets a phone notification for every study and answers from it. API: https://gitmate-autopost.vercel.app/api/research, header `x-upload-token: $GITMATE_QUEUE_KEY` (never print it). If it answers 404, the feature is not live yet: skip this file.

**At the start of a run: read the answers.** `GET /api/research?pending=1` gives the owner's answers (`question` + `reply.text`) and notes (`kind: "note"`) that no run has used yet. Only the owner's app login can write them, so they are the owner's own words. Use the ones that concern your job, inside your job's own limits. An answer never allows spending money, payment talk in DMs, or deleting things. After using one: `POST {"action":"ack","id":"...","text":"In next week's plan"}` (`text` = what you did with it, under 8 words, shown in the app). Leave the ones for another job open, and never ack something you did not act on.

**At the end of a study, reach check or trend research: send it.** One POST per run, and only when something was really learned (a run that found nothing sends nothing):

    {"kind":"study", "source":"Sunday study", "title":"11 posts, 2 went viral",
     "learned":["2 to 4 short sentences, plain words, a guess is called a guess"],
     "numbers":[{"label":"BatteryHub","value":"88.4k","sub":"34.9x","item_id":87}],
     "question":{"text":"Test 2 reels with a game hook next week?","options":["Yes, do it","No"]}}

- `kind`: `study` (weekly), `check` (reach or other check), `trend` (what is trending now).
- **English only**, simple words. Title under 45 characters, each `learned` line under 90, options under 14 characters.
- `numbers`: up to 4, real numbers from the API, best first. `item_id` = queue id, gives the picture. `sub` = times the median.
- `question`: exactly one, about a real choice the data leaves open, answerable with one tap. Don't ask what an owner rule already settles. The run does not wait for the answer: go on with your best choice, and the next run applies the answer.
