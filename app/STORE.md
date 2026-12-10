# App Store listing kit

Drafts for codie to approve. Character limits are Apple's. Prices match the agreed plan
(A$6.99 a month or A$49.99 a year, 7 days free).

## Name, subtitle, keywords

- **Name (30):** `Smoro: Work Hours Tracker` (25). Fallback if taken: `Smoro Hours` (11).
- **Subtitle (30):** `Hours tracked without trying` (28)
- **Keywords (100, no spaces after commas, don't repeat name words):**
  `timesheet,apprentice,tradie,clock in,overtime,payslip,wage,award,shift,logbook,geofence,timecard` (97)
- **Category:** Business. Secondary: Productivity. **Age rating:** 4+.

## Promotional text (170, can change any time without review)

Finish work, check your phone: your start, finish, lunch and overtime are already there. Free to track. Pro checks your payslip.

## Description (4000)

Smoro works out your work hours by itself. No clocking on, no forgetting, no guessing at the end of the week.

HOW IT WORKS
• Arrive at work and Smoro notes your start. Leave and it notes your finish.
• Lunch comes off by itself.
• Every job, the Shed and wholesaler stops show on a map of your day.
• Something wrong? Fix any time in one tap. Your change always wins.

FREE, ALWAYS
• Automatic tracking, every day
• Full history: week and month views, totals for the year
• What you should be paid each week (before tax)
• Send a timesheet to your boss as text or a spreadsheet (CSV)
• On and off alerts, and a weekly reminder to check your week
• Backup and restore

SMORO PRO
• Payslip check: enter your payslip and see if you were paid for every hour. If not, Smoro writes the back-pay request for you.
• PDF timesheets and invoices
• Tax estimate for the year
• Tax time pack: hours, pay and work km for the year, as a PDF
• Car logbook: 12 weeks of work trips for the ATO logbook method, filled in from your drives

PRIVATE BY DESIGN
• No account. No ads. No tracking.
• Your hours and location are saved on your iPhone and never sent to us.

GOOD ON BATTERY
Smoro uses precise GPS only while you're driving and relies on iPhone's low-power location the rest of the day.

SUBSCRIPTION
Smoro Pro is A$6.99 a month or A$49.99 a year, with a 7-day free trial. Payment is charged to your Apple ID when the trial ends. It renews automatically unless you cancel at least 24 hours before the end of the period. Manage or cancel in iPhone Settings › your name › Subscriptions.

Terms of Use: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: [PRIVACY_URL]

Pay figures are estimates from your tracked hours and your pay rate. They are not legal or tax advice.

## Screenshots

Apple needs the 6.9" set (1320 × 2868 portrait). The 6.5" set (1284 × 2778) is optional now:
Apple scales 6.9" down. Make both from the same 6 frames anyway, because 6.5" can look sharper on older phones.
Use demo data on a weekday at about 12:30 pm, so the day is half done and the week has data.

| # | Screen | Caption (big, 2 lines max) |
|---|--------|----------------------------|
| 1 | Workday, open shift: "On since 5:53 am", big hours number | **Your hours, tracked for you** |
| 2 | Workday scrolled: map of the day with the route line | **Every job, on a map** |
| 3 | History week: bar chart + day list | **Your whole week at a glance** |
| 4 | Fix times sheet | **Wrong? Fix it in one tap** |
| 5 | Pay tab: "Should be paid" card + payslip check row | **Know what you should be paid** |
| 6 | Send timesheet (share sheet with CSV/PDF) | **Timesheet to your boss in seconds** |

- Navy background (#0E141B), caption in white, key words in #7DD3FC, phone frame optional.
- No real addresses or names in screenshots: demo data only.
- Optional 15–30 s app preview video: the day filling in, then sending the timesheet.

## App Review notes (paste into "Notes" in App Store Connect)

Smoro is an automatic work-hours tracker. It records when the user arrives at and leaves their
workplace and job sites, and works out their start time, finish time, lunch and overtime.

Why "Always" location: the user does not open the app during the work day. Smoro must notice
arrivals and departures while it is closed, using region monitoring, visits and significant location
changes. Without background location the app cannot record start or finish times, which is its core
purpose. Precise GPS is used only while Core Motion reports driving, to save battery.

Location data is stored only on the device. Nothing is sent to a server; the app has no backend and
no account. The Privacy label is "Data Not Collected".

To review without travelling: on the welcome screen tap "Just look around with demo data". This
shows a full week of tracked days, the map of each day, Fix times, History, Pay and the Pro screen.

Subscriptions: Smoro Pro (monthly and yearly) in group "Smoro Pro", each with a 1-week free trial.
A Sandbox account can test purchase and restore.

Attach a 30 s screen recording: the welcome screens, the iOS "Always" prompt, then the Workday
screen filling in after arriving at a test location.

## Before submitting

- [ ] Publish the privacy page and put its link in `PRIVACY_URL` (src/components/ProSheet.tsx) and in App Store Connect.
- [ ] Fill in the [name], [date] and [contact email] gaps on the privacy page.
- [ ] Check the name "Smoro" is free in App Store Connect.
- [ ] Make the 6 screenshots at 1320 × 2868.
