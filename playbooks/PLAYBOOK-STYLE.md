# Playbook Style Guide

The six playbooks are short on purpose. An officer reads one between classes and acts on it the same week. If you're contributing, match this or don't ship it.

They're written by the founding chapter's team, from what it actually did. Keep them that way.

## The model they all teach

- **Two tracks run at once.** The pulse: a speaker or a workshop, about an hour, at least every two weeks. The depth: at least one hands-on project a semester (an Innovation Lab, a Research Group or a hackathon), kicked off in week 5.
- **The first three weeks decide the year.** A quiet start is what kills one.
- **New chapters start with a hackathon or an Innovation Lab.** Clubs that already run 40 to 100 members skip the founding steps.
- **Every job names the dashboard feature that does it**, by the name it has in the dashboard today.

## Shape

```
# Title

One sentence: what this playbook gets you.

Optional background: two to four sentences, or a small table.

## Start here

1. Key one, on one line.
2. Key two, on one line.
3. Key three, on one line.

## A chapter

**One or two bold sentences that say the chapter's point.**

A numbered checklist or a short table.

**In the dashboard:** the feature that does this job, by its real name.
```

- **Exactly three Start here keys**, each a single line. The dashboard shows them as three cards.
- **Three chapters** (Getting Started has four). Each opens with a bold lead of one or two sentences, under 260 characters.
- **Checklists and short tables beat prose.** Numbered lists with a bold opener are best: the dashboard lists the bold openers as a preview.
- **Name the dashboard feature for each job.** Most chapters close with an "In the dashboard" line; Sponsorship gathers its into one table. Use the names on screen: Events → New Event, the QR tile, Invite/Import Members, the event's Sponsors section (Add a Sponsor, Organize This With ALL's Team), Sponsors → Companies, Compute → Find Compute, Funding → Money, the run sheet, Deliverables, Badges → New Certificate.
- **Length:** about 500 to 800 words. If it runs longer, cut the story, not the steps.

## Voice

- **First person plural** for the founding chapter's own experience ("we ran three"), plain instructions for everything else.
- **Roles, not names.** "The president", "a faculty member's endowed chair", "an alum in the company's engineering leadership". Never a third party's email, phone number, login, or a meeting's attendee list.
- **Real numbers only, scoped to where they're true.** A founding-chapter number says so. If you don't have the number, leave it out.
- **No em dashes.** No "proven", "seamless" or "powerful", and no "verified" as a claim about people or records (the dashboard's **Verified Chapter** is a name; use it). Never print a chapter count.
- **Don't confess for others.** Say what we'd do differently about our own work, never imply a partner or a sponsor mishandled anything.

## The request on Innovation Labs and Hackathons

On the website, the first `:::steps` block in chapter one of these two, with the **Show me** link right after it, becomes a film of the request with a button per step (`site/ts/playbook-request.ts`), then the event page's stages.

- **The film is the real dashboard.** A cursor makes every click in New Event on a demo chapter, through Send, like every other "Show me" clip. Never a drawn copy of a screen.
- **Keep that `:::steps` block and its link first in the chapter.** Everywhere else, the dashboard included, they read as a numbered list and a link, so they have to stand on their own.
- **When New Event changes, film it again** and put the new step times in `playbook-request.ts`. The stages' words there are the dashboard's too.
- **Company names stay true.** The header's rows are Lab sponsors, the partners hackathons built for (not sponsors), and places members were hired. A company nobody has worked with only appears in the film as a chapter's wish, under Any Sponsors in Mind?
- **The page is one story, told in order** (`site/ts/playbook-story.ts`): the founding chapter walks a new one from the idea to the prizes. A question chapters bring to calls becomes a scene at the moment they'd hit it, a line or two and a drawing, never a list to click through. Every fact in a scene has to be in the playbook too.
- **Scrolling plays it.** Timelines, bars and numbers draw once as they come into view, and the scenes follow the scroll. Chapter photos play real footage of that kind of event. All of it stands finished and still for reduced motion.
- **The long sections sit in one fold, All of It, in Writing.** Which ones, and the stories moved to the end, are listed by heading in `playbook-request.ts`.

## What stays with ALL's team

These files and this repository are public. A playbook says what a chapter gets, what it does, and when to send ALL's team a request. It leaves out how ALL's team lands a company, what it charges, what the agreements say, and how a problem is scoped and scored with a sponsor.

## What the dashboard depends on

The dashboard's Getting Started reader parses these files live from all-ai-network.org. Its pictures are keyed to chapter headings and stand on phrases the files say. Changing either breaks the reader.

- **Keep every `##` heading.** Getting Started: Start here, Quick guide, Week 1, First semester, Year two (with its three "How we did it at MAIC" and three "The repeatable version" `###` headings). Speaker Series: Find a speaker, Run the event, Build the series. Innovation Labs: Pitch a sponsor, Run the lab, Showcase and handoff. Hackathons: Plan it, Run it, Wrap it. Research Groups: Form the group, Run experiments, Publish. Sponsorship: How we did it at MAIC (with "Where sponsors actually come from"), The repeatable version (with "The sequence" and "The first real meeting"), What we'd do differently. Innovation Labs and Sponsorship also need background text before Start here.
- **Keep the week-by-week table in Getting Started word for word.** The dashboard's semester map is drawn from it.
- **Before you push**, run the dashboard's own check against your copy. From a network-api checkout, with each file copied to `<dir>/<slug>.md`: `PLAYBOOK_DIR=<dir> node scripts/test-learn.cjs`. It names any phrase a picture still needs.
- **What stops a publish, and what doesn't.** `npm run validate` runs before every publish. It stops it only for real breakage: a heading the dashboard needs is gone, a chapter link in the header points at nothing, or a playbook prints an email address, a phone number or a code-like number. Style (the rules above), the stored reading time and wording the dashboard's pictures mention print as warnings, and the site still publishes. Fix the warnings when you can.
- **Update `site/ts/playbook-metadata.ts`** when a key, a heading or the length changes. `npm run validate` checks that the keys, anchors and reading times still match, that the week table is unchanged, and that every phrase the dashboard's pictures stand on is still there (a copy of the dashboard's list, in `scripts/validate-playbooks.ts`).

## Linking

Cross-links between playbooks are absolute, `https://all-ai-network.org/playbook.html?path=playbooks/<slug>/index.md`, so they also work inside the dashboard. Links within a playbook use the heading's anchor, like `#quick-guide`.
