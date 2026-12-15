# Proposal: one page for the school day

[بالعربية](PROPOSAL.ar.md)

![](docs/hero.png)

## The problem

In many schools the timetable is a printed sheet, cover lessons are arranged by phone each morning, and activity records live in one person's spreadsheet.

- A teacher learns about a cover lesson late, or not at all.
- The principal checks several sheets to find who is free in the third period.
- The activity coordinator rebuilds the same numbers for every report.

## The idea

One link that each person opens on their phone. They type a code once and see only what concerns them.

1. **Cover in under a minute.** The principal taps the absent teacher's lesson. The portal lists who is free, reserves first, then whoever has the fewest lessons that day. One more tap sends the notification or a ready WhatsApp message.
2. **Activities recorded once.** The coordinator enters an activity with its photos. The public page, the printed report, the totals and the Excel register all use that one entry.
3. **The plan follows the calendar.** Planned activity lessons count as done when their date passes. The coordinator marks only the exceptions.

## What exists today

Everything above works and is in this repository with sample data. It also has backups with restore, two schools sharing one building, and optional help with writing reports.

## What it costs

The site and database fit in free hosting plans for one school. Report writing uses a paid AI service, is limited to 50 requests a day, and can stay off.

## How to try it in a school

| Stage | Time | Done when |
| --- | --- | --- |
| Enter the timetable and names | 1 week | Every teacher confirms their own page |
| Cover lessons with the principal only | 2 weeks | No cover is arranged on paper |
| All teachers | 2 weeks | Most duties are seen before the period starts |
| Activities and reports | 1 month | One report is produced fully from the portal |

Decide at the end of the second stage. If the principal still goes back to paper, stop and fix that first.

## Ideas for later

Ordered by how much they would help compared with the work involved.

1. **Timetable import.** Read the timetable from Excel instead of editing a data file. This is the biggest obstacle for a new school.
2. **Fair cover report.** Show how many cover lessons each teacher took this term, and use it when suggesting names.
3. **"I have seen it" button.** The principal knows at once who has not read their duty.
4. **Absence request.** The teacher reports an absence from their phone and the principal approves it.
5. **Setup page.** Enter the school name, logo and staff in the browser, with no files to edit.
6. **Year rollover.** Archive the finished year and start the next one with the same staff.
7. **Many schools on one installation.** Worth doing only after several schools use it separately.

## Risks

- **Privacy.** Staff names and timetables stay behind the login. Photos of pupils need consent before publishing.
- **One person knows how it works.** Two people should hold the hosting accounts and the coordinator's code.
- **Free plans can pause.** See the limits in the README.
