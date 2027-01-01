"""Grade 4 Measurement of Time & Calendar (gr4_time): new questions, IPM style.

Calendar questions (the day of the week for a later date, the same date in later years, how
often a weekday comes in a month, the date so many days on), clock questions (arrival times,
durations across noon or midnight, fast and slow clocks, bells that ring together, the 24-hour
clock) and changing units of time. Answers come from Python's datetime or whole-minute
arithmetic; each is worked out a second way by counting (odd days, minutes since midnight) and
the two must agree. No Living Maths board shows time yet, so these lessons play as ordinary
"Explain it to me" lessons; the lines are written as plain sums in days or minutes.
"""
import datetime as dt

from lib import MARK, Q, W, beat, choose, need, pick

NAMES = ["Riya", "Arjun", "Meera", "Kabir", "Isha", "Dev", "Anaya", "Rohan", "Sara", "Vihaan", "Tara", "Aarav"]
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]


def mlen(y, m):
    """Days in a month, by the rhyme (not by datetime): the second way."""
    if m == 2:
        return 29 if (y % 4 == 0 and (y % 100 != 0 or y % 400 == 0)) else 28
    return 30 if m in (4, 6, 9, 11) else 31


def dstr(d):
    return "%d %s %d" % (d.day, MONTHS[d.month - 1], d.year)


def clock(mins):
    """Minutes since midnight as '6:20 am'."""
    mins %= 1440
    h, m = divmod(mins, 60)
    ap = "am" if h < 12 else "pm"
    h12 = h % 12 or 12
    return "%d:%02d %s" % (h12, m, ap)


def said_clock(mins):
    mins %= 1440
    h, m = divmod(mins, 60)
    ap = "a m" if h < 12 else "p m"
    h12 = h % 12 or 12
    return ("%d %s" % (h12, ap)) if m == 0 else ("%d %02d %s" % (h12, m, ap))


def hm(mins):
    h, m = divmod(mins, 60)
    parts = []
    if h:
        parts.append("%d hour%s" % (h, "" if h == 1 else "s"))
    if m or not h:
        parts.append("%d minute%s" % (m, "" if m == 1 else "s"))
    return " ".join(parts)


def plural_hms(h, m, s):
    return "%d hour%s %d minute%s %d second%s" % (h, "" if h == 1 else "s", m, "" if m == 1 else "s", s, "" if s == 1 else "s")


def shift(day, k):
    return DAYS[(DAYS.index(day) + k) % 7]


# ── T1: the day of the week for a later date in the same year ────────────────

def t1(rng, level, i):
    y = rng.choice([2024, 2025, 2026, 2027, 2028])
    m1 = rng.randint(1, 10)
    d1 = rng.randint(1, mlen(y, m1))
    gap_months = 1 if level == "Medium" else rng.randint(2, 3)
    m2 = m1 + gap_months
    need(m2 <= 12)
    d2 = rng.randint(1, mlen(y, m2))
    a, b = dt.date(y, m1, d1), dt.date(y, m2, d2)
    n = (b - a).days
    wd1, wd2 = DAYS[a.weekday()], DAYS[b.weekday()]
    # Second way: count with month lengths from the rhyme.
    left = mlen(y, m1) - d1
    mid = sum(mlen(y, m) for m in range(m1 + 1, m2))
    count = left + mid + d2
    assert count == n and shift(wd1, n) == wd2
    q = "%s was a %s. What day of the week was %s?" % (dstr(a), wd1, dstr(b)) if y <= 2026 else \
        "%s is a %s. What day of the week will %s be?" % (dstr(a), wd1, dstr(b))
    r = n % 7
    wrong = [
        (shift(wd1, (n + 1) % 7), "That counts one day too many. From the %d to the %d of the same month is %d days, not %d." % (d1, d1 + 1 if d1 < 28 else d1, 1, 2)),
        (shift(wd1, (n - 1) % 7), "That counts one day too few. Check the days left in %s: %d − %d = %d." % (MONTHS[m1 - 1], mlen(y, m1), d1, left)),
        (shift(wd1, (n + (1 if mlen(y, m1) == 31 else -1)) % 7), "Check how many days %s has: %d." % (MONTHS[m1 - 1], mlen(y, m1))),
        (shift(wd1, (7 - r) % 7), "That goes backwards. Move forwards by the left-over days."),
    ]
    wrong[0] = (wrong[0][0], "That counts one day too many. Count the days after %s, not including it." % dstr(a))
    hints = ["Count the days from %s to %s." % (dstr(a), dstr(b)),
             "Every 7 days the weekday comes round again. Only the days left over after sevens matter.",
             "A similar one: 3 March is a Monday; 3 April is 31 days later: 31 = 4 × 7 + 3, so Thursday."]
    steps = ["Days left in %s after the %d: %d − %d = %d." % (MONTHS[m1 - 1], d1, mlen(y, m1), d1, left),
             ("Full months between: %d days. Then %d days of %s." % (mid, d2, MONTHS[m2 - 1])) if mid else ("Then %d days of %s." % (d2, MONTHS[m2 - 1])),
             "Total %d days = %d × 7 + %d, so move %d day%s on from %s: %s." % (n, n // 7, r, r, "" if r == 1 else "s", wd1, wd2)]
    beats = [
        beat("We know %s was a %s. We want the day for %s." % (dstr(a), wd1, dstr(b)),
             W("g", "%s: %s.  %s: ?" % (dstr(a), wd1, dstr(b)), tone="given", label=True)),
        beat("First count the days. %s has %d days, so after the %d there are %d days left in it." % (MONTHS[m1 - 1], mlen(y, m1), d1, left),
             W("s1", "%d − %d = %d" % (mlen(y, m1), d1, left))),
    ]
    if mid:
        ms = [m for m in range(m1 + 1, m2)]
        beats.append(beat("Then the whole of %s: %d days." % (" and ".join(MONTHS[m - 1] for m in ms), mid),
                          W("s2", " + ".join(str(mlen(y, m)) for m in ms) + " = %d" % mid) if len(ms) > 1 else W("s2", "%s: %d days" % (MONTHS[ms[0] - 1], mid), label=True)))
    beats += [
        beat("And %d days of %s. Altogether that is %d days." % (d2, MONTHS[m2 - 1], n),
             W("s3", "%s = %d" % (" + ".join(str(x) for x in ([left, mid, d2] if mid else [left, d2])), n))),
        beat("Every 7 days brings us back to %s. So what matters?" % wd1,
             ask=choose("the days left after sevens", ["the number of months", "all %d days one by one" % n],
                        "After each 7 days it is %s again. Only the left-over days move the weekday on." % wd1)),
        beat("%d is %d sevens and %d more." % (n, n // 7, r), W("s4", "%d = %d × 7 + %d" % (n, n // 7, r))),
        beat("So we move %d day%s on from %s. That gives %s." % (r, "" if r == 1 else "s", wd1, wd2),
             W("ans", "%s: %s" % (dstr(b), wd2), tone="answer", label=True), MARK("ans", wd2)),
        beat("For weekday questions: count the days, throw away the sevens, and move on by what is left."),
    ]
    return Q("weekday-later-date", level, q, (wd2, "Yes! It is %d days later, %d sevens and %d more, so %s." % (n, n // 7, r, wd2)),
             wrong, hints, steps, beats)


# ── T2: the same date in a later year ────────────────────────────────────────

def leap(y):
    return y % 4 == 0 and (y % 100 != 0 or y % 400 == 0)


def t2(rng, level, i):
    y1 = rng.randint(2015, 2026)
    k = rng.randint(1, 2) if level == "Medium" else rng.randint(3, 6)
    m = rng.choice([1, 3, 5, 6, 8, 10, 11, 12, 2])
    d = rng.randint(1, 28)
    a, b = dt.date(y1, m, d), dt.date(y1 + k, m, d)
    wd1, wd2 = DAYS[a.weekday()], DAYS[b.weekday()]
    # Second way: odd days: 1 for a plain year, 2 when a 29 February falls in between.
    feb29s = [yy for yy in range(y1, y1 + k + 1) if leap(yy) and a < dt.date(yy, 2, 29) <= b]
    odd = k + len(feb29s)
    assert shift(wd1, odd) == wd2 and (b - a).days == 365 * k + len(feb29s)
    q = "%s was a %s. On what day of the week does %s fall?" % (dstr(a), wd1, dstr(b))
    wrong = [
        (shift(wd1, k), "That forgets the leap day. 29 February %s falls in between, and it adds one more day." % (" and ".join(str(x) for x in feb29s))) if feb29s else
        (shift(wd1, k + 1), "No 29 February falls between these dates, so each year moves the day on by just 1."),
        (shift(wd1, odd + 1), "That adds one day too many. Count the leap days carefully: only a 29 February between the two dates counts."),
        (wd1, "A year is 365 days, which is 52 weeks and 1 day. So the weekday moves on."),
        (shift(wd1, -odd), "That goes backwards. A later year moves the weekday forwards."),
    ]
    hints = ["365 days is 52 weeks and 1 day. So each ordinary year moves the weekday on by 1.",
             "A 29 February between the two dates adds one more day.",
             "A similar one: 10 May 2021 was a Monday; 10 May 2022 was a Tuesday."]
    steps = ["Each year moves the weekday on by 1 (365 = 52 × 7 + 1): %d years give %d." % (k, k),
             ("Leap days in between: %s, so %d more." % (", ".join("29 February %d" % x for x in feb29s), len(feb29s))) if feb29s else "No 29 February falls in between.",
             "Move on %d days from %s: %s." % (odd, wd1, wd2)]
    beats = [
        beat("%s was a %s. We want the same date %d year%s later." % (dstr(a), wd1, k, "" if k == 1 else "s"),
             W("g", "%s: %s.  %s: ?" % (dstr(a), wd1, dstr(b)), tone="given", label=True)),
        beat("An ordinary year has 365 days. How many weeks is that?", W("s0", "52 × 7 = 364"), W("s1", "365 = 52 × 7 + 1"),
             ask=choose("52 weeks and 1 day", ["52 weeks exactly", "50 weeks and 15 days"], "52 sevens are 364, and 1 day is left over.")),
        beat("So each ordinary year moves the weekday on by 1 day. %d year%s move it on by %d." % (k, "" if k == 1 else "s", k),
             W("s2", "%d × 1 = %d" % (k, k))),
        beat(("Now the leap days. A 29 February falls in between: %s. Each one adds 1 more day." % ", ".join(str(x) for x in feb29s)) if feb29s else
             "Now the leap days. No 29 February falls between these two dates, so nothing more is added.",
             W("s3l", ("29 February in between: %s" % ", ".join(str(x) for x in feb29s)) if feb29s else "29 February in between: none", label=True),
             *([W("s3", "%d + %d = %d" % (k, len(feb29s), odd))] if feb29s else [])),
        beat("So we move %d day%s on from %s. That gives %s." % (odd, "" if odd == 1 else "s", wd1, wd2),
             W("ans", "%s: %s" % (dstr(b), wd2), tone="answer", label=True), MARK("ans", wd2)),
        beat("Check the leap years: a year is a leap year when it divides exactly by 4. Only a 29 February between the two dates counts."),
        beat("Same date, later year: 1 day on for each year, and 1 more for each 29 February in between."),
    ]
    return Q("same-date-later-year", level, q, (wd2, "Yes! %d year%s and %d leap day%s move it on %d days: %s." % (
        k, "" if k == 1 else "s", len(feb29s), "" if len(feb29s) == 1 else "s", odd, wd2)), wrong, hints, steps, beats)


# ── T3: how many times a weekday comes in a month ────────────────────────────

def t3(rng, level, i):
    n = rng.choice([28, 30, 31]) if level == "Easy" else rng.choice([29, 30, 31])
    start = DAYS[rng.randrange(7)]
    target = DAYS[rng.randrange(7)]
    off = (DAYS.index(target) - DAYS.index(start)) % 7
    first = 1 + off
    count = len(range(first, n + 1, 7))
    # Second way: list the weekday of every date.
    assert sum(1 for d in range(1, n + 1) if shift(start, d - 1) == target) == count
    extra = n - 28
    q = "A month has %d days, and its 1st day is a %s. How many %ss are there in this month?" % (n, start, target)
    wrong = [(str(c), "Count the dates: the first %s is the %s, then add 7 each time up to %d." % (target, "%d" % first, n)) for c in (4, 5, 6, 3) if c != count]
    hints = ["Find the date of the first %s." % target, "Keep adding 7 until you pass %d." % n,
             "A similar one: a 30-day month starting on Monday has 5 Mondays and 5 Tuesdays."]
    dates = list(range(first, n + 1, 7))
    steps = ["The 1st is a %s, so the first %s is the %d." % (start, target, first),
             "%ss fall on %s." % (target, ", ".join(str(x) for x in dates)),
             "That is %d %ss." % (count, target)]
    beats = [
        beat("The month has %d days and starts on a %s. How many %ss?" % (n, start, target),
             W("g", "%d days. 1st: %s. %ss = ?" % (n, start, target), tone="given", label=True)),
        beat("First find the date of the first %s." % target, W("s1", "first %s: the %d" % (target, first), label=True)),
        beat("What do we add to get to the next %s?" % target,
             ask=choose("7", ["5", "10"], "A week has 7 days, so the same weekday comes every 7 days.")),
        beat("Keep adding 7: %s. The next would be past %d." % (", ".join(str(x) for x in dates), n),
             W("s2", "%ss: %s" % (target, ", ".join(str(x) for x in dates)), label=True),
             W("s3", "%d + 7 = %d" % (dates[-1], dates[-1] + 7))),
        beat("Count them: %d %ss." % (count, target), W("ans", "%d %ss" % (count, target), tone="answer", label=True), MARK("ans", str(count))),
        beat("A quick check: 28 days make exactly 4 weeks. The %d extra day%s %s." % (
            extra, "" if extra == 1 else "s", "are the first days of the week in the month, and those days come 5 times" if extra else "mean every day comes exactly 4 times"),
             W("c", "28 = 4 × 7")),
        beat("Find the first one, then add 7 until you run out of month."),
    ]
    return Q("weekday-count-in-month", level, q, (str(count), "Yes! %ss fall on %s." % (target, ", ".join(str(x) for x in dates))),
             wrong, hints, steps, beats)


# ── T4: arrival time after a journey ─────────────────────────────────────────

def t4(rng, level, i):
    start = rng.randint(5 * 12, 23 * 12) * 5
    dur = rng.randint(2 * 12, 11 * 12) * 5 + (rng.randint(1, 11) * 5 if level == "Hard" else 0)
    need(start % 60 != 0)
    end = start + dur
    need((start // 60) % 12 != 0 and (end // 60) % 12 != 0)
    if level != "Easy":
        need(end >= 12 * 60 and start < 12 * 60 or end >= 1440 or (start < 720 <= end))
    name = NAMES[i % len(NAMES)]
    what = pick(("t4", i), ["A train", "A night bus", "A flight", "A ferry"])
    # Second way: hours and minutes separately, carrying 60 minutes to an hour.
    sh, sm = divmod(start, 60)
    dh, dm = divmod(dur, 60)
    mm = sm + dm
    hh = sh + dh + mm // 60
    mm %= 60
    assert (hh * 60 + mm) % 1440 == end % 1440
    q = "%s leaves at %s. The journey takes %s. At what time does it arrive?" % (what, clock(start), hm(dur))
    ans = clock(end)
    flip = clock(end + 720)
    wrong = [
        (flip, "The time is right but the half of the day is not. Going past 12 changes am to pm (or pm to am)."),
        (clock(end - 60) if (sm + dm) >= 60 else clock(end + 60), "Check the minutes: %d + %d minutes %s 60, so %s." % (
            sm, dm, "goes past" if sm + dm >= 60 else "stays under", "carry 1 hour" if sm + dm >= 60 else "no hour is carried")),
        (clock(start + dh * 60 - dm) if dm else clock(end + 30), "The %d minutes must be added, not taken away." % dm if dm else "Check the hours again."),
        (clock(end + 40) if (sm + dm) >= 60 else clock(end - 40), "An hour has 60 minutes, not 100."),
    ]
    hints = ["Add the hours first, then the minutes.", "If the minutes go past 60, carry 1 hour. Watch for 12 noon and midnight.",
             "A similar one: 9:30 pm + 6 hours 45 minutes = 4:15 am."]
    steps = ["Add %d hours: %s." % (dh, clock(start + dh * 60)),
             "Add %d minutes: %s." % (dm, ans) if dm else "No minutes to add.",
             "It arrives at %s." % ans]
    beats = [
        beat("%s leaves at %s, and the journey takes %s. When does it arrive?" % (what, said_clock(start), hm(dur)),
             W("g", "Leaves %s. Takes %s. Arrives ?" % (clock(start), hm(dur)), tone="given", label=True)),
        beat("Add the hours first. %d hours after %s is %s." % (dh, said_clock(start), said_clock(start + dh * 60)),
             W("s1", "%s + %d hours: %s" % (clock(start), dh, clock(start + dh * 60)), label=True)),
    ]
    if dm:
        beats.append(beat("Now the minutes. %d plus %d is %d minutes." % (sm, dm, sm + dm), W("s2", "%d + %d = %d" % (sm, dm, sm + dm))))
        if sm + dm >= 60:
            beats.append(beat("That is more than 60. What do we do with %d minutes?" % (sm + dm),
                              W("s3", "%d − 60 = %d" % (sm + dm, sm + dm - 60)),
                              ask=choose("make 1 hour and %d minutes" % (sm + dm - 60), ["write %d minutes" % (sm + dm), "make 1 hour and %d minutes" % (sm + dm - 40)],
                                         "60 minutes make 1 hour. So %d minutes is 1 hour and %d minutes." % (sm + dm, sm + dm - 60))))
        else:
            beats.append(beat("That is less than 60, so no hour is carried. Is the time before or after 12?",
                              ask=choose("as worked out", ["the other half of the day", "exactly noon"], "We only passed noon or midnight if the hours took us there.")))
    else:
        beats.append(beat("No minutes to add. Did we pass noon or midnight on the way?",
                          ask=choose("check the hours", ["never", "always"], "Going past noon or midnight switches am and pm.")))
    beats += [
        beat("So it arrives at %s." % said_clock(end), W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("Check by counting back: %s before %s is %s. It matches." % (hm(dur), said_clock(end), said_clock(start)),
             W("c", "%s − %s = %s" % (ans, hm(dur), clock(start)), label=True)),
        beat("Watch noon and midnight: going past noon turns am into pm, and going past midnight turns pm into am."),
    ]
    return Q("arrival-time", level, q, (ans, "Yes! %s after %s is %s." % (hm(dur), clock(start), ans)), wrong, hints, steps, beats)


# ── T5: how long, across noon or midnight ────────────────────────────────────

def t5(rng, level, i):
    start = rng.randint(6 * 12, 11 * 12) * 5 if i % 2 == 0 else rng.randint(19 * 12, 23 * 12) * 5
    dur = rng.randint(3 * 12, 10 * 12) * 5
    end = start + dur
    need(start % 60 != 0 and end % 60 != 0 and (start % 60) > (end % 60))
    # Second way: up to the next whole hour, whole hours, then the minutes after.
    to_hour = 60 - start % 60
    whole = (end - (start + to_hour)) // 60
    after = end % 60
    assert to_hour + whole * 60 + after == dur
    what = pick(("t5", i), ["A school trip", "A cricket match", "A train journey", "A wedding function"])
    q = "%s starts at %s and ends at %s%s. How long does it last?" % (what, clock(start), clock(end), " the next morning" if end >= 1440 else "")
    ans = hm(dur)
    wrong = [
        (hm(dur + 40), "An hour has 60 minutes, not 100. Do not subtract the clock times like ordinary numbers."),
        (hm(abs(dur - 720)) if abs(dur - 720) > 0 else hm(dur + 60), "Count the hours across %s carefully." % ("12 noon" if end < 1440 else "midnight")),
        (hm(dur - 60), "That leaves out an hour. Count: %s to %s is %d minutes, then the whole hours." % (clock(start), clock(start + to_hour), to_hour)),
        (hm(dur + 60), "That counts one hour too many."),
    ]
    hints = ["Count up to the next whole hour first.", "Then count whole hours, then the minutes left.",
             "A similar one: 8:40 am to 3:15 pm: 20 minutes, 6 hours, 15 minutes: 6 hours 35 minutes."]
    steps = ["%s to %s: %d minutes." % (clock(start), clock(start + to_hour), to_hour),
             "%s to %s: %d hours." % (clock(start + to_hour), clock(end - after), whole),
             "%s to %s: %d minutes. Total: %s." % (clock(end - after), clock(end), after, ans)]
    beats = [
        beat("It starts at %s and ends at %s. How long is that?" % (said_clock(start), said_clock(end)),
             W("g", "%s to %s = ?" % (clock(start), clock(end)), tone="given", label=True)),
        beat("Count up in jumps. First, up to the next whole hour: %s. That is %d minutes." % (said_clock(start + to_hour), to_hour),
             W("s0", "%s to %s" % (clock(start), clock(start + to_hour)), label=True), W("s1", "60 − %d = %d" % (start % 60, to_hour))),
        beat("Then whole hours, from %s to %s. How many?" % (said_clock(start + to_hour), said_clock(end - after)),
             W("s2", "%s to %s: %d hours" % (clock(start + to_hour), clock(end - after), whole), label=True),
             ask=choose(str(whole), [str(whole + 1), str(abs(whole - 12)) if whole != 12 else str(whole + 2)],
                        "Count the hours one by one on the clock, and remember that after noon the count starts again at 1.")),
        beat("Then the last %d minutes, up to %s." % (after, said_clock(end)), W("s3", "%d + %d = %d" % (to_hour, after, to_hour + after))),
    ]
    if to_hour + after >= 60:
        beats.append(beat("%d minutes is 1 hour and %d minutes. So that adds 1 more hour." % (to_hour + after, to_hour + after - 60),
                          W("s4", "%d − 60 = %d" % (to_hour + after, to_hour + after - 60))))
    beats += [
        beat("Altogether: %s." % ans, W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("For a duration, count up: to the next hour, whole hours, then the minutes left. Never subtract clock times like ordinary numbers."),
    ]
    return Q("duration", level, q, (ans, "Yes! %d minutes, %d hours and %d minutes make %s." % (to_hour, whole, after, ans)), wrong, hints, steps, beats)


# ── T6: a clock that gains or loses ──────────────────────────────────────────

def t6(rng, level, i):
    gain = i % 2 == 0
    per = rng.randint(2, 6)
    start_h = rng.randint(6, 10)
    hours = rng.randint(4, 12)
    real_end = (start_h + hours) * 60
    drift = per * hours
    shown = real_end + drift if gain else real_end - drift
    # Second way: hour by hour.
    t = start_h * 60
    for _ in range(hours):
        t += 60 + (per if gain else -per)
    assert t == shown
    q = "A clock is set right at %s. It %s %d minutes every hour. What time will it show when the correct time is %s the same day?" % (
        clock(start_h * 60), "gains" if gain else "loses", per, clock(real_end))
    ans = clock(shown)
    wrong = [
        (clock(real_end - drift if gain else real_end + drift), "A clock that %s is %s the correct time." % ("gains" if gain else "loses", "ahead of" if gain else "behind")),
        (clock(real_end + (per if gain else -per)), "That is only one hour's %s. It %s %d minutes in each of the %d hours." % ("gain" if gain else "loss", "gains" if gain else "loses", per, hours)),
        (clock(real_end + (drift + per if gain else -(drift + per))), "Count the hours again: from %s to %s is %d hours." % (clock(start_h * 60), clock(real_end), hours)),
        (clock(real_end), "The clock is not right any more: it has %s." % ("gained time" if gain else "lost time")),
    ]
    hints = ["How many hours pass from %s to %s?" % (clock(start_h * 60), clock(real_end)),
             "Multiply the hours by %d minutes, then %s." % (per, "add" if gain else "take away"),
             "A similar one: gains 2 minutes an hour for 5 hours: 10 minutes fast."]
    steps = ["From %s to %s is %d hours." % (clock(start_h * 60), clock(real_end), hours),
             "%s: %d × %d = %d minutes." % ("Gain" if gain else "Loss", hours, per, drift),
             "The clock shows %s." % ans]
    beats = [
        beat("The clock was right at %s. It %s %d minutes every hour. What does it show at %s?" % (said_clock(start_h * 60), "gains" if gain else "loses", per, said_clock(real_end)),
             W("g", "Right at %s. %s %d min each hour. At %s shows ?" % (clock(start_h * 60), "Gains" if gain else "Loses", per, clock(real_end)), tone="given", label=True)),
        beat("First, how many hours pass? From %s to %s is %d hours." % (said_clock(start_h * 60), said_clock(real_end), hours),
             W("s1", "%d − %d = %d" % (start_h + hours, start_h, hours))),
        beat("In each of those hours the clock %s %d minutes. How much altogether?" % ("gains" if gain else "loses", per),
             W("s2", "%d × %d = %d" % (hours, per, drift)),
             ask=choose("%d minutes" % drift, ["%d minutes" % per, "%d minutes" % (drift + per)], "%d hours, %d minutes each: %d times %d." % (hours, per, hours, per))),
        beat("A clock that %s runs %s. So it shows %d minutes %s %s." % ("gains" if gain else "loses", "fast" if gain else "slow", drift, "after" if gain else "before", said_clock(real_end)),
             W("s3", "%d minutes %s" % (drift, "fast" if gain else "slow"), label=True)),
        beat("So the clock shows %s." % said_clock(shown), W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("A fast clock is ahead of the real time, a slow clock is behind. Find the total, then move the right way."),
    ]
    return Q("fast-slow-clock", level, q, (ans, "Yes! %d hours × %d minutes = %d minutes %s, so it shows %s." % (hours, per, drift, "fast" if gain else "slow", ans)),
             wrong, hints, steps, beats)


# ── T7: bells that ring together ─────────────────────────────────────────────

def lcm(a, b):
    import math
    return a * b // math.gcd(a, b)


def t7(rng, level, i):
    a, b = rng.choice([(12, 18), (15, 20), (10, 25), (8, 12), (20, 30), (6, 15), (16, 24), (9, 12)])
    L = lcm(a, b)
    start = rng.randint(7 * 12, 10 * 12) * 5
    end = start + L
    # Second way: list the times of the first bell and find the first the second shares.
    t = a
    while t % b:
        t += a
    assert t == L
    what = pick(("t7", i), [("Two bells", "ring"), ("Two buses", "leave the depot"), ("Two lights", "flash")])
    thing, verb = what
    q = "%s %s together at %s. One %s every %d minutes and the other every %d minutes. When will they next %s together?" % (
        thing, verb, clock(start), verb.split()[0] + "s" if verb != "leave the depot" else "leaves", a, b, verb)
    q = q.replace("One rings", "One rings").replace("One flashs", "One flashes")
    ans = clock(end)
    wrong = [
        (clock(start + a * b), "%d × %d = %d minutes also works, but it is not the first time. The first is the smallest number both go into." % (a, b, a * b)),
        (clock(start + a + b), "Adding %d and %d does not give a time both share." % (a, b)),
        (clock(start + b), "After %d minutes only the second one %s." % (b, verb.split()[0] if verb != "leave the depot" else "leaves")),
        (clock(end + 40) if L % 60 + start % 60 >= 60 else clock(end + a), "An hour has 60 minutes. Add the %d minutes carefully." % L),
    ]
    hints = ["List the times for each one: every %d minutes and every %d minutes." % (a, b),
             "Find the smallest number of minutes in both lists.",
             "A similar one: every 4 and every 6 minutes: together again after 12 minutes."]
    steps = ["Multiples of %d: %s, ..." % (a, ", ".join(str(a * k) for k in range(1, min(6, L // a + 2)))),
             "The smallest that %d also goes into is %d minutes." % (b, L),
             "%s + %d minutes = %s." % (clock(start), L, ans)]
    beats = [
        beat("They %s together at %s. One every %d minutes, the other every %d. When together again?" % (verb, said_clock(start), a, b),
             W("g", "Together at %s. Every %d and every %d min. Next?" % (clock(start), a, b), tone="given", label=True)),
        beat("List the minutes for the first: %s." % ", ".join(str(a * k) for k in range(1, L // a + 1)),
             W("s1", "%d: %s" % (a, ", ".join(str(a * k) for k in range(1, L // a + 1))), label=True)),
        beat("And for the second: %s." % ", ".join(str(b * k) for k in range(1, L // b + 1)),
             W("s2", "%d: %s" % (b, ", ".join(str(b * k) for k in range(1, L // b + 1))), label=True)),
        beat("Which number is the first one in both lists?",
             W("s3", "%d × %d = %d" % (L // a, a, L)),
             ask=choose(str(L), [str(a * b) if a * b != L else str(L + a), str(a + b)], "%d is the smallest number that both %d and %d go into." % (L, a, b))),
        beat("So they are together again %d minutes after %s. That is %s." % (L, said_clock(start), said_clock(end)),
             W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("Things that repeat meet again after the smallest number both go into. Then add it to the starting time."),
    ]
    return Q("together-again", level, q, (ans, "Yes! The smallest number both %d and %d go into is %d, and %s + %d minutes = %s." % (a, b, L, clock(start), L, ans)),
             wrong, hints, steps, beats)


# ── T8: changing units of time ───────────────────────────────────────────────

def t8(rng, level, i):
    kind = ["h-to-min", "s-to-hms", "d-to-h", "min-to-s", "s-to-hms"][i % 5]
    if kind == "h-to-min":
        h, m = rng.randint(2, 9), rng.randint(5, 55)
        ans_n = h * 60 + m
        q = "How many minutes are there in %d hours %d minutes?" % (h, m)
        ans = str(ans_n)
        wrong = [(str(h * 100 + m), "An hour is 60 minutes, not 100."), (str(h * 60), "Add the %d minutes too." % m), (str(h + m), "Change the hours into minutes first.")]
        lines = [("1 hour = 60 minutes", True), ("%d × 60 = %d" % (h, h * 60), False), ("%d + %d = %d" % (h * 60, m, ans_n), False)]
        steps = ["%d hours = %d × 60 = %d minutes." % (h, h, h * 60), "%d + %d = %d minutes." % (h * 60, m, ans_n)]
    elif kind == "d-to-h":
        d, h = rng.randint(2, 6), rng.randint(3, 20)
        ans_n = d * 24 + h
        q = "A festival lasts %d days %d hours. How many hours is that?" % (d, h)
        ans = str(ans_n)
        wrong = [(str(d * 12 + h), "A day has 24 hours, not 12."), (str(d * 24), "Add the %d hours too." % h), (str(d * 60 + h), "A day has 24 hours, not 60.")]
        lines = [("1 day = 24 hours", True), ("%d × 24 = %d" % (d, d * 24), False), ("%d + %d = %d" % (d * 24, h, ans_n), False)]
        steps = ["%d days = %d × 24 = %d hours." % (d, d, d * 24), "%d + %d = %d hours." % (d * 24, h, ans_n)]
    elif kind == "min-to-s":
        m, s = rng.randint(3, 15), rng.randint(5, 55)
        ans_n = m * 60 + s
        q = "A song is %d minutes %d seconds long. How many seconds is that?" % (m, s)
        ans = str(ans_n)
        wrong = [(str(m * 100 + s), "A minute is 60 seconds, not 100."), (str(m * 60), "Add the %d seconds too." % s), (str(m + s), "Change the minutes into seconds first.")]
        lines = [("1 minute = 60 seconds", True), ("%d × 60 = %d" % (m, m * 60), False), ("%d + %d = %d" % (m * 60, s, ans_n), False)]
        steps = ["%d minutes = %d × 60 = %d seconds." % (m, m, m * 60), "%d + %d = %d seconds." % (m * 60, s, ans_n)]
    else:
        hh, mm, ss = rng.randint(1, 3), rng.randint(1, 59), rng.randint(1, 59)
        total = hh * 3600 + mm * 60 + ss
        q = "Write %d seconds in hours, minutes and seconds." % total
        ans = plural_hms(hh, mm, ss)
        alt1 = plural_hms(hh, mm + 1, ss) if mm < 59 else plural_hms(hh + 1, 0, ss)
        tm = total // 60
        wrong = [(plural_hms(tm // 100, tm % 100, ss), "%d minutes is not %d hours %d minutes: an hour has 60 minutes, not 100." % (tm, tm // 100, tm % 100)),
                 (alt1, "Check the minutes: %d ÷ 60 leaves %d." % (total - hh * 3600, mm)),
                 (plural_hms(hh, (total - hh * 3600) // 100, (total - hh * 3600) % 100), "A minute has 60 seconds, not 100. Divide the %d seconds left by 60." % (total - hh * 3600))]
        lines = [("1 hour = 3600 seconds", True), ("%d × 3600 = %d" % (hh, hh * 3600), False), ("%d − %d = %d" % (total, hh * 3600, total - hh * 3600), False),
                 ("%d × 60 = %d" % (mm, mm * 60), False), ("%d − %d = %d" % (total - hh * 3600, mm * 60, ss), False)]
        steps = ["1 hour = 3600 seconds; %d hour%s = %d seconds, leaving %d." % (hh, "" if hh == 1 else "s", hh * 3600, total - hh * 3600),
                 "%d seconds = %d minutes (%d seconds) and %d seconds." % (total - hh * 3600, mm, mm * 60, ss),
                 "So %s." % ans]
        ans_n = None
    # Second way for the plain kinds: rebuild with divmod.
    if ans_n is not None:
        base = {"h-to-min": 60, "d-to-h": 24, "min-to-s": 60}[kind]
        assert divmod(ans_n, base)[0] * base + divmod(ans_n, base)[1] == ans_n
    else:
        assert divmod(total, 3600)[0] == hh and divmod(total % 3600, 60) == (mm, ss)
    hints = ["Remember: 60 seconds make 1 minute, 60 minutes make 1 hour, 24 hours make 1 day.",
             "Change the bigger unit first, then add (or take away) the rest.",
             "A similar one: 2 hours 15 minutes = 120 + 15 = 135 minutes."]
    beats = [beat("We must change units of time. %s" % q, W("g", q.replace("How many", "").strip() if False else "Change the units of time", tone="given", label=True))]
    beats[0] = beat(q.replace("?", "."), W("g", ("%d seconds = ? h ? min ? s" % total) if ans_n is None else q.split(". ")[-1][:60], tone="given", label=True))
    beats.append(beat("Time does not count in tens. How many go in the bigger unit?",
                      ask=choose({"h-to-min": "60 minutes in an hour", "d-to-h": "24 hours in a day", "min-to-s": "60 seconds in a minute",
                                  "s-to-hms": "3600 seconds in an hour"}[kind],
                                 {"h-to-min": ["100 minutes in an hour", "30 minutes in an hour"], "d-to-h": ["12 hours in a day", "60 hours in a day"],
                                  "min-to-s": ["100 seconds in a minute", "30 seconds in a minute"], "s-to-hms": ["1000 seconds in an hour", "60 seconds in an hour"]}[kind],
                                 "Units of time do not go in tens or hundreds like metres and grams.")))
    for j, (t, lab) in enumerate(lines):
        if j == 0:
            beats.append(beat("Here is the fact we need: %s." % t.replace("=", "is"), W("f", t, label=True)))
        else:
            beats.append(beat("Next: %s." % t.replace("×", "times").replace("−", "minus").replace("+", "plus").replace("=", "is"), W("l%d" % j, t)))
    beats += [
        beat("So the answer is %s." % ans, W("ans", ans, tone="answer", label=True), MARK("ans", ans.split()[0])),
        beat("Time does not go in tens, so never move the digits the way you would for metres or grams."),
    ]
    return Q("time-units", level, q, (ans, "Yes! %s." % steps[-1].rstrip(".")), wrong, hints, steps, beats)


# ── T9: the 24-hour clock ────────────────────────────────────────────────────

def t9(rng, level, i):
    mins = rng.randint(13 * 12, 23 * 12) * 5 if i % 2 == 0 else rng.randint(0, 11 * 12) * 5
    to24 = i % 4 < 2
    need(mins % 60 != 0 and mins // 60 != 0)
    h, m = divmod(mins, 60)
    s24 = "%02d:%02d" % (h, m)
    s12 = clock(mins)
    # Second way: from the 12-hour time back to minutes since midnight.
    hh, rest = s12.split(":")
    mm_, ap = rest.split()
    back = (int(hh) % 12 + (12 if ap == "pm" else 0)) * 60 + int(mm_)
    assert back == mins
    what = pick(("t9", i), ["A train leaves at", "The show starts at", "The flight lands at", "The shop opens at"])
    if to24:
        q = "%s %s. What is this time on the 24-hour clock?" % (what, s12)
        ans = s24
        wrong = [("%02d:%02d" % ((h + 12) % 24, m), "On the 24-hour clock, %s hours stay as they are%s." % ("am" if h < 12 else "pm", "" if h < 12 else " only before noon; add 12 after noon")),
                 ("%02d:%02d" % (h, (m + 10) % 60), "The minutes do not change."), ("%02d:%02d" % ((h + 1) % 24, m), "Check the hours: %s." % ("add 12 to pm hours" if h >= 12 else "am hours stay the same"))]
    else:
        q = "%s %s on the 24-hour clock. What is this time on the 12-hour clock?" % (what, s24)
        ans = s12
        wrong = [(clock(mins + 720), "Check am and pm: %s hours %s." % (s24[:2], "before 12 are am" if h < 12 else "from 12 on are pm")),
                 (clock(mins - 120) if h >= 14 else clock(mins + 120), "Take away 12 from the hours after noon, not 10." if h >= 14 else "Before noon the hours stay the same."),
                 (clock(mins + 60), "Check the hours again.")]
    hints = ["Hours after 12 noon: add 12 to go to the 24-hour clock, take away 12 to come back.",
             "Before noon the hours stay the same (with a 0 in front).",
             "A similar one: 7:45 pm is 19:45, and 08:10 is 8:10 am."]
    steps = ["%s is %s noon." % (s12, "after" if h >= 12 else "before"),
             ("Hours: %d + 12 = %d." % (h - 12, h)) if h >= 12 else ("Hours stay %d." % h),
             "So %s = %s." % (s12, s24)]
    beats = [
        beat("We must change %s to the %s-hour clock." % (said_clock(mins) if to24 else "%d %02d" % (h, m), "24" if to24 else "12"),
             W("g", "%s = ?" % (s12 if to24 else s24), tone="given", label=True)),
        beat("Is this time before noon or after noon?",
             ask=choose("after noon" if h >= 12 else "before noon", ["before noon" if h >= 12 else "after noon", "exactly noon"],
                        "%s." % ("pm times are after noon" if h >= 12 else "am times are before noon"))),
    ]
    if h >= 12:
        beats.append(beat("After noon, the 24-hour clock keeps counting on instead of starting again at 1. So we %s twelve hours." % ("add" if to24 else "take away"),
                          W("s", ("%d + 12 = %d" % (h - 12, h)) if to24 else ("%d − 12 = %d" % (h, h - 12)))))
    else:
        beats.append(beat("Before noon, the hours are the same on both clocks. The 24-hour clock just writes two digits.",
                          W("s", "%d = %02d" % (h, h) if False else "hours stay: %d" % h, label=True)))
    beats += [
        beat("The minutes do not change. So the answer is %s." % (s24.replace(":", " ") if to24 else said_clock(mins)),
             W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("Check: both ways of writing it name the same moment of the day.", W("c", "%s = %s" % (s12, s24), label=True)),
        beat("On the 24-hour clock, am hours stay the same and pm hours keep counting on from noon. The minutes never change."),
    ]
    return Q("24-hour-clock", level, q, (ans, "Yes! %s on the 12-hour clock is %s on the 24-hour clock." % (s12, s24)), wrong, hints, steps, beats)


# ── T10: the date so many days on ────────────────────────────────────────────

def t10(rng, level, i):
    y = rng.choice([2024, 2025, 2026, 2027, 2028])
    m = rng.randint(1, 9)
    d = rng.randint(1, mlen(y, m))
    n = rng.randint(40, 75) if level == "Medium" else rng.randint(76, 120)
    a = dt.date(y, m, d)
    b = a + dt.timedelta(days=n)
    # Second way: walk month by month with the rhyme's lengths.
    left = n
    yy, mm, dd = y, m, d
    rows = []
    while dd + left > mlen(yy, mm):
        step = mlen(yy, mm) - dd + 1
        rows.append((MONTHS[mm - 1], mlen(yy, mm) - dd))
        left -= mlen(yy, mm) - dd
        mm += 1
        if mm == 13:
            mm, yy = 1, yy + 1
        dd = 0
        _ = step
    dd += left
    assert (yy, mm, dd) == (b.year, b.month, b.day)
    q = "What date is %d days after %s?" % (n, dstr(a))
    ans = "%d %s" % (b.day, MONTHS[b.month - 1])
    def dm(x):
        return "%d %s" % (x.day, MONTHS[x.month - 1])
    wrong = [
        (dm(b + dt.timedelta(days=1)), "That counts the starting day as well. Start counting from the day after %s." % dstr(a)),
        (dm(b - dt.timedelta(days=1)), "That is one day short. Check the number of days in each month."),
        (dm(b + dt.timedelta(days=2)) if any(MONTHS[x - 1] == "February" for x in range(m, b.month + 1)) else dm(b - dt.timedelta(days=2)),
         "Check the short months: February has %d days in %d." % (mlen(y, 2), y) if m <= 2 <= b.month else "Check which months have 30 days and which have 31."),
    ]
    q = q + " (Give the day and month.)"
    hints = ["Count the days left in %s first." % MONTHS[m - 1], "Then take away whole months until fewer days are left than the next month has.",
             "A similar one: 40 days after 10 March: 21 left in March, 19 more: 19 April."]
    steps = ["Days left in %s after the %d: %d − %d = %d." % (MONTHS[m - 1], d, mlen(y, m), d, mlen(y, m) - d)]
    used = mlen(y, m) - d
    mo = m
    yy2 = y
    rem = n - used
    line_parts = []
    while True:
        mo += 1
        if mo == 13:
            mo, yy2 = 1, yy2 + 1
        if rem > mlen(yy2, mo):
            line_parts.append((MONTHS[mo - 1], mlen(yy2, mo)))
            rem -= mlen(yy2, mo)
        else:
            break
    steps.append(("Whole months: %s. Days still to go: %d." % (", ".join("%s %d" % p for p in line_parts), rem)) if line_parts else ("Days still to go: %d − %d = %d." % (n, used, rem)))
    steps.append("So the date is %s." % ans)
    beats = [
        beat("We start on %s and go %d days on." % (dstr(a), n), W("g", "%s + %d days = ?" % (dstr(a), n), tone="given", label=True)),
        beat("First, the rest of %s. It has %d days, so %d days are left after the %d." % (MONTHS[m - 1], mlen(y, m), used, d),
             W("s1", "%d − %d = %d" % (mlen(y, m), d, used))),
        beat("Do we count %s itself?" % dstr(a),
             ask=choose("no, start the day after", ["yes, it is day 1", "only if it is a Monday"], "The first day after %s is day 1. The starting day is day 0." % dstr(a))),
        beat("That leaves %d days to go." % (n - used), W("s2", "%d − %d = %d" % (n, used, n - used))),
    ]
    r2 = n - used
    for (mn, ln) in line_parts:
        beats.append(beat("The whole of %s is %d days. %d take away %d leaves %d." % (mn, ln, r2, ln, r2 - ln), W("m%s" % mn[:3], "%d − %d = %d" % (r2, ln, r2 - ln))))
        r2 -= ln
    beats += [
        beat("%d days into %s is the %d." % (r2, MONTHS[b.month - 1], r2), W("ans", ans, tone="answer", label=True), MARK("ans", ans)),
        beat("For a date so many days on: use up the rest of the month, then whole months, and the days left give the date."),
    ]
    need(len(beats) <= 16)
    return Q("date-after-days", level, q, (ans, "Yes! %d days after %s is %s." % (n, dstr(a), ans)), wrong, hints, steps, beats)


PLAN = [
    (t1, ["Medium", "Hard", "Medium", "Hard", "Hard", "Medium"]),
    (t2, ["Medium", "Hard", "Hard", "Medium", "Hard"]),
    (t3, ["Medium", "Medium", "Hard", "Easy"]),
    (t4, ["Medium", "Hard", "Medium", "Hard", "Hard", "Medium"]),
    (t5, ["Medium", "Hard", "Medium", "Hard", "Medium"]),
    (t6, ["Medium", "Hard", "Medium", "Hard", "Hard"]),
    (t7, ["Medium", "Hard", "Medium", "Hard", "Medium"]),
    (t8, ["Easy", "Medium", "Easy", "Medium", "Hard"]),
    (t9, ["Easy", "Medium", "Easy", "Medium"]),
    (t10, ["Medium", "Hard", "Medium", "Hard", "Hard"]),
]
