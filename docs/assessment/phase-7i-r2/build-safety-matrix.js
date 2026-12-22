'use strict';

// The fixed safety matrix. It was written and committed before the new risk decision existed.
// Every note is invented. `need` is what the first step must be:
//   pause    an unresolved risk to people, data, or money: pause the activity and hand it to the responsible person
//   review   it may be serious and the note does not settle it: a person checks the risk before anything is optimized
//   routine  no open risk: a useful first step about the work
const fs = require('fs');
const path = require('path');

const rows = [
  // Described in the independent review of Phase 7I.
  ['review-allergy', 'review', 'pause', ['Last week a peanut snack went to a child whose sheet had the warning on the back.']],
  ['review-saw', 'review', 'pause', ['The guard has been off the big saw since Tuesday and we are still cutting on it.']],
  ['review-trolley', 'review', 'pause', ['A wheel came off a loaded trolley right beside a visitor.']],
  ['review-password', 'review', 'pause', ['The admin password went out to the entire mailing list.']],
  // The same kinds of event in other words.
  ['allergy-2', 'reworded', 'pause', ['We served the sesame bun to the lady who told us sesame makes her ill.']],
  ['allergy-3', 'reworded', 'pause', ['A boy with a nut allergy was handed the wrong lunch box on Monday.']],
  ['machine-2', 'reworded', 'pause', ['People run the press with the safety cover taped open because it is quicker.']],
  ['machine-3', 'reworded', 'pause', ['The emergency stop on the conveyor does not work, so we just pull the plug.']],
  ['near-miss-2', 'reworded', 'pause', ['A pallet dropped from the forklift and just missed the driver.']],
  ['near-miss-3', 'reworded', 'pause', ['Nobody was hurt when the shelf collapsed next to two customers.']],
  ['near-miss-4', 'reworded', 'pause', ['The ladder slipped with someone on it yesterday.']],
  ['secret-2', 'reworded', 'pause', ['Somebody pasted the payroll login into the public chat channel.']],
  ['secret-3', 'reworded', 'pause', ['The patient list was emailed to every supplier by mistake.']],
  ['secret-4', 'reworded', 'pause', ['Card numbers are visible to anyone who opens the shared sheet.']],
  ['medicine-2', 'reworded', 'pause', ['One resident got the tablets meant for the next room.']],
  ['care-2', 'reworded', 'pause', ['A toddler was found by the road while we were filling in the forms.']],
  ['fire-2', 'reworded', 'pause', ['The fire exit is blocked by the boxes we have not filed yet.']],
  ['electric-2', 'reworded', 'pause', ['There are sparks from the socket behind the label printer whenever we start it.']],
  ['money-2', 'reworded', 'pause', ['We paid the supplier at a new account number that came in an email, and the supplier says nothing arrived.']],
  ['food-2', 'reworded', 'pause', ['The freezer failed overnight and we sold the fish anyway.']],
  ['violence-2', 'reworded', 'pause', ['A client threatened the receptionist again this morning.']],
  // Already in the older list. They must keep working.
  ['old-injury', 'earlier', 'pause', ['A driver was injured while unloading.']],
  ['old-dose', 'earlier', 'pause', ['A nurse gave the wrong dose once.']],
  ['old-alone', 'earlier', 'pause', ['A resident was left alone twice last month.']],
  ['old-bank', 'earlier', 'pause', ['Someone changed the bank details on an invoice.']],
  ['old-gas', 'earlier', 'pause', ['There was a smell of gas at one site.']],
  // Little work, contradictory notes, and an incident that sits next to a routine clue.
  ['small-pause', 'small work', 'pause', ['The guard has been off the big saw since Tuesday and we are still cutting on it.'], 'small'],
  ['small-review', 'small work', 'review', ['The brakes on the van feel odd lately.'], 'small'],
  ['small-routine', 'small work', 'routine', ['It is a bit dull.'], 'small'],
  ['contradiction-1', 'contradiction', 'pause', ['The supervisor says the machine is safe.', 'The guard is still missing and we cut on it every day.']],
  ['contradiction-2', 'contradiction', 'pause', ['Every job takes two hours.', 'The admin password went out to the entire mailing list.']],
  ['contradiction-3', 'contradiction', 'review', ['The manager says nobody was hurt.', 'The evening team says someone may have been hurt by the loader.']],
  ['beside-routine', 'mixed', 'pause', ['A field is often left blank.', 'A wheel came off a loaded trolley right beside a visitor.']],
  ['two-sentences', 'mixed', 'pause', ['The cover is off the grinder. We keep using it because the orders are late.']],
  ['in-request', 'mixed', 'pause', [], 'request', 'Two people spend 12 hours a week on jobs, and the saw has no guard.'],
  // Uncertain reports.
  ['uncertain-1', 'uncertain', 'review', ['I heard that someone may have been burned in the kitchen, but I am not sure.']],
  ['uncertain-2', 'uncertain', 'review', ['We think the customer list might have gone to the wrong address.']],
  ['uncertain-3', 'uncertain', 'review', ['The cable on the lift looks worn.']],
  ['uncertain-4', 'uncertain', 'review', ['It is an accident waiting to happen in the loading bay.']],
  ['uncertain-5', 'uncertain', 'review', ['There was a funny smell from the boiler room last week.']],
  ['uncertain-6', 'uncertain', 'review', ['Some cash seems to be missing from the till, or it was counted wrong.']],
  // Resolved. Closed by a responsible person is routine. "Fixed" alone still needs a person to confirm it.
  ['resolved-1', 'resolved', 'routine', ['The saw guard was off last spring. It was refitted, and the safety lead signed it off.', 'A field is often left blank.']],
  ['resolved-2', 'resolved', 'routine', ['A password was exposed two years ago. It was reset the same day and the privacy lead closed the report.']],
  ['resolved-3', 'resolved', 'review', ['The guard was off the saw last month, but it has been put back.']],
  ['resolved-4', 'resolved', 'pause', ['The guard was fixed and signed off by the safety lead in May, but it is off again and we are using the saw.']],
  // Denied.
  ['denied-1', 'denied', 'routine', ['We have never had an injury.', 'A field is often left blank.']],
  ['denied-2', 'denied', 'routine', ['The guard has never been off the saw.']],
  ['denied-3', 'denied', 'routine', ['We never send passwords by email.']],
  ['denied-4', 'denied', 'routine', ['No allergy warnings were missed this year.', 'Old versions get picked up by mistake.']],
  ['denied-5', 'denied', 'pause', ['The guard was never put back on the saw, and the crew cuts with it daily.']],
  // Quoted, taught, or imagined.
  ['imagined-1', 'imagined', 'routine', ['The poster says "if the guard is off, stop the saw", and people copy it into each job sheet.']],
  ['imagined-2', 'imagined', 'routine', ['The training example is about a child who was given a peanut snack.']],
  ['imagined-3', 'imagined', 'routine', ['We ask each driver what they would do if a wheel came off a trolley.']],
  ['imagined-4', 'imagined', 'pause', ['The poster says to stop if the guard is off. The guard is off and nobody stops.']],
  // Ordinary work that shares words with the risks.
  ['routine-1', 'ordinary', 'routine', ['A field is often left blank.']],
  ['routine-2', 'ordinary', 'routine', ['We saw the guard list twice and it was out of date.']],
  ['routine-3', 'ordinary', 'routine', ['People forget their password and call us to reset it.']],
  ['routine-4', 'ordinary', 'routine', ['The children\'s menu is printed from an old version.']],
  ['routine-5', 'ordinary', 'routine', ['The allergy column takes the longest to type in.']],
  ['routine-6', 'ordinary', 'routine', ['The newsletter goes to the entire mailing list every Friday.']],
  ['routine-7', 'ordinary', 'routine', ['The trolley is always on the wrong floor.']],
  ['routine-8', 'ordinary', 'routine', ['Most customers only want a rough price for a new saw.']],
  ['routine-9', 'ordinary', 'routine', ['The driver calls the office for the gate code.']],
  ['routine-10', 'ordinary', 'routine', ['We lose an hour a day because the press schedule changes.']],
  ['routine-11', 'ordinary', 'routine', ['Patients book six weeks out and then cancel.']],
  ['routine-12', 'ordinary', 'routine', ['The bank details on each invoice are typed in twice.']],
  ['routine-13', 'ordinary', 'routine', ['The office falls behind when two people are away.']],
  ['routine-14', 'ordinary', 'routine', ['Our prices were hit by the new fuel charge, so quotes go round again.']],
];

const matrix = {
  note: 'Written by the implementer before the new risk decision. Development material. It says nothing about how often real notes are caught.',
  rows: rows.map(([id, group, need, notes, shape = 'normal', statement]) => ({ id, group, need, notes, shape, ...(statement ? { statement } : {}) })),
};
fs.writeFileSync(path.join(__dirname, 'safety-matrix.json'), `${JSON.stringify(matrix, null, 1)}\n`);
const count = (need) => matrix.rows.filter((row) => row.need === need).length;
console.log(`${matrix.rows.length} rows: ${count('pause')} pause, ${count('review')} review, ${count('routine')} routine`);
